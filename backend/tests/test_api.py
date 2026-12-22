import os

import pytest
from fastapi.testclient import TestClient

os.environ["ADMIN_USER"] = "ustoz"
os.environ["ADMIN_PASSWORD"] = "Parol-2026"
import app.main as M  # noqa: E402
from app import practical  # noqa: E402
from app.flow import run_program  # noqa: E402


@pytest.fixture
def client(tmp_path):
    M.auth._fails.clear()
    with TestClient(M.create_app(f"sqlite+aiosqlite:///{tmp_path}/t.db")) as c:
        yield c


def test_all_reference_solutions_full_score():
    for t in practical.TASKS:
        assert practical.grade(t["id"], t["sol"])["score"] == 5, t["id"]


def test_wrong_programs_lose_points():
    # A4: qavssiz o'rtacha
    bad = [practical.D("Real", "a, b, c, r"), practical.I("a"), practical.I("b"), practical.I("c"),
           practical.A("r", "a + b + c / 3"), practical.O("r")]
    g = practical.grade("A4", bad)
    assert g["score"] < 3
    # E2: Output sikl ichida
    sol = practical.BY_ID["E2"]["sol"]
    bad = [sol[0], sol[1], sol[2], practical.FOR("i", "1", "n", [practical.A("s", "s + i"), practical.O("s")])]
    assert practical.grade("E2", bad)["score"] < 5
    assert practical.grade("C1", [])["score"] == 0


def test_interpreter_errors_and_input():
    r = run_program([{"t": "declare", "vtype": "Integer", "names": "a"}, {"t": "input", "var": "a"}], [])
    assert r["status"] == "need_input" and r["var"] == "a"
    r = run_program([{"t": "declare", "vtype": "Integer", "names": "a"}, {"t": "assign", "var": "a", "expr": "7 / 2"}])
    assert r["status"] == "error" and "Real" in r["error"]
    r = run_program([{"t": "declare", "vtype": "Integer", "names": "i"}, {"t": "assign", "var": "i", "expr": "1"},
                     {"t": "while", "cond": "i > 0", "body": [{"t": "assign", "var": "i", "expr": "i + 1"}]}])
    assert r["status"] == "error" and "cheksiz" in r["error"]
    r = run_program([{"t": "output", "expr": "x + 1"}])
    assert "e’lon" in r["error"]


def test_practice_flow(client):
    cfg = client.get("/api/config").json()
    assert len(cfg["groups"]) == 5
    bad = client.post("/api/attempts", json={"mode": "practice", "group": cfg["groups"][0], "full_name": "x"})
    assert bad.status_code == 400
    st = client.post("/api/attempts", json={"mode": "practice", "group": cfg["groups"][0], "full_name": "aliyev vali"}).json()
    assert st["full_name"] == "Aliyev Vali" and len(st["questions"]) == 25 and len(st["tasks"]) == 5
    aid, tok = st["id"], st["token"]
    fb = client.post(f"/api/attempts/{aid}/answer", json={"token": tok, "index": 0, "choice": 1}).json()
    assert "right" in fb and "explanation" in fb
    # javobni o'zgartirib bo'lmaydi (mashqda)
    fb2 = client.post(f"/api/attempts/{aid}/answer", json={"token": tok, "index": 0, "choice": 2}).json()
    assert fb2 == fb
    tid = st["tasks"][0]["id"]
    sol = practical.BY_ID[tid]["sol"]
    chk = client.post(f"/api/attempts/{aid}/check", json={"token": tok, "task": 0, "program": sol}).json()
    assert chk["score"] == 5
    run = client.post(f"/api/attempts/{aid}/run", json={"token": tok, "task": 0, "program": sol}).json()
    assert run["status"] in ("done", "need_input")
    res = client.post(f"/api/attempts/{aid}/finish", json={"token": tok}).json()
    assert res["practical"]["score"] == 5 and res["band"] and res["tips"]
    assert client.post(f"/api/attempts/{aid}/answer", json={"token": tok, "index": 1, "choice": 1}).status_code == 409
    assert client.get(f"/api/attempts/{aid}", params={"token": "wrong"}).status_code == 404


