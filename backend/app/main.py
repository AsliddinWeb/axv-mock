"""AXV mock imtihon: FastAPI backend (API + tayyor frontendni ham beradi)."""
from __future__ import annotations

import json
import os
import random
import re
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import advice, auth, excel, practical
from .bank import ORDER, Bank
from .db import Attempt, Database, now
from .flow import count_blocks, run_program

ROOT = Path(__file__).resolve().parent.parent
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./mock.db")
QUESTIONS_PATH = os.getenv("QUESTIONS_PATH", str(ROOT / "data" / "questions.json"))
STATIC_DIR = os.getenv("STATIC_DIR", str(ROOT / "static"))
EXAM_MINUTES = int(os.getenv("EXAM_MINUTES", "90"))
GROUPS = [g.strip() for g in os.getenv(
    "GROUPS", "Toq 15:00 - 16:20,Toq 16:30-17:50,Juft 15:00 - 16:20,Juft 16:30-17:50").split(",") if g.strip()]
if "Boshqa" not in GROUPS:
    GROUPS.append("Boshqa")
NAME_RE = re.compile(r"^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ‘’ʻʼ'`\-]{2,}( [A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ‘’ʻʼ'`\-]{2,}){1,3}$")
GRACE = timedelta(seconds=30)
MAX_VIOLATIONS = 3


class StartIn(BaseModel):
    mode: str = Field(pattern="^(practice|exam)$")
    group: str
    full_name: str

class AnswerIn(BaseModel):
    token: str
    index: int
    choice: int | None

class ProgramIn(BaseModel):
    token: str
    task: int
    program: list
    inputs: list[str] = []

