import { useState } from "preact/hooks";
import type { Result } from "./api";
import { LEVEL } from "./api";
import { Icon } from "./icons";
import { GradeView } from "./Practical";

const COLORS: Record<string, string> = { mint: "#059669", blue: "#4f46e5", yellow: "#d97706", pink: "#dc2626" };

export function ResultView({ res, onHome }: { res: Result; onHome: () => void }) {
  const [filter, setFilter] = useState<"wrong" | "all">("wrong");
  const [open, setOpen] = useState<number | null>(null);
  const R = 70, C = 2 * Math.PI * R;
  const mins = Math.round(res.duration_s / 60);
  const review = res.review.map((r, i) => ({ ...r, i })).filter((r) => filter === "all" || r.chosen !== r.a);

  return (
    <div class="result">
      <section class="rhero nb" style={{ "--bc": COLORS[res.band.color] || COLORS.yellow }}>
        <div class="dial">
          <svg viewBox="0 0 180 180" width="180" height="180" aria-hidden="true">
                        <circle cx="90" cy="90" r={R} fill="none" stroke="#e3e8ef" stroke-width="14" />
            <circle cx="90" cy="90" r={R} fill="none" stroke={COLORS[res.band.color] || COLORS.yellow} stroke-width="14"
              stroke-dasharray={`${(C * res.total) / 100} ${C}`} transform="rotate(-90 90 90)" stroke-linecap="round" />
          </svg>
          <div class="dv"><b class="mono">{fmt(res.total)}</b><span>/ 100</span></div>
        </div>
        <div class="rtxt">
          <div class="kick">{res.mode === "exam" ? "Imtihon rejimi" : "Mashq rejimi"} · {res.group} · {mins} daqiqa</div>
          <h1>{res.full_name}</h1>
          <div class="pills">
            <span class={"pill " + (res.passed ? "g" : "r")}>{res.passed ? "O‘tdi" : "O‘tmadi"} (o‘tish bali {res.pass_mark ?? 50})</span>
            <span class="pill">Baho: <b class="mono">{res.grade}</b></span>
          </div>
          <h2 class="band">{res.band.title}</h2>
          <p>{res.band.text}</p>
        </div>
      </section>

      {res.actions.auto_finish && (
        <div class="nb autof"><Icon n="alert" s={22} /><div><b>Test avtomatik topshirildi</b><span>Sabab: {res.actions.auto_finish}</span></div></div>
      )}
      {!res.actions.auto_finish && res.mode === "exam" && (res.actions.violations || 0) > 0 && (
        <div class="nb autof y"><Icon n="shield" s={22} /><div><b>Oynadan chiqish: {res.actions.violations}/3</b><span>Haqiqiy imtihonda 3 tasida test avtomatik topshiriladi.</span></div></div>
      )}
      <div class="rgrid">
        <div class="nb stat">
          <div class="shd"><div class="sico b"><Icon n="book" s={20} /></div><div class="kick">Nazariy qism</div></div>
          <b class="mono big">{fmt(res.theory.score)}<small>/75</small></b>
          <small class="mu">{res.theory.correct} ta to‘g‘ri / {res.theory.count}</small>
          <div class="lvls">
            {Object.entries(res.levels).map(([k, [ok, n]]) => (
              <div class="lvr">
                <span class={"lv " + k}>{LEVEL[k]}</span>
                <div class="bar"><i style={{ width: `${(ok / n) * 100}%` }} /></div>
                <span class="mono">{ok}/{n}</span>
              </div>
            ))}
          </div>
        </div>
        <div class="nb stat">
          <div class="shd"><div class="sico g"><Icon n="flow" s={20} /></div><div class="kick">Amaliy qism</div></div>
          <b class="mono big">{fmt(res.practical.score)}<small>/25</small></b>
          <small class="mu">Dastur {res.actions.runs || 0} marta ishga tushirilgan{res.actions.checks ? `, ${res.actions.checks} marta tekshirilgan` : ""}</small>
          <div class="lvls">
            {res.practical.items.map((p) => (
              <div class="lvr">
                <span class="tt">{p.title}</span>
                <div class="bar"><i style={{ width: `${(p.score / p.max) * 100}%` }} /></div>
                <span class="mono">{fmt(p.score)}/5</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {res.tips.length > 0 && (<>
        <h2 class="mh">Sizga tavsiyalar</h2>
        <div class="tips">
          {res.tips.map((t) => (
            <div class="tip nb">
              <div class="ti"><Icon n={t.icon} s={22} /></div>
              <div>
                <b>{t.title}</b>
                {t.text && <p>{t.text}</p>}
                {t.items && <ul>{t.items.map((x) => <li>{x}</li>)}</ul>}
              </div>
            </div>
          ))}
        </div>
      </>)}

      <h2 class="mh">Amaliy tahlil</h2>
      <div class="pitems">
        {res.practical.items.map((p, i) => (
          <div class="pitem nb">
            <button class="ph" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              <span class="mono pl">{String.fromCharCode(65 + i)}</span>
              <span class="pt">{p.title}</span>
              <span class={"sc mono " + (p.score >= 4.5 ? "g" : p.score >= 2.5 ? "y" : "r")}>{fmt(p.score)}/5</span>
              <Icon n={open === i ? "up" : "down"} s={16} />
            </button>
            {open === i && (
              <div class="pb">
                <GradeView g={p} />
                <div class="tipline"><Icon n="bulb" s={16} /> {p.tip}</div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div class="revhead">
        <h2 class="mh">Savollar tahlili</h2>
        <div class="seg">
          <button class={filter === "wrong" ? "on" : ""} onClick={() => setFilter("wrong")}>Xatolar ({res.review.filter((r) => r.chosen !== r.a).length})</button>
          <button class={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>Hammasi (25)</button>
        </div>
      </div>
      <div class="review">
        {review.length === 0 && <p class="nb pad">Xato yo‘q — barakalla!</p>}
        {review.map((r) => (
          <div class={"rv nb " + (r.chosen === r.a ? "ok" : "no")}>
            <div class="kick">Savol {r.i + 1} · <span class={"lv " + r.level}>{LEVEL[r.level]}</span> · {r.topic}</div>
            <p class="rq">{r.q}</p>
            <div class="ra">
              {r.chosen !== null && r.chosen !== r.a && <div class="bad"><Icon n="x" s={14} w={3} /> Sizning javob: {r.o[r.chosen]}</div>}
              {r.chosen === null && <div class="bad"><Icon n="x" s={14} w={3} /> Javob berilmagan</div>}
              <div class="good"><Icon n="check" s={14} w={3} /> To‘g‘ri: {r.o[r.a]}</div>
            </div>
            {r.e && <p class="re">{r.e}</p>}
          </div>
        ))}
      </div>

      <div class="again">
        <button class="btn big" onClick={onHome}><Icon n="refresh" s={18} /> Yana ishlash</button>
        <button class="btn big ghost" onClick={() => print()}><Icon n="download" s={18} /> Chop etish / PDF</button>
      </div>
    </div>
  );
}

function fmt(x: number) { return Number.isInteger(x) ? String(x) : x.toFixed(1); }
