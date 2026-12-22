import { useEffect, useMemo, useState } from "preact/hooks";
import type { Attempt, Block, Config, Feedback, Result } from "./api";
import { api, ApiError, LEVEL, saved } from "./api";
import { Icon } from "./icons";
import { Practical } from "./Practical";
import { ResultView } from "./Result";
import { Admin } from "./Admin";

type View = { v: "home" } | { v: "test"; at: Attempt } | { v: "result"; res: Result };

export function App() {
  const [view, setView] = useState<View>({ v: "home" });
  const [toast, setToast] = useState<string | null>(null);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 4200); return () => clearTimeout(t); } }, [toast]);
  useEffect(() => { scrollTo(0, 0); }, [view.v]);

  if (hash.startsWith("#admin")) return <Admin />;

  return (
    <>
      <header class="top">
        <a class="logo" href="/" onClick={(e) => { if (view.v === "test") { e.preventDefault(); } }}>
          <span class="lg">AXV</span><span class="lt">Imtihon <em>mashqi</em></span>
        </a>
        {view.v === "test" && <Badge at={view.at} />}
      </header>
      <main>
        {view.v === "home" && <Home onStart={(at) => setView({ v: "test", at })} toast={setToast} />}
        {view.v === "test" && <Test at={view.at} toast={setToast}
          onFinish={(res) => { saved.clear(); setView({ v: "result", res }); }}
          onLost={() => { saved.clear(); setView({ v: "home" }); }} />}
        {view.v === "result" && <ResultView res={view.res} onHome={() => setView({ v: "home" })} />}
      </main>
      {toast && <div class="toast nb" role="alert"><Icon n="alert" s={18} /> {toast}</div>}
      <footer class="foot">axvhub.uz · 8-sinf Informatika · yakuniy imtihonga tayyorgarlik</footer>
    </>
  );
}

function Badge({ at }: { at: Attempt }) {
  return (
    <div class="who">
      <span class={"mode " + at.mode}>{at.mode === "exam" ? "Imtihon" : "Mashq"}</span>
      <span class="nm"><Icon n="user" s={15} /> {at.full_name}</span>
    </div>
  );
}

