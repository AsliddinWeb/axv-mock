import { useEffect, useState } from "preact/hooks";
import { Icon } from "./icons";

interface Row {
  id: string; full_name: string; group: string; mode: string; created_at: string; finished: boolean;
  theory: number; practical: number; total: number; runs: number; checks: number;
  violations: number; auto_finish: string | null;
}
const KEY = "axv-admin-session";

async function call(path: string, token: string) {
  const r = await fetch("/api/admin" + path, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401) throw new Error("401");
  if (!r.ok) throw new Error("Xatolik (" + r.status + ")");
  return r;
}

export function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY) || "");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [group, setGroup] = useState("");
  const [mode, setMode] = useState("exam");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const logout = () => { sessionStorage.removeItem(KEY); setToken(""); setRows(null); };
  const guard = (e: any) => { if (e.message === "401") { logout(); setMsg("Sessiya tugadi, qaytadan kiring"); } else setMsg(e.message); };

  const load = async () => {
    if (!token) return;
    const q = new URLSearchParams();
    if (group) q.set("group", group);
    if (mode) q.set("mode", mode);
    try { setRows(await (await call("/attempts?" + q, token)).json()); } catch (e) { guard(e); }
  };
  useEffect(() => { load(); }, [token, group, mode]);

  const excel = async () => {
    setBusy(true);
    try {
      const r = await call("/export.xlsx" + (mode ? `?mode=${mode}` : ""), token);
      const name = /filename=([^;]+)/.exec(r.headers.get("Content-Disposition") || "")?.[1] || "natijalar.xlsx";
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { guard(e); } finally { setBusy(false); }
  };

  if (!token) return <Login onIn={(t) => { sessionStorage.setItem(KEY, t); setToken(t); setMsg(""); }} note={msg} />;

  const groups = [...new Set((rows || []).map((r) => r.group))];
  const fin = (rows || []).filter((r) => r.finished);
  const avg = fin.length ? fin.reduce((s, r) => s + r.total, 0) / fin.length : 0;

  return (
    <div class="admin">
      <header class="top">
        <a class="logo" href="/"><span class="lg">AXV</span><span class="lt">O‘qituvchi paneli</span></a>
        <button class="btn sm ghost" style={{ marginLeft: "auto" }} onClick={logout}>Chiqish</button>
      </header>
      <div class="abar">
        <div class="seg">
          {[["exam", "Imtihon"], ["practice", "Mashq"], ["", "Hammasi"]].map(([v, l]) => (
            <button class={mode === v ? "on" : ""} onClick={() => setMode(v)}>{l}</button>
          ))}
        </div>
        <select value={group} onChange={(e) => setGroup((e.target as HTMLSelectElement).value)}>
          <option value="">Barcha guruhlar</option>
          {groups.map((g) => <option>{g}</option>)}
        </select>
        <button class="btn sm ghost" onClick={load} title="Yangilash"><Icon n="refresh" s={15} /></button>
        <span class="sp" />
        <button class="btn sm xl" disabled={busy} onClick={excel}><Icon n="download" s={15} /> {busy ? "Tayyorlanmoqda…" : "Excel’ga yuklash"}</button>
      </div>
      <div class="kpis">
        <div class="kpi nb"><div class="sico b"><Icon n="user" s={20} /></div><div><b class="mono">{fin.length}</b><span>yakunlangan</span></div></div>
        <div class="kpi nb"><div class="sico v"><Icon n="target" s={20} /></div><div><b class="mono">{avg.toFixed(1)}</b><span>o‘rtacha ball</span></div></div>
        <div class="kpi nb"><div class="sico g"><Icon n="check" s={20} /></div><div><b class="mono">{fin.length ? Math.round((100 * fin.filter((r) => r.total >= 60).length) / fin.length) : 0}%</b><span>o‘tganlar</span></div></div>
        <div class="kpi nb"><div class="sico r"><Icon n="shield" s={20} /></div><div><b class="mono">{fin.filter((r) => r.violations > 0).length}</b><span>oynadan chiqqan</span></div></div>
      </div>
      {msg && <p class="err pad">{msg}</p>}
      <div class="nb tblw">
        <table class="tbl">
          <thead><tr><th>Sana</th><th>Ism familiya</th><th>Guruh</th><th>Rejim</th><th>Nazariy</th><th>Amaliy</th><th>Jami</th><th>Ishga tush.</th><th>Oynadan chiqish</th></tr></thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr class={r.finished ? "" : "dim"}>
                <td class="mono">{new Date(r.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                <td><b>{r.full_name}</b></td><td>{r.group}</td>
                <td>{r.mode === "exam" ? "Imtihon" : "Mashq"}</td>
                <td class="mono">{r.finished ? r.theory : "—"}</td>
                <td class="mono">{r.finished ? r.practical : "—"}</td>
                <td class="mono"><b class={r.finished ? (r.total >= 60 ? "g" : "r") : ""}>{r.finished ? r.total : "jarayonda"}</b></td>
                <td class="mono">{r.runs}</td>
                <td class="mono" title={r.auto_finish || ""}><span class={r.violations ? "r" : ""}>{r.mode === "exam" ? `${r.violations}/3` : "—"}</span>{r.auto_finish ? " · avto" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows && rows.length === 0 && <p class="pad mu">Hozircha natija yo‘q.</p>}
        {!rows && <p class="pad mu">Yuklanmoqda…</p>}
      </div>
    </div>
  );
}

function Login({ onIn, note }: { onIn: (t: string) => void; note: string }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState(note);
  const [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: u, password: p }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(typeof j.detail === "string" ? j.detail : "Xatolik"); setP(""); return; }
      onIn(j.token);
    } catch { setErr("Internet aloqasi yo‘q"); } finally { setBusy(false); }
  };
  return (
    <div class="admin">
      <header class="top"><a class="logo" href="/"><span class="lg">AXV</span><span class="lt">O‘qituvchi paneli</span></a></header>
      <form class="nb startf narrow" onSubmit={submit}>
        <div class="lockic"><Icon n="shield" s={28} /></div>
        <h3 class="lh">Kirish</h3>
        <label class="fl" for="au"><span>Login</span></label>
        <input id="au" class="big" value={u} onInput={(e) => setU((e.target as HTMLInputElement).value)}
          autocomplete="username" autocapitalize="off" spellcheck={false} required />
        <label class="fl" for="ap"><span>Parol</span></label>
        <input id="ap" class="big" type="password" value={p} onInput={(e) => setP((e.target as HTMLInputElement).value)}
          autocomplete="current-password" required />
        {err && <p class="err">{err}</p>}
        <div class="go"><small class="mu">5 ta xato urinishdan keyin 15 daqiqa bloklanadi</small>
          <button class="btn" disabled={busy}>{busy ? "Tekshirilmoqda…" : "Kirish"} <Icon n="arrowR" s={16} /></button></div>
      </form>
    </div>
  );
}
