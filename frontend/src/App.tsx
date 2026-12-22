import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Attempt, Block, Config, Feedback, Result } from "./api";
import { api, ApiError, LEVEL, saved } from "./api";
import { Icon } from "./icons";
import { Practical } from "./Practical";
import { ResultView } from "./Result";
import { Admin } from "./Admin";

const LIMIT_S = 3;
const MAX_VIOL = 3;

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
          <span class="lg">AXV</span><span class="lt">Imtihon mashqi</span>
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

  const pick = (m: "practice" | "exam") => {
    setMode(m);
    setTimeout(() => document.getElementById("startf")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };
  const [rules, setRules] = useState(false);
  const [agree, setAgree] = useState(false);
  const start = async (e?: Event) => {
    e?.preventDefault();
    if (!mode) return;
    if (!group) { toast("Guruhingizni tanlang"); return; }
    if (name.trim().split(/\s+/).length < 2) { toast("Familiya va ismni to‘liq yozing (masalan: Aliyev Vali)"); return; }
    if (mode === "exam" && !rules) { setAgree(false); setRules(true); return; }
    setBusy(true);
    try {
      const a = await api<Attempt>("/attempts", { mode, group, full_name: name });
      localStorage.setItem("axv-name", name.trim()); localStorage.setItem("axv-group", group);
      saved.set({ id: a.id, token: a.token!, mode });
      onStart(a);
    } catch (err: any) { toast(err.message); setRules(false); } finally { setBusy(false); }
  };

  return (
    <div class="home">
      {rules && (
        <div class="modal" onClick={() => !busy && setRules(false)}>
          <div class="dlg nb rules" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div class="kick">Imtihon qoidalari</div>
            <h3>Boshlashdan oldin o‘qing</h3>
            <ul>
              <li><Icon n="list" s={18} /><span><b>30 ta topshiriq, {cfg?.exam_minutes ?? 90} daqiqa:</b> 25 ta test savoli va 5 ta Flowgorithm amaliy topshirig‘i.</span></li>
              <li><Icon n="alert" s={18} /><span><b>Boshqa oyna yoki dasturga o‘tmang.</b> 3 soniyadan uzoq chiqish buzilish sanaladi, <b>3 ta buzilishda test avtomatik topshiriladi</b>.</span></li>
              <li><Icon n="x" s={18} /><span><b>Telefon ishlatish taqiqlanadi.</b> Tarjimon kengaytmalarini (Google Translate va h.k.) o‘chirib qo‘ying.</span></li>
              <li><Icon n="clock" s={18} /><span><b>Vaqt to‘xtamaydi.</b> Kompyuter o‘chib qolsa, javoblar saqlanadi, qayta kirib davom ettirasiz, lekin vaqt ketaveradi.</span></li>
              <li><Icon n="check" s={18} /><span>Javoblar avtomatik saqlanadi. Vaqt tugaganda test o‘zi topshiriladi.</span></li>
            </ul>
            <label class="agree"><input type="checkbox" checked={agree} onChange={(e) => setAgree((e.target as HTMLInputElement).checked)} />
              <span>Qoidalar bilan tanishdim</span></label>
            <div class="row">
              <button class="btn ghost" disabled={busy} onClick={() => setRules(false)}>Ortga</button>
              <button class="btn pk" disabled={!agree || busy} onClick={() => start()}>{busy ? "Boshlanmoqda…" : "Imtihonni boshlash"} <Icon n="arrowR" s={16} /></button>
            </div>
          </div>
        </div>
      )}
      <section class="hero">
        <div class="hero-txt">
          <div class="hbadge"><span class="dot" /> 8-sinf · Informatika · yakuniy imtihon</div>
          <h1>Imtihonni <span>oldindan</span> topshirib ko‘ring</h1>
          <p class="sub">Haqiqiy imtihon tuzilishi: 25 ta nazariy savol va Flowgorithm’da 5 ta amaliy topshiriq. Natijaga qarab
            nimani takrorlash kerakligini aytib beramiz.</p>
          <div class="hcta">
            <button class="btn big light" onClick={() => pick("practice")}><Icon n="eye" s={18} /> Mashqdan boshlash</button>
            <button class="btn big glass" onClick={() => pick("exam")}><Icon n="clock" s={18} /> Imtihon rejimi</button>
          </div>
          <div class="facts">
            <div class="fact"><b class="mono">{cfg?.questions ?? 498}</b><span>savollar bazasi</span></div>
            <div class="fact"><b class="mono">25 + 5</b><span>savol + amaliy</span></div>
            <div class="fact"><b class="mono">{cfg?.exam_minutes ?? 90}</b><span>daqiqa</span></div>
            <div class="fact yl"><b class="mono">{cfg?.pass_mark ?? 50}</b><span>o‘tish bali</span></div>
          </div>
        </div>
        <div class="art" aria-hidden="true">
          <div class="artc"><HeroArt /></div>
          <div class="float f1"><Icon n="check" s={16} w={3} /> Amaliy: <b>5/5</b></div>
          <div class="float f2"><Icon n="target" s={16} /> Natija: <b>86</b> · A’lo</div>
        </div>
      </section>

      {resume && (
        <div class="resume nb">
          <div class="ricon"><Icon n="refresh" s={22} /></div>
          <div><b>Tugallanmagan test bor</b><small>{resume.full_name} · {resume.mode === "exam" ? "Imtihon" : "Mashq"} · {resume.answers.filter((x) => x !== null).length}/25 javob</small></div>
          <span class="sp" />
          <button class="btn" onClick={() => onStart(resume)}>Davom ettirish <Icon n="arrowR" s={16} /></button>
        </div>
      )}

      <section class="steps">
        {[
          ["list", "Rejimni tanlang", "Mashqda xatolarni darhol ko‘rasiz, imtihonda esa haqiqiy sharoitda ishlaysiz."],
          ["flow", "Savol va amaliy", "25 ta test savoli va Flowgorithm blok-sxemasida 5 ta dastur tuzasiz."],
          ["sparkle", "Natija va tavsiya", "Ball, baho, zaif mavzular va har bir xatoning izohini olasiz."],
        ].map(([ic, t, d], i) => (
          <div class="step">
            <div class="snum">{i + 1}</div>
            <div class="sico"><Icon n={ic} s={22} /></div>
            <b>{t}</b>
            <p>{d}</p>
          </div>
        ))}
      </section>

      <div class="shead" id="modes">
        <h2 class="mh">Rejimni tanlang</h2>
        <p class="mu">Ikkala rejimda ham savollar har safar yangidan tanlanadi.</p>
      </div>
      <div class="modes">
        <button class={"modec nb mint" + (mode === "practice" ? " on" : "")} onClick={() => pick("practice")} aria-pressed={mode === "practice"}>
          <div class="mhd"><div class="mi"><Icon n="eye" s={28} /></div><span class="tagp g">Boshlash uchun</span></div>
          <h3>Mashq rejimi</h3>
          <p class="md">O‘rganish uchun: har qadamda yordam va izoh.</p>
          <ul>
            <li><Icon n="check" s={15} w={3} /> Har javobdan keyin to‘g‘ri yoki xato ekanini darhol ko‘rasiz</li>
            <li><Icon n="check" s={15} w={3} /> Xatoning izohi chiqadi</li>
            <li><Icon n="check" s={15} w={3} /> Amaliyda «Tekshirish» tugmasi — ball va maslahat</li>
            <li><Icon n="check" s={15} w={3} /> Vaqt cheklanmagan</li>
          </ul>
          <div class="mfoot">{mode === "practice" ? "Tanlandi" : "Tanlash"} <Icon n="arrowR" s={16} /></div>
        </button>
        <button class={"modec nb pink" + (mode === "exam" ? " on" : "")} onClick={() => pick("exam")} aria-pressed={mode === "exam"}>
          <div class="mhd"><div class="mi"><Icon n="clock" s={28} /></div><span class="tagp">Haqiqiy sharoit</span></div>
          <h3>Imtihon rejimi</h3>
          <p class="md">O‘zingizni sinash uchun: xuddi imtihondagidek.</p>
          <ul>
            <li><Icon n="check" s={15} w={3} /> Haqiqiy imtihondek: {cfg?.exam_minutes ?? 90} daqiqa vaqt</li>
            <li><Icon n="check" s={15} w={3} /> To‘g‘ri-noto‘g‘ri oxirida ko‘rsatiladi</li>
            <li><Icon n="check" s={15} w={3} /> Boshqa oynaga o‘tish nazorat qilinadi</li>
            <li><Icon n="check" s={15} w={3} /> Bahoni (2–5) va tavsiyalarni olasiz</li>
          </ul>
          <div class="mfoot">{mode === "exam" ? "Tanlandi" : "Tanlash"} <Icon n="arrowR" s={16} /></div>
        </button>
      </div>

      {mode && (
        <form class="startf nb" id="startf" onSubmit={start}>
          <div class="fhead"><div class={"fico " + mode}><Icon n={mode === "exam" ? "clock" : "eye"} s={22} /></div>
            <div><b>{mode === "exam" ? "Imtihon rejimi" : "Mashq rejimi"}</b><small>Guruhingizni tanlang va ismingizni yozing</small></div></div>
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
      <rect x="95" y="14" width="110" height="34" rx="17" fill="#ede9fe" stroke="#475569" stroke-width="1.6" />
      <text x="150" y="37" text-anchor="middle" font-weight="900" font-size="15" fill="#0f172a">Main</text>
      <path d="M150 48v18" stroke="#475569" stroke-width="1.6" />
      <path d="M88 66h138l-14 34H74z" fill="#dbeafe" stroke="#475569" stroke-width="1.6" />
      <text x="150" y="89" text-anchor="middle" font-weight="800" font-size="14" font-family="ui-monospace,Menlo" fill="#0f172a">Input n</text>
      <path d="M150 100v16" stroke="#475569" stroke-width="1.6" />
      <path d="M150 116l62 30-62 30-62-30z" fill="#ffedd5" stroke="#475569" stroke-width="1.6" />
      <text x="150" y="151" text-anchor="middle" font-weight="800" font-size="13" font-family="ui-monospace,Menlo" fill="#0f172a">n % 2 == 0</text>
      <path d="M88 146H46v46M212 146h42v46" stroke="#475569" stroke-width="1.6" fill="none" />
      <text x="62" y="138" font-weight="900" font-size="12" fill="#059669">True</text>
      <text x="216" y="138" font-weight="900" font-size="12" fill="#dc2626">False</text>
      <path d="M14 192h74l-10 30H4z" fill="#dcfce7" stroke="#475569" stroke-width="1.6" />
      <text x="46" y="212" text-anchor="middle" font-weight="800" font-size="13" fill="#0f172a">"Juft"</text>
      <path d="M222 192h74l-10 30h-74z" fill="#dcfce7" stroke="#475569" stroke-width="1.6" />
      <text x="254" y="212" text-anchor="middle" font-weight="800" font-size="13" fill="#0f172a">"Toq"</text>
      <path d="M46 222v26h208v-26M150 248v12" stroke="#475569" stroke-width="1.6" fill="none" />
      <rect x="95" y="260" width="110" height="32" rx="16" fill="#ede9fe" stroke="#475569" stroke-width="1.6" />
      <text x="150" y="281" text-anchor="middle" font-weight="900" font-size="15" fill="#0f172a">End</text>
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
  const [viol, setViol] = useState<number>(init.actions?.violations || 0);
  const [warn, setWarn] = useState<{ n: number; sec: number } | null>(null);
  const reportRef = useRef<(sec: number) => void>(() => {});
  reportRef.current = async (sec: number) => {
    try {
      const r = await api<{ violations: number; max: number; finished: boolean; result: Result | null }>(
        `/attempts/${at.id}/violation`, { token: at.token, seconds: sec });
      setViol(r.violations);
      if (r.finished && r.result) { onFinish(r.result); return; }
      setWarn({ n: r.violations, sec });
    } catch (e) { fail(e); }
  };
  useEffect(() => {
    if (practice) return;
    let since: number | null = null;
    const away = () => { if (since === null) since = Date.now(); };
    const back = () => {
      if (since === null || document.visibilityState !== "visible" || !document.hasFocus()) return;
      const sec = (Date.now() - since) / 1000;
      since = null;
      if (sec > LIMIT_S) reportRef.current(sec);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    addEventListener("blur", away);
    addEventListener("focus", back);
    document.addEventListener("visibilitychange", vis);
    return () => {
      removeEventListener("blur", away);
      removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [at.id]);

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
          {!practice && (
            <div class={"viol" + (viol ? " on" : "")} title="Boshqa oyna yoki dasturga 3 soniyadan ko‘p o‘tish">
              <Icon n="shield" s={15} /> Oynadan chiqish: <b class="mono">{viol}/{MAX_VIOL}</b>
            </div>
          )}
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

      {warn && (
        <div class="modal">
          <div class="dlg nb warnd" role="alertdialog" aria-modal="true">
            <div class="wico"><Icon n="alert" s={30} /></div>
            <h3>Ogohlantirish: {warn.n}/{MAX_VIOL}</h3>
            <p>Siz test oynasidan <b>{Math.round(warn.sec)} soniya</b> chiqib ketdingiz. Imtihonda boshqa oyna yoki dasturga
              3 soniyadan uzoq o‘tish <b>buzilish</b> sanaladi.</p>
            <p><b>{MAX_VIOL - warn.n === 1 ? "Yana bir marta" : `Yana ${MAX_VIOL - warn.n} marta`}</b> takrorlansa, imtihon avtomatik topshiriladi.</p>
            <div class="row"><button class="btn" onClick={() => setWarn(null)}>Tushundim, davom etaman</button></div>
          </div>
        </div>
      )}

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
      <div class="qhead">
        <span class="qnum mono">{String(i + 1).padStart(2, "0")}<small>/25</small></span>
        <span class={"lv " + q.level}>{LEVEL[q.level]}</span>
        <span class="qtopic">{q.topic}</span>
      </div>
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