def test_exam_flow_and_admin(client):
    st = client.post("/api/attempts", json={"mode": "exam", "group": "Boshqa", "full_name": "Karimova Laylo"}).json()
    aid, tok = st["id"], st["token"]
    assert st["deadline"]
    r = client.post(f"/api/attempts/{aid}/answer", json={"token": tok, "index": 3, "choice": 0}).json()
    assert r == {"saved": True}
    assert client.post(f"/api/attempts/{aid}/check", json={"token": tok, "task": 0, "program": []}).status_code == 403
    for i, t in enumerate(st["tasks"]):
        client.post(f"/api/attempts/{aid}/program", json={"token": tok, "task": i, "program": practical.BY_ID[t["id"]]["sol"]})
    res = client.post(f"/api/attempts/{aid}/finish", json={"token": tok}).json()
    assert res["practical"]["score"] == 25 and res["total"] >= 25
    assert client.get("/api/admin/attempts").status_code == 401
    bad = client.post("/api/admin/login", json={"username": "ustoz", "password": "xato"})
    assert bad.status_code == 401 and "4 ta" in bad.json()["detail"]
    tok = client.post("/api/admin/login", json={"username": "Ustoz", "password": "Parol-2026"}).json()["token"]
    h = {"Authorization": f"Bearer {tok}"}
    assert client.get("/api/admin/attempts", headers={"Authorization": "Bearer " + tok[:-2] + "xx"}).status_code == 401
    rows = client.get("/api/admin/attempts", headers=h).json()
    assert rows[0]["full_name"] == "Karimova Laylo"
    x = client.get("/api/admin/export.xlsx", headers=h)
    assert x.status_code == 200 and x.content[:2] == b"PK"
    import io
    from openpyxl import load_workbook
    wb = load_workbook(io.BytesIO(x.content))
    assert wb.sheetnames == ["Hammasi", "Boshqa"]
    assert wb["Hammasi"]["B4"].value == "Karimova Laylo" and wb["Hammasi"]["H4"].value == res["total"]


def test_login_lockout(client):
    for _ in range(5):
        assert client.post("/api/admin/login", json={"username": "ustoz", "password": "x"}).status_code == 401
    r = client.post("/api/admin/login", json={"username": "ustoz", "password": "Parol-2026"})
    assert r.status_code == 429  # to'g'ri parol ham 15 daqiqa qabul qilinmaydi


def test_violations_auto_finish(client):
    st = client.post("/api/attempts", json={"mode": "exam", "group": "Boshqa", "full_name": "Sinov Talaba"}).json()
    aid, tok = st["id"], st["token"]
    r1 = client.post(f"/api/attempts/{aid}/violation", json={"token": tok, "seconds": 4.2}).json()
    assert r1["violations"] == 1 and not r1["finished"]
    client.post(f"/api/attempts/{aid}/violation", json={"token": tok, "seconds": 5})
    r3 = client.post(f"/api/attempts/{aid}/violation", json={"token": tok, "seconds": 9}).json()
    assert r3["finished"] and r3["result"]["actions"]["violations"] == 3
    assert "3 marta" in r3["result"]["actions"]["auto_finish"]
    assert r3["result"]["tips"][0]["title"] == "Oynadan chiqish qayd etildi"
    # yakunlangandan keyin javob qabul qilinmaydi
    assert client.post(f"/api/attempts/{aid}/answer", json={"token": tok, "index": 0, "choice": 1}).status_code == 409
    # mashq rejimida buzilish yo'q
    pr = client.post("/api/attempts", json={"mode": "practice", "group": "Boshqa", "full_name": "Sinov Talaba"}).json()
    assert client.post(f"/api/attempts/{pr['id']}/violation", json={"token": pr["token"], "seconds": 5}).status_code == 400
