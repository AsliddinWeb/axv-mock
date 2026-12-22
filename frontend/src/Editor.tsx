import { useEffect, useRef, useState } from "preact/hooks";
import type { Block, BlockType } from "./api";
import { uid } from "./api";
import { Icon } from "./icons";

/* ---------------------------------------------------------------- yordamchilar */
const NAMES: Record<BlockType, string> = {
  declare: "Declare", input: "Input", output: "Output", assign: "Assign", if: "If", for: "For", while: "While",
};
const HINT: Record<BlockType, string> = {
  declare: "o‘zgaruvchi e’lon qilish", input: "klaviaturadan o‘qish", output: "ekranga chiqarish",
  assign: "hisoblash", if: "shart: True / False", for: "sanovchi sikl", while: "shartli sikl",
};
export const PALETTE: BlockType[] = ["declare", "input", "output", "assign", "if", "for", "while"];

export function newBlock(t: BlockType): Block {
  const id = uid();
  switch (t) {
    case "declare": return { id, t, vtype: "Integer", names: "" };
    case "input": return { id, t, var: "" };
    case "output": return { id, t, expr: "" };
    case "assign": return { id, t, var: "", expr: "" };
    case "if": return { id, t, cond: "", yes: [], no: [] };
    case "for": return { id, t, var: "i", from: "1", to: "10", step: "1", body: [] };
    case "while": return { id, t, cond: "", body: [] };
  }
}

type Slot = { owner: string; key: "root" | "yes" | "no" | "body" };

function clone(p: Block[]): Block[] { return JSON.parse(JSON.stringify(p)); }
function listOf(p: Block[], s: Slot): Block[] | null {
  if (s.owner === "root") return p;
  for (const b of p) {
    if (b.id === s.owner) return (b as any)[s.key];
    for (const k of ["yes", "no", "body"]) {
      const sub = (b as any)[k] as Block[] | undefined;
      if (sub) { const r = listOf(sub, s); if (r) return r; }
    }
  }
  return null;
}
function findParent(p: Block[], id: string): [Block[], number] | null {
  const i = p.findIndex((b) => b.id === id);
  if (i >= 0) return [p, i];
  for (const b of p) for (const k of ["yes", "no", "body"]) {
    const sub = (b as any)[k] as Block[] | undefined;
    if (sub) { const r = findParent(sub, id); if (r) return r; }
  }
  return null;
}
export function ensureIds(p: Block[]): Block[] {
  return (p || []).map((b: any) => {
    const n = { ...b, id: b.id || uid() };
    for (const k of ["yes", "no", "body"]) if (n[k]) n[k] = ensureIds(n[k]);
    return n;
  });
}

export function label(b: Block): string {
  switch (b.t) {
    case "declare": return `${b.vtype} ${b.names || "…"}`;
    case "input": return b.var || "…";
    case "output": return b.expr || "…";
    case "assign": return `${b.var || "…"} = ${b.expr || "…"}`;
    case "if": return b.cond || "shart…";
    case "while": return b.cond || "shart…";
    case "for": return `${b.var || "i"} = ${b.from || "?"} to ${b.to || "?"}${b.step && b.step !== "1" ? ` step ${b.step}` : ""}`;
  }
}

/* ---------------------------------------------------------------- muharrir */
interface Props {
  program: Block[]; onChange: (p: Block[]) => void; errorBlock?: string | null; readOnly?: boolean;
}