/* ============================================================== bosh sahifa */
function Home({ onStart, toast }: { onStart: (a: Attempt) => void; toast: (m: string) => void }) {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [mode, setMode] = useState<"practice" | "exam" | null>(null);
  const [group, setGroup] = useState("");
  const [name, setName] = useState(() => localStorage.getItem("axv-name") || "");
  const [busy, setBusy] = useState(false);
  const [resume, setResume] = useState<Attempt | null>(null);

  useEffect(() => {
    api<Config>("/config").then(setCfg).catch((e) => toast(e.message));
    setGroup(localStorage.getItem("axv-group") || "");
    const s = saved.get();
    if (s) api<Attempt>(`/attempts/${s.id}?token=${encodeURIComponent(s.token)}`)
      .then((a) => {
        if (a.finished) { saved.clear(); return; }
        if (a.deadline && Date.parse(a.deadline) < Date.parse(a.server_now)) { saved.clear(); return; }
        setResume({ ...a, token: s.token });
      })
      .catch(() => saved.clear());
  }, []);

  const start = async (e: Event) => {
    e.preventDefault();
    if (!mode) return;
    if (!group) { toast("Guruhingizni tanlang"); return; }
    setBusy(true);
    try {
      const a = await api<Attempt>("/attempts", { mode, group, full_name: name });
      localStorage.setItem("axv-name", name.trim()); localStorage.setItem("axv-group", group);
      saved.set({ id: a.id, token: a.token!, mode });
      onStart(a);
    } catch (err: any) { toast(err.message); } finally { setBusy(false); }
  };

  return (
    <div class="home">
      <section class="hero">
        <div>
          <div class="kick">8-sinf · Informatika · yakuniy imtihon</div>
          <h1>Imtihonni <span>oldindan</span> topshirib ko‘ring</h1>
          <p class="sub">Haqiqiy imtihon tuzilishi: 25 ta nazariy savol va Flowgorithm’da 5 ta amaliy topshiriq. Natijaga qarab
            nimani takrorlash kerakligini aytib beramiz.</p>
          <div class="facts">
            <div class="fact nb"><b class="mono">25 × 3</b><span>nazariy savol</span></div>
            <div class="fact nb"><b class="mono">5 × 5</b><span>amaliy topshiriq</span></div>
            <div class="fact nb yl"><b class="mono">60</b><span>o‘tish bali / 100</span></div>
          </div>
        </div>
        <div class="art" aria-hidden="true"><HeroArt /></div>
      </section>

      {resume && (
        <div class="resume nb">
          <Icon n="refresh" s={22} />
          <div><b>Tugallanmagan test bor</b><small>{resume.full_name} · {resume.mode === "exam" ? "Imtihon" : "Mashq"} · {resume.answers.filter((x) => x !== null).length}/25 javob</small></div>
          <span class="sp" />
          <button class="btn" onClick={() => onStart(resume)}>Davom ettirish <Icon n="arrowR" s={16} /></button>
        </div>
      )}

      <h2 class="mh">Rejimni <em>tanlang</em></h2>
      <div class="modes">
        <button class={"modec nb mint" + (mode === "practice" ? " on" : "")} onClick={() => setMode("practice")} aria-pressed={mode === "practice"}>
          <div class="mi"><Icon n="eye" s={30} /></div>
          <h3>Mashq rejimi</h3>
          <ul>
            <li><Icon n="check" s={15} w={3} /> Har javobdan keyin to‘g‘ri yoki xato ekanini darhol ko‘rasiz</li>
            <li><Icon n="check" s={15} w={3} /> Xatoning izohi chiqadi</li>
            <li><Icon n="check" s={15} w={3} /> Amaliyda «Tekshirish» tugmasi — ball va maslahat</li>
            <li><Icon n="check" s={15} w={3} /> Vaqt cheklanmagan</li>
          </ul>
        </button>
        <button class={"modec nb pink" + (mode === "exam" ? " on" : "")} onClick={() => setMode("exam")} aria-pressed={mode === "exam"}>
          <div class="mi"><Icon n="clock" s={30} /></div>
          <h3>Imtihon rejimi</h3>
          <ul>
            <li><Icon n="check" s={15} w={3} /> Haqiqiy imtihondek: {cfg?.exam_minutes ?? 90} daqiqa vaqt</li>
            <li><Icon n="check" s={15} w={3} /> To‘g‘ri-noto‘g‘ri oxirida ko‘rsatiladi</li>
            <li><Icon n="check" s={15} w={3} /> Natija o‘qituvchiga ham boradi</li>
            <li><Icon n="check" s={15} w={3} /> Bahoni (2–5) va tavsiyalarni olasiz</li>
          </ul>
        </button>
      </div>

      {mode && (
        <form class="startf nb" onSubmit={start}>
          <div class="kick">{mode === "exam" ? "Imtihon rejimi" : "Mashq rejimi"} · ma’lumotlaringiz</div>
          <label class="fl"><span>Guruh</span></label>
          <div class="chips" role="radiogroup">
            {(cfg?.groups || []).map((g) => (
              <button type="button" role="radio" aria-checked={group === g} class={"chip" + (group === g ? " on" : "")} onClick={() => setGroup(g)}>{g}</button>
            ))}
          </div>
          <label class="fl" for="nm"><span>Familiya va ism</span></label>
          <input id="nm" class="big" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)}
            placeholder="Masalan: Aliyev Vali" autocomplete="name" maxLength={60} required />
          <div class="go">
            <small class="mu">{mode === "exam" ? `Boshlashingiz bilan ${cfg?.exam_minutes ?? 90} daqiqalik vaqt ketadi.` : "Istalgan payt to‘xtatib, keyin davom ettirishingiz mumkin."}</small>
            <button class={"btn big " + (mode === "exam" ? "pk" : "")} disabled={busy}>Boshlash <Icon n="arrowR" s={18} /></button>
          </div>
        </form>
      )}
    </div>
  );
}

