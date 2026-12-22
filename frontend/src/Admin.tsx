import { useEffect, useState } from "preact/hooks";
import { Icon } from "./icons";

interface Row {
  id: string; full_name: string; group: string; mode: string; created_at: string; finished: boolean;
  theory: number; practical: number; total: number; runs: number; checks: number;
}

export function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem("axv-admin") || "");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [group, setGroup] = useState("");
  const [mode, setMode] = useState("exam");

  const load = async (t = token) => {
    setErr("");
    const q = new URLSearchParams();
    if (group) q.set("group", group);
    if (mode) q.set("mode", mode);
    const r = await fetch("/api/admin/attempts?" + q, { headers: { "X-Admin-Token": t } });
    if (!r.ok) { setErr(r.status === 401 ? "Kalit noto‘g‘ri" : "Xatolik"); setRows(null); return; }
    sessionStorage.setItem("axv-admin", t);
    setRows(await r.json());
  };
  useEffect(() => { if (token) load(); }, [group, mode]);

  const groups = [...new Set((rows || []).map((r) => r.group))];
  const fin = (rows || []).filter((r) => r.finished);
  const avg = fin.length ? fin.reduce((s, r) => s + r.total, 0) / fin.length : 0;

  return (
    <main class="admin">
      <header class="top"><a class="logo" href="/"><span class="lg">AXV</span><span class="lt">O‘qituvchi <em>paneli</em></span></a></header>
      {!rows ? (
        <form class="nb startf narrow" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <label class="fl"><span>Admin kaliti (.env dagi ADMIN_TOKEN)</span></label>
          <input class="big" type="password" value={token} onInput={(e) => setToken((e.target as HTMLInputElement).value)} />
          {err && <p class="err">{err}</p>}
          <div class="go"><span /><button class="btn">Kirish <Icon n="arrowR" s={16} /></button></div>
        </form>
      ) : (<>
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
          <span class="sp" />
          <span class="mu">{fin.length} ta yakunlangan · o‘rtacha <b class="mono">{avg.toFixed(1)}</b></span>
          <a class="btn sm" href={`/api/admin/export.csv?token=${encodeURIComponent(token)}`}><Icon n="download" s={15} /> Excel (CSV)</a>
        </div>
        <div class="nb tblw">
          <table class="tbl">
            <thead><tr><th>Sana</th><th>Ism familiya</th><th>Guruh</th><th>Rejim</th><th>Nazariy</th><th>Amaliy</th><th>Jami</th><th>Ishga tush.</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr class={r.finished ? "" : "dim"}>
                  <td class="mono">{new Date(r.created_at).toLocaleString("uz-UZ", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                  <td><b>{r.full_name}</b></td><td>{r.group}</td>
                  <td>{r.mode === "exam" ? "Imtihon" : "Mashq"}</td>
                  <td class="mono">{r.finished ? r.theory : "—"}</td>
                  <td class="mono">{r.finished ? r.practical : "—"}</td>
                  <td class="mono"><b class={r.finished ? (r.total >= 60 ? "g" : "r") : ""}>{r.finished ? r.total : "jarayonda"}</b></td>
                  <td class="mono">{r.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p class="pad mu">Hozircha natija yo‘q.</p>}
        </div>
      </>)}
    </main>
  );
}