export function Editor({ program, onChange, errorBlock, readOnly }: Props) {
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null); // "owner:key:index"

  useEffect(() => { if (errorBlock) setSel(errorBlock); }, [errorBlock]);

  const mutate = (fn: (p: Block[]) => void) => { const p = clone(program); fn(p); onChange(p); };
  const insert = (s: Slot, i: number, t: BlockType) => {
    const b = newBlock(t);
    mutate((p) => { listOf(p, s)?.splice(i, 0, b); });
    setMenu(null); setSel(b.id);
  };
  const update = (id: string, patch: Partial<Block>) =>
    mutate((p) => { const r = findParent(p, id); if (r) Object.assign(r[0][r[1]], patch); });
  const remove = (id: string) => { mutate((p) => { const r = findParent(p, id); if (r) r[0].splice(r[1], 1); }); setSel(null); };
  const move = (id: string, d: number) => mutate((p) => {
    const r = findParent(p, id); if (!r) return;
    const [arr, i] = r; const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  });

  const adder = (s: Slot, i: number) => {
    if (readOnly) return <div class="wire" key={`w${i}`} />;
    const k = `${s.owner}:${s.key}:${i}`;
    const open = menu === k;
    return (
      <div key={`w${i}`} class={"wire" + (open ? " open" : "")}>
        <button class="add" title="Blok qo‘shish" aria-label="Blok qo‘shish"
          onClick={(e) => { e.stopPropagation(); setMenu(open ? null : k); }}>
          <Icon n={open ? "x" : "plus"} s={14} w={3} />
        </button>
        {open && (
          <div class="pal nb" onClick={(e) => e.stopPropagation()}>
            {PALETTE.map((t) => (
              <button class={"pi k-" + t} onClick={() => insert(s, i, t)}>
                <i /> <b>{NAMES[t]}</b><small>{HINT[t]}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const seq = (list: Block[], s: Slot) => (
    <div class="seq">
      {adder(s, 0)}
      {list.flatMap((b, i) => [node(b), adder(s, i + 1)])}
    </div>
  );

  const node = (b: Block) => {
    const active = sel === b.id;
    const err = errorBlock === b.id;
    const head = (
      <div class={`shape k-${b.t}${active ? " sel" : ""}${err ? " err" : ""}`}
        onClick={(e) => { e.stopPropagation(); if (!readOnly) setSel(active ? null : b.id); }}>
        <span class="tag">{NAMES[b.t]}</span>
        <span class="txt mono">{label(b)}</span>
      </div>
    );
    const form = active && !readOnly && (
      <Form key={b.id} b={b} update={update} remove={remove} move={move} close={() => setSel(null)} />
    );
    if (b.t === "if") {
      return (
        <div class="node ifn" key={b.id}>
          {head}{form}
          <div class="branches">
            <div class="br"><span class="lbl t">True</span>{seq(b.yes, { owner: b.id, key: "yes" })}</div>
            <div class="br"><span class="lbl f">False</span>{seq(b.no, { owner: b.id, key: "no" })}</div>
          </div>
          <div class="merge" />
        </div>
      );
    }
    if (b.t === "for" || b.t === "while") {
      return (
        <div class="node loopn" key={b.id}>
          {head}{form}
          <div class="body">
            <span class="lbl t">{b.t === "for" ? "Har aylanishda" : "True bo‘lsa"}</span>
            {seq(b.body, { owner: b.id, key: "body" })}
            <span class="back">↺ {b.t === "for" ? "keyingi qiymat" : "shartga qaytish"}</span>
          </div>
        </div>
      );
    }
    return <div class="node" key={b.id}>{head}{form}</div>;
  };

  return (
    <div class="canvas" onClick={() => { setMenu(null); }}>
      <div class="chart">
        <div class="term">Main</div>
        {seq(program, { owner: "root", key: "root" })}
        <div class="term">End</div>
      </div>
      {program.length === 0 && !readOnly && (
        <p class="empty-hint"><Icon n="plus" s={14} w={3} /> tugmasini bosib birinchi blokni qo‘shing. Odatda dastur
          <b> Declare</b> blokidan boshlanadi.</p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- tahrirlash oynasi */
function Field({ lab, value, onInput, ph, mono = true, auto }: {
  lab: string; value: string; onInput: (v: string) => void; ph?: string; mono?: boolean; auto?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => { if (auto) ref.current?.focus(); }, []);
  return (
    <label class="fld">
      <span>{lab}</span>
      <input ref={ref} class={mono ? "mono" : ""} value={v} placeholder={ph} spellcheck={false} autocomplete="off"
        autocapitalize="off" onInput={(e) => setV((e.target as HTMLInputElement).value)}
        onBlur={() => v !== value && onInput(v)}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
    </label>
  );
}

function Form({ b, update, remove, move, close }: {
  b: Block; update: (id: string, p: Partial<Block>) => void; remove: (id: string) => void;
  move: (id: string, d: number) => void; close: () => void;
}) {
  const u = (p: Partial<Block>) => update(b.id, p);
  return (
    <div class="bform nb" onClick={(e) => e.stopPropagation()}>
      <div class="frow">
        {b.t === "declare" && (<>
          <label class="fld"><span>Tur</span>
            <select value={b.vtype} onChange={(e) => u({ vtype: (e.target as HTMLSelectElement).value as any })}>
              <option value="Integer">Integer — butun son</option>
              <option value="Real">Real — kasr son</option>
              <option value="String">String — matn</option>
              <option value="Boolean">Boolean — True/False</option>
            </select></label>
          <Field lab="Nomlar (vergul bilan)" value={b.names} ph="a, b, s" onInput={(v) => u({ names: v })} auto />
        </>)}
        {b.t === "input" && <Field lab="Qaysi o‘zgaruvchiga" value={b.var} ph="a" onInput={(v) => u({ var: v })} auto />}
        {b.t === "output" && <Field lab="Nima chiqadi" value={b.expr} ph={'"Natija: " & s'} onInput={(v) => u({ expr: v })} auto />}
        {b.t === "assign" && (<>
          <Field lab="O‘zgaruvchi" value={b.var} ph="s" onInput={(v) => u({ var: v })} auto />
          <span class="eq mono">=</span>
          <Field lab="Ifoda" value={b.expr} ph="a + b" onInput={(v) => u({ expr: v })} />
        </>)}
        {(b.t === "if" || b.t === "while") && <Field lab="Shart" value={b.cond} ph={b.t === "if" ? "n % 2 == 0" : "pin != 1234"} onInput={(v) => u({ cond: v })} auto />}
        {b.t === "for" && (<>
          <Field lab="O‘zgaruvchi" value={b.var} ph="i" onInput={(v) => u({ var: v })} />
          <Field lab="Boshlanish" value={b.from} ph="1" onInput={(v) => u({ from: v })} auto />
          <Field lab="Oxiri" value={b.to} ph="10" onInput={(v) => u({ to: v })} />
          <Field lab="Qadam" value={b.step} ph="1" onInput={(v) => u({ step: v })} />
        </>)}
      </div>
      <div class="fbar">
        <small class="mu">{b.t === "output" ? "Matn qo‘shtirnoqda, ulash & bilan" : b.t === "if" || b.t === "while" ? "== teng, != teng emas, AND, OR" : b.t === "assign" ? "+  -  *  /  %  ( )" : ""}</small>
        <span class="sp" />
        <button class="ib" title="Yuqoriga" onClick={() => move(b.id, -1)}><Icon n="up" s={16} /></button>
        <button class="ib" title="Pastga" onClick={() => move(b.id, 1)}><Icon n="down" s={16} /></button>
        <button class="ib red" title="O‘chirish" onClick={() => remove(b.id)}><Icon n="trash" s={16} /></button>
        <button class="ib" title="Yopish" onClick={close}><Icon n="check" s={16} /></button>
      </div>
    </div>
  );
}