function HeroArt() {
  return (
    <svg viewBox="0 0 300 300" width="100%">
      <rect x="95" y="14" width="110" height="34" rx="17" fill="#e6e0f5" stroke="#1c1b2e" stroke-width="3" />
      <text x="150" y="37" text-anchor="middle" font-weight="900" font-size="15" fill="#1c1b2e">Main</text>
      <path d="M150 48v18" stroke="#1c1b2e" stroke-width="3" />
      <path d="M88 66h138l-14 34H74z" fill="#c4e2ff" stroke="#1c1b2e" stroke-width="3" />
      <text x="150" y="89" text-anchor="middle" font-weight="800" font-size="14" font-family="ui-monospace,Menlo" fill="#1c1b2e">Input n</text>
      <path d="M150 100v16" stroke="#1c1b2e" stroke-width="3" />
      <path d="M150 116l62 30-62 30-62-30z" fill="#ffd8b8" stroke="#1c1b2e" stroke-width="3" />
      <text x="150" y="151" text-anchor="middle" font-weight="800" font-size="13" font-family="ui-monospace,Menlo" fill="#1c1b2e">n % 2 == 0</text>
      <path d="M88 146H46v46M212 146h42v46" stroke="#1c1b2e" stroke-width="3" fill="none" />
      <text x="62" y="138" font-weight="900" font-size="12" fill="#0d8a4a">True</text>
      <text x="216" y="138" font-weight="900" font-size="12" fill="#e5383b">False</text>
      <path d="M14 192h74l-10 30H4z" fill="#c9f0c9" stroke="#1c1b2e" stroke-width="3" />
      <text x="46" y="212" text-anchor="middle" font-weight="800" font-size="13" fill="#1c1b2e">"Juft"</text>
      <path d="M222 192h74l-10 30h-74z" fill="#c9f0c9" stroke="#1c1b2e" stroke-width="3" />
      <text x="254" y="212" text-anchor="middle" font-weight="800" font-size="13" fill="#1c1b2e">"Toq"</text>
      <path d="M46 222v26h208v-26M150 248v12" stroke="#1c1b2e" stroke-width="3" fill="none" />
      <rect x="95" y="260" width="110" height="32" rx="16" fill="#e6e0f5" stroke="#1c1b2e" stroke-width="3" />
      <text x="150" y="281" text-anchor="middle" font-weight="900" font-size="15" fill="#1c1b2e">End</text>
    </svg>
  );
}