class LoginIn(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


class ViolationIn(BaseModel):
    token: str
    seconds: float = Field(ge=0)


class TokenIn(BaseModel):
    token: str


def create_app(db_url: str | None = None) -> FastAPI:
    db = Database(db_url or DATABASE_URL)
    bank = Bank.load(QUESTIONS_PATH)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        await db.create()
        yield
        await db.close()

    app = FastAPI(title="AXV mock", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    async def session():
        async with db.session() as s:
            yield s

    # ------------------------------------------------------------ yordamchilar
    async def load(s, aid: str, token: str | None) -> Attempt:
        a = await s.get(Attempt, aid)
        if not a or not token or not secrets.compare_digest(a.token, token):
            raise HTTPException(404, "Test topilmadi")
        return a

    def overdue(a: Attempt) -> bool:
        if not a.deadline:
            return False
        dl = a.deadline if a.deadline.tzinfo else a.deadline.replace(tzinfo=timezone.utc)
        return now() > dl + GRACE

    def feedback(q, choice):
        return {"right": q["a"], "ok": choice == q["a"], "explanation": q.get("e", "")}

    def state(a: Attempt, with_token=False) -> dict:
        practice = a.mode == "practice"
        st = {
            "id": a.id, "mode": a.mode, "group": a.grp, "full_name": a.full_name,
            "deadline": a.deadline.isoformat() if a.deadline else None, "server_now": now().isoformat(),
            "finished": a.finished_at is not None,
            "questions": [{"q": q["q"], "o": q["o"], "level": q["level"], "topic": q["topic"]} for q in a.questions],
            "answers": a.answers,
            "feedback": [feedback(q, c) if practice and c is not None else None for q, c in zip(a.questions, a.answers)],
            "tasks": [practical.public(practical.BY_ID[t]) for t in a.tasks],
            "programs": a.programs, "actions": a.actions or {},
        }
        if with_token:
            st["token"] = a.token
        return st

    def clean_program(p) -> list:
        if not isinstance(p, list):
            raise HTTPException(400, "Dastur noto‘g‘ri")
        raw = json.dumps(p, ensure_ascii=False)
        if len(raw) > 60000 or count_blocks(p) > 250:
            raise HTTPException(400, "Dastur juda katta")
        return p

    def bump(a: Attempt, key: str):
        act = dict(a.actions or {})
        act[key] = act.get(key, 0) + 1
        a.actions = act

    # ------------------------------------------------------------ API

    @app.get("/api/config")
    async def config():
        return {"groups": GROUPS, "exam_minutes": EXAM_MINUTES, "theory": 25, "practical": 5,
                "questions": len(bank.questions), "tasks": len(practical.TASKS), "pass_mark": advice.PASS}

    @app.post("/api/attempts")
    async def start(body: StartIn, request: Request, s=Depends(session)):
        name = re.sub(r"\s+", " ", body.full_name.strip())
        if not NAME_RE.match(name) or len(name) > 60:
            raise HTTPException(400, "Ism va familiyani harflar bilan, bo‘sh joy qoldirib yozing (masalan: Aliyev Vali)")
        if body.group not in GROUPS:
            raise HTTPException(400, "Guruhni ro‘yxatdan tanlang")
        rnd = random.Random()
        qs = [{"id": q.id, "q": q.q, "o": q.options, "a": q.correct, "e": q.explanation, "level": q.level,
               "topic": q.topic, "lesson": q.lesson} for q in bank.exam(rnd)]
        tasks = practical.pick_exam(rnd)
        a = Attempt(id=secrets.token_hex(8), token=secrets.token_urlsafe(24), mode=body.mode, grp=body.group,
                    full_name=" ".join(w[:1].upper() + w[1:] for w in name.split()),
                    deadline=now() + timedelta(minutes=EXAM_MINUTES) if body.mode == "exam" else None,
                    questions=qs, answers=[None] * len(qs), tasks=tasks, programs=[[] for _ in tasks],
                    actions={"runs": 0, "checks": 0}, client_ip=(request.client.host if request.client else "")[:64])
        s.add(a)
        await s.commit()
        return state(a, with_token=True)

    @app.get("/api/attempts/{aid}")
    async def get_attempt(aid: str, token: str, s=Depends(session)):
        return state(await load(s, aid, token))


    @app.post("/api/attempts/{aid}/answer")
    async def answer(aid: str, body: AnswerIn, s=Depends(session)):
        a = await load(s, aid, body.token)
        if a.finished_at:
            raise HTTPException(409, "Test yakunlangan")
        if overdue(a):
            raise HTTPException(409, "Vaqt tugadi")
        if not 0 <= body.index < len(a.questions) or (body.choice is not None and not 0 <= body.choice < 4):
            raise HTTPException(400, "Noto‘g‘ri savol")
        q = a.questions[body.index]
        ans = list(a.answers)
        if a.mode == "practice":
            if ans[body.index] is None and body.choice is not None:
                ans[body.index] = body.choice
                a.answers = ans
                await s.commit()
            return feedback(q, ans[body.index]) if ans[body.index] is not None else {}
        ans[body.index] = body.choice
        a.answers = ans
        await s.commit()
        return {"saved": True}


    async def save_program(s, aid, body: ProgramIn) -> Attempt:
        a = await load(s, aid, body.token)
        if a.finished_at:
            raise HTTPException(409, "Test yakunlangan")
        if overdue(a):
            raise HTTPException(409, "Vaqt tugadi")
        if not 0 <= body.task < len(a.tasks):
            raise HTTPException(400, "Noto‘g‘ri topshiriq")
        progs = list(a.programs)
        progs[body.task] = clean_program(body.program)
        a.programs = progs
        return a

    @app.post("/api/attempts/{aid}/program")
    async def put_program(aid: str, body: ProgramIn, s=Depends(session)):
        await save_program(s, aid, body)
        await s.commit()
        return {"saved": True}

    @app.post("/api/attempts/{aid}/run")
    async def run(aid: str, body: ProgramIn, s=Depends(session)):
        a = await save_program(s, aid, body)
        if len(body.inputs) > 60:
            raise HTTPException(400, "Juda ko‘p kiritish")
        if not body.inputs:
            bump(a, "runs")
        await s.commit()
        return run_program(body.program, [x[:200] for x in body.inputs])

    @app.post("/api/attempts/{aid}/check")
    async def check(aid: str, body: ProgramIn, s=Depends(session)):
        a = await save_program(s, aid, body)
        if a.mode != "practice":
            raise HTTPException(403, "Imtihon rejimida tekshirish yo‘q — natija oxirida chiqadi")
        bump(a, "checks")
        await s.commit()
        return practical.grade(a.tasks[body.task], body.program)


    def compute(a: Attempt) -> dict:
        theory, review = [], []
        for q, c in zip(a.questions, a.answers):
            ok = c is not None and c == q["a"]
            theory.append({"level": q["level"], "topic": q["topic"], "lesson": q["lesson"], "ok": ok})
            review.append({"q": q["q"], "o": q["o"], "a": q["a"], "chosen": c, "e": q.get("e", ""),
                           "level": q["level"], "topic": q["topic"]})
        th_ok = sum(x["ok"] for x in theory)
        items = []
        for tid, prog in zip(a.tasks, a.programs):
            g = practical.grade(tid, prog)
            t = practical.BY_ID[tid]
            items.append({"id": tid, "title": t["title"], "level": t["level"], "tip": t["tip"], **g})
        pr = sum(x["score"] for x in items)
        total = th_ok * 3 + pr
        lv = {}
        for x in theory:
            r = lv.setdefault(x["level"], [0, 0])
            r[0] += x["ok"]
            r[1] += 1
        created = a.created_at if a.created_at.tzinfo else a.created_at.replace(tzinfo=timezone.utc)
        fin = a.finished_at or now()
        fin = fin if fin.tzinfo else fin.replace(tzinfo=timezone.utc)
        return {
            "mode": a.mode, "full_name": a.full_name, "group": a.grp, "total": total, "max": 100, "pct": total,
            "grade": advice.grade5(total), "passed": total >= advice.PASS, "pass_mark": advice.PASS,
            "theory": {"score": th_ok * 3, "max": 75, "correct": th_ok, "count": len(theory)},
            "practical": {"score": pr, "max": 25, "items": items},
            "levels": {k: lv[k] for k in ORDER if k in lv},
            "band": advice.band(total), "tips": advice.build(theory, items, a.actions or {}),
            "review": review, "duration_s": int((fin - created).total_seconds()),
            "actions": a.actions or {},
        }

    def close(a: Attempt, reason: str | None = None):
        if a.finished_at:
            return
        if reason:
            act = dict(a.actions or {})
            act["auto_finish"] = reason
            a.actions = act
        a.finished_at = now()
        res = compute(a)
        a.result, a.total = res, res["total"]
        a.theory_score, a.practical_score = res["theory"]["score"], res["practical"]["score"]

    @app.post("/api/attempts/{aid}/finish")
    async def finish(aid: str, body: TokenIn, s=Depends(session)):
        a = await load(s, aid, body.token)
        if not a.finished_at:
            close(a, "Vaqt tugadi" if overdue(a) else None)
            await s.commit()
        return a.result

    @app.post("/api/attempts/{aid}/violation")
    async def violation(aid: str, body: ViolationIn, s=Depends(session)):
        """Imtihon rejimi: boshqa oyna/dasturga 3 soniyadan ko'p o'tish — buzilish; 3 tasida test topshiriladi."""
        a = await load(s, aid, body.token)
        if a.mode != "exam":
            raise HTTPException(400, "Faqat imtihon rejimida")
        if a.finished_at:
            return {"violations": (a.actions or {}).get("violations", 0), "finished": True, "result": a.result}
        act = dict(a.actions or {})
        act["violations"] = act.get("violations", 0) + 1
        log = list(act.get("violation_log", []))[-20:]
        log.append({"at": now().isoformat(), "seconds": round(min(body.seconds, 36000), 1)})
        act["violation_log"] = log
        a.actions = act
        done = act["violations"] >= MAX_VIOLATIONS
        if done:
            close(a, f"{MAX_VIOLATIONS} marta boshqa oynaga o‘tildi")
        await s.commit()
        return {"violations": act["violations"], "max": MAX_VIOLATIONS, "finished": done, "result": a.result if done else None}

    @app.get("/api/attempts/{aid}/result")
    async def result(aid: str, token: str, s=Depends(session)):
        a = await load(s, aid, token)
        if not a.finished_at:
            raise HTTPException(409, "Test hali yakunlanmagan")
        return a.result

    # ------------------------------------------------------------ o'qituvchi (login + parol)
    def ip_of(request: Request) -> str:
        return request.client.host if request.client else "?"

    def admin(authorization: str | None = Header(default=None)):
        tok = (authorization or "").removeprefix("Bearer ").strip()
        if not auth.verify(tok):
            raise HTTPException(401, "Qaytadan kiring")

    @app.post("/api/admin/login")
    async def admin_login(body: LoginIn, request: Request):
        if not auth.enabled():
            raise HTTPException(503, "O‘qituvchi paneli yoqilmagan (.env da ADMIN_PASSWORD yo‘q)")
        ip = ip_of(request)
        wait = auth.locked_for(ip)
        if wait:
            raise HTTPException(429, f"Juda ko‘p xato urinish. {wait // 60 + 1} daqiqadan keyin qayta urinib ko‘ring.")
        if not auth.check(ip, body.username, body.password):
            left = auth.MAX_FAILS - len(auth._fails.get(ip, []))
            raise HTTPException(401, "Login yoki parol xato" + (f" (yana {left} ta urinish qoldi)" if left > 0 else ""))
        return {"token": auth.issue(), "hours": auth.SESSION_HOURS}

    @app.get("/api/admin/me", dependencies=[Depends(admin)])
    async def admin_me():
        return {"user": auth.ADMIN_USER}

    @app.get("/api/admin/attempts", dependencies=[Depends(admin)])
    async def admin_list(group: str | None = None, mode: str | None = None, limit: int = 500, s=Depends(session)):
        q = select(Attempt).order_by(Attempt.created_at.desc()).limit(min(limit, 2000))
        if group:
            q = q.where(Attempt.grp == group)
        if mode:
            q = q.where(Attempt.mode == mode)
        rows = (await s.execute(q)).scalars().all()
        return [{"id": r.id, "full_name": r.full_name, "group": r.grp, "mode": r.mode,
                 "created_at": r.created_at.isoformat(), "finished": r.finished_at is not None,
                 "theory": r.theory_score, "practical": r.practical_score, "total": r.total,
                 "runs": (r.actions or {}).get("runs", 0), "checks": (r.actions or {}).get("checks", 0),
                 "violations": (r.actions or {}).get("violations", 0),
                 "auto_finish": (r.actions or {}).get("auto_finish")} for r in rows]

    @app.get("/api/admin/export.xlsx", dependencies=[Depends(admin)])
    async def admin_xlsx(mode: str | None = None, s=Depends(session)):
        q = select(Attempt).where(Attempt.finished_at.is_not(None))
        if mode:
            q = q.where(Attempt.mode == mode)
        rows = (await s.execute(q.order_by(Attempt.grp, Attempt.full_name, Attempt.created_at))).scalars().all()
        data = excel.build(rows)
        name = f"natijalar-{now().astimezone(timezone(timedelta(hours=5))).strftime('%Y-%m-%d')}.xlsx"
        return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        headers={"Content-Disposition": f"attachment; filename={name}"})

    @app.get("/api/health")
    async def health():
        return {"ok": True}

    @app.exception_handler(HTTPException)
    async def http_err(request, exc: HTTPException):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)

    if Path(STATIC_DIR).is_dir():
        app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
    return app
