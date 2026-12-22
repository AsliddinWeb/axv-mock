import { useEffect, useRef, useState } from "preact/hooks";
import type { Attempt, Block, Grade, RunResult } from "./api";
import { api, LEVEL } from "./api";
import { Editor, ensureIds } from "./Editor";
import { Icon } from "./icons";

interface Props { at: Attempt; idx: number; onProgram: (i: number, p: Block[]) => void; onError: (m: string) => void }

export function Practical({ at, idx, onProgram, onError }: Props) {
  const task = at.tasks[idx];
  const [prog, setProg] = useState<Block[]>(() => ensureIds(at.programs[idx] || []));
  const [run, setRun] = useState<RunResult | null>(null);
  const [inputs, setInputs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [inp, setInp] = useState("");
  const timer = useRef<number>();
  const inpRef = useRef<HTMLInputElement>(null);
  const practice = at.mode === "practice";

  useEffect(() => {
    setProg(ensureIds(at.programs[idx] || [])); setRun(null); setInputs([]); setGrade(null);
  }, [idx]);

  const change = (p: Block[]) => {
    setProg(p); setGrade(null); onProgram(idx, p);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      api(`/attempts/${at.id}/program`, { token: at.token, task: idx, program: p }).catch((e) => onError(e.message));
    }, 900);
  };

  const exec = async (ins: string[]) => {
    setBusy(true);
    try {
      const r = await api<RunResult>(`/attempts/${at.id}/run`, { token: at.token, task: idx, program: prog, inputs: ins });
      setRun(r); setInputs(ins);
      if (r.status === "need_input") setTimeout(() => inpRef.current?.focus(), 30);
    } catch (e: any) { onError(e.message); } finally { setBusy(false); }
  };
  const check = async () => {
    setBusy(true);
    try {
      setGrade(await api<Grade>(`/attempts/${at.id}/check`, { token: at.token, task: idx, program: prog }));
    } catch (e: any) { onError(e.message); } finally { setBusy(false); }
  };
  const send = (e: Event) => {
    e.preventDefault();
    if (!inp.trim()) return;
    const v = inp.trim(); setInp(""); exec([...inputs, v]);
  };

  return (
    <div class="prac">
      <div class="task nb">
        <div class="kick">Amaliy {idx + 1} / {at.tasks.length} · {task.cat_name} · <span class={"lv " + task.level}>{LEVEL[task.level]}</span></div>
        <h3>{task.title}</h3>
        <p>{task.text}</p>
        <div class="ex">
          {task.examples.map((x) => (
            <div class="exi">
              <div><small>Kiritiladi</small><code>{x.in.length ? x.in.join(", ") : "—"}</code></div>
              <Icon n="arrowR" s={16} />
              <div><small>Chiqadi</small><code>{x.out.join(" · ") || "—"}</code></div>
            </div>
          ))}
        </div>
        <details class="crit"><summary>Nimalar tekshiriladi (5 ball)</summary>
          <ul>{task.checks.map((c) => <li>{c}</li>)}<li>Dastur turli qiymatlar bilan to‘g‘ri natija beradi</li></ul>
        </details>
      </div>

      <div class="work">
        <div class="ed nb">
          <div class="edbar">
            <b>Blok-sxema</b>
            <span class="sp" />
            <small class="mu">{prog.length ? "Blokni bosing — tahrirlash" : ""}</small>
          </div>
          <Editor program={prog} onChange={change} errorBlock={run?.status === "error" ? run.block : null} />
        </div>

        <div class="side">
          <div class="cons nb">
            <div class="edbar">
              <b>Konsol</b><span class="sp" />
              <button class="btn sm" disabled={busy} onClick={() => exec([])}><Icon n="play" s={15} /> Ishga tushirish</button>
            </div>
            <div class="screen mono" aria-live="polite">
              {!run && <span class="dim">Dasturni ishga tushiring — natija shu yerda chiqadi.</span>}
              {run && (<>
                {inputs.length > 0 && <div class="il">Kiritildi: {inputs.join(", ")}</div>}
                {run.output.map((o) => <div class="ol">{o}</div>)}
                {run.status === "done" && <div class="ok">— dastur tugadi —</div>}
                {run.status === "error" && <div class="er"><Icon n="alert" s={15} /> {run.error}</div>}
                {run.status === "need_input" && (
                  <form class="ask" onSubmit={send}>
                    <label>{run.var} <small>({run.vtype})</small> =</label>
                    <input ref={inpRef} value={inp} onInput={(e) => setInp((e.target as HTMLInputElement).value)}
                      class="mono" inputMode={run.vtype === "String" ? "text" : "decimal"} autocomplete="off" />
                    <button class="btn sm" disabled={busy}>OK</button>
                  </form>
                )}
              </>)}
            </div>
          </div>

          {practice ? (
            <div class="nb gradebox">
              <div class="edbar"><b>Tekshirish</b><span class="sp" />
                <button class="btn sm yl" disabled={busy || !prog.length} onClick={check}><Icon n="target" s={15} /> Tekshirish</button>
              </div>
              {!grade && <p class="dim pad">Tayyor bo‘lgach bosing: dastur bir necha qiymat bilan sinaladi va ball qo‘yiladi.</p>}
              {grade && <GradeView g={grade} />}
            </div>
          ) : (
            <div class="nb note"><Icon n="shield" s={18} /><span>Imtihon rejimi: dastur saqlanadi, ball oxirida chiqadi. Konsolda sinab ko‘rishingiz mumkin.</span></div>
          )}
          <Cheat />
        </div>
      </div>
    </div>
  );
}

export function GradeView({ g }: { g: Grade }) {
  return (
    <div class="grade">
      <div class={"gscore " + (g.score >= 4.5 ? "g" : g.score >= 2.5 ? "y" : "r")}>
        <b class="mono">{g.score}</b><span>/ {g.max} ball</span>
      </div>
      <ul class="gl">
        {g.checks.map((c) => (
          <li class={c.ok ? "ok" : "no"}><Icon n={c.ok ? "check" : "x"} s={15} w={3} /> {c.label}</li>
        ))}
      </ul>
      <div class="tests">
        {g.tests.map((t, i) => (
          <div class={"ti " + (t.ok ? "ok" : "no")}>
            <div class="th"><Icon n={t.ok ? "check" : "x"} s={14} w={3} /> Sinov {i + 1}: <code>{t.in.length ? t.in.join(", ") : "kiritishsiz"}</code></div>
            {!t.ok && (<div class="td">
              <div><small>Kutilgan</small><code>{t.expected.join(" · ") || "—"}</code></div>
              <div><small>Sizda</small><code>{t.got.join(" · ") || "—"}</code></div>
              {t.why && <div class="why">{t.why}</div>}
            </div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Cheat() {
  return (
    <details class="nb cheat">
      <summary><Icon n="bulb" s={16} /> Yordamchi: belgilar</summary>
      <table>
        <tr><td><code>+ - * /</code></td><td>qo‘shish, ayirish, ko‘paytirish, bo‘lish</td></tr>
        <tr><td><code>%</code></td><td>qoldiq: 7 % 2 = 1</td></tr>
        <tr><td><code>== !=</code></td><td>teng, teng emas</td></tr>
        <tr><td><code>&gt; &lt; &gt;= &lt;=</code></td><td>katta, kichik, katta yoki teng…</td></tr>
        <tr><td><code>AND OR NOT</code></td><td>va, yoki, emas</td></tr>
        <tr><td><code>"Matn: " &amp; s</code></td><td>matn va qiymatni ulash</td></tr>
      </table>
    </details>
  );
}