/* ============================================================== test */
function useClock(at: Attempt) {
  const skew = useMemo(() => Date.parse(at.server_now) - Date.now(), [at.id]);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!at.deadline) return;
    const dl = Date.parse(at.deadline);
    const tick = () => setLeft(Math.max(0, Math.floor((dl - (Date.now() + skew)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [at.id]);
  return left;
}

function Test({ at: init, onFinish, onLost, toast }: {
  at: Attempt; onFinish: (r: Result) => void; onLost: () => void; toast: (m: string) => void;
}) {
  const [at, setAt] = useState(init);
  const [pos, setPos] = useState<{ part: "t" | "p"; i: number }>(() => {
    const k = init.answers.findIndex((x) => x === null);
    return k >= 0 ? { part: "t", i: k } : { part: "p", i: 0 };
  });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useClock(at);
  const practice = at.mode === "practice";

  const fail = (e: any) => {
    if (e instanceof ApiError && e.status === 404) { toast("Test topilmadi"); onLost(); return; }
    if (e instanceof ApiError && e.status === 409) { finish(); return; }
    toast(e.message);
  };
  const finish = async () => {
    setBusy(true);
    try { onFinish(await api<Result>(`/attempts/${at.id}/finish`, { token: at.token })); }
    catch (e: any) { toast(e.message); setBusy(false); }
  };
  useEffect(() => { if (left === 0) finish(); }, [left === 0]);

  const answer = async (i: number, c: number) => {
    if (practice && at.answers[i] !== null) return;
    const answers = [...at.answers]; answers[i] = c;
    setAt({ ...at, answers });
    try {
      const r = await api<Feedback & { saved?: boolean }>(`/attempts/${at.id}/answer`, { token: at.token, index: i, choice: c });
      if (practice) setAt((a) => { const f = [...a.feedback]; f[i] = r; return { ...a, answers, feedback: f }; });
    } catch (e) { fail(e); }
  };
  const setProgram = (i: number, p: Block[]) => setAt((a) => { const pr = [...a.programs]; pr[i] = p; return { ...a, programs: pr }; });

  const done = at.answers.filter((x) => x !== null).length;
  const pdone = at.programs.filter((p) => p && p.length > 0).length;
  const right = practice ? at.feedback.filter((f) => f?.ok).length : 0;
  const next = () => {
    if (pos.part === "t") setPos(pos.i < 24 ? { part: "t", i: pos.i + 1 } : { part: "p", i: 0 });
    else if (pos.i < at.tasks.length - 1) setPos({ part: "p", i: pos.i + 1 });
  };
  const prev = () => {
    if (pos.part === "p") setPos(pos.i > 0 ? { part: "p", i: pos.i - 1 } : { part: "t", i: 24 });
    else if (pos.i > 0) setPos({ part: "t", i: pos.i - 1 });
  };

  return (
    <div class="test">
      <aside class="nav nb">
        <div class="navtop">
          {left !== null ? (
            <div class={"clock mono" + (left < 300 ? " low" : "")}><Icon n="clock" s={18} /> {fmtTime(left)}</div>
          ) : (
            <div class="clock mono free"><Icon n="eye" s={18} /> Mashq</div>
          )}
          <div class="prog"><i style={{ width: `${((done + pdone) / 30) * 100}%` }} /></div>
          <small class="mu">{done}/25 savol · {pdone}/5 amaliy{practice && done ? ` · ${right} to‘g‘ri` : ""}</small>
        </div>
        <div class="kick">Nazariya</div>
        <div class="grid">
          {at.questions.map((_, i) => {
            const f = at.feedback[i];
            const st = f ? (f.ok ? "ok" : "no") : at.answers[i] !== null ? "done" : "";
            return <button class={`cell ${st}${pos.part === "t" && pos.i === i ? " cur" : ""}`} onClick={() => setPos({ part: "t", i })}
              aria-label={`${i + 1}-savol`}>{i + 1}</button>;
          })}
        </div>
        <div class="kick">Amaliy</div>
        <div class="grid p">
          {at.tasks.map((t, i) => (
            <button class={`cell${at.programs[i]?.length ? " done" : ""}${pos.part === "p" && pos.i === i ? " cur" : ""}`}
              onClick={() => setPos({ part: "p", i })} title={t.title}>{String.fromCharCode(65 + i)}</button>
          ))}
        </div>
        <button class="btn fin" onClick={() => setConfirm(true)}><Icon n="flag" s={16} /> Yakunlash</button>
      </aside>

      <section class="stage">
        {pos.part === "t" ? (
          <Question at={at} i={pos.i} onAnswer={answer} />
        ) : (
          <Practical at={at} idx={pos.i} onProgram={setProgram} onError={(m) => toast(m)} />
        )}
        <div class="pager">
          <button class="btn ghost" onClick={prev} disabled={pos.part === "t" && pos.i === 0}><Icon n="arrowL" s={16} /> Oldingi</button>
          <span class="mu mono">{pos.part === "t" ? `${pos.i + 1} / 25` : `Amaliy ${pos.i + 1} / 5`}</span>
          {pos.part === "p" && pos.i === at.tasks.length - 1
            ? <button class="btn pk" onClick={() => setConfirm(true)}><Icon n="flag" s={16} /> Yakunlash</button>
            : <button class="btn" onClick={next}>Keyingi <Icon n="arrowR" s={16} /></button>}
        </div>
      </section>

      {confirm && (
        <div class="modal" onClick={() => setConfirm(false)}>
          <div class="dlg nb" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Testni yakunlaysizmi?</h3>
            <p>Javob berilgan: <b>{done}/25</b> savol, <b>{pdone}/5</b> amaliy.
              {done < 25 || pdone < 5 ? " Javobsiz qolganlari 0 ball bo‘ladi." : " Hammasi to‘ldirilgan."}</p>
            <p class="mu">Yakunlangandan keyin javoblarni o‘zgartirib bo‘lmaydi.</p>
            <div class="row">
              <button class="btn ghost" onClick={() => setConfirm(false)}>Davom etish</button>
              <button class="btn pk" disabled={busy} onClick={finish}>{busy ? "Hisoblanmoqda…" : "Ha, yakunlash"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60), r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function Question({ at, i, onAnswer }: { at: Attempt; i: number; onAnswer: (i: number, c: number) => void }) {
  const q = at.questions[i];
  const f = at.feedback[i];
  const chosen = at.answers[i];
  const practice = at.mode === "practice";
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      const n = "1234".indexOf(e.key);
      if (n >= 0 && !(practice && chosen !== null)) onAnswer(i, n);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [i, chosen]);
  return (
    <div class="qcard nb">
      <div class="kick">Savol {i + 1} · <span class={"lv " + q.level}>{LEVEL[q.level]}</span> · {q.topic}</div>
      <h3 class="qt">{q.q}</h3>
      <div class="opts">
        {q.o.map((o, k) => {
          let st = "";
          if (f) st = k === f.right ? "right" : k === chosen ? "wrong" : "fade";
          else if (chosen === k) st = "pick";
          return (
            <button class={"opt " + st} disabled={practice && chosen !== null} onClick={() => onAnswer(i, k)}>
              <span class="ol mono">{"ABCD"[k]}</span><span class="ot">{o}</span>
              {st === "right" && <Icon n="check" s={20} w={3} />}
              {st === "wrong" && <Icon n="x" s={20} w={3} />}
            </button>
          );
        })}
      </div>
      {f && (
        <div class={"fb " + (f.ok ? "ok" : "no")}>
          <b>{f.ok ? "To‘g‘ri!" : `Xato. To‘g‘ri javob: ${"ABCD"[f.right]}`}</b>
          {f.explanation && <p>{f.explanation}</p>}
        </div>
      )}
      {!practice && chosen !== null && <p class="saved mu"><Icon n="check" s={14} w={3} /> Javob saqlandi — o‘zgartirish mumkin</p>}
    </div>
  );
}
