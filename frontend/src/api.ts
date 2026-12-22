export type VType = "Integer" | "Real" | "String" | "Boolean";
export type Block =
  | { id: string; t: "declare"; vtype: VType; names: string }
  | { id: string; t: "input"; var: string }
  | { id: string; t: "output"; expr: string }
  | { id: string; t: "assign"; var: string; expr: string }
  | { id: string; t: "if"; cond: string; yes: Block[]; no: Block[] }
  | { id: string; t: "for"; var: string; from: string; to: string; step: string; body: Block[] }
  | { id: string; t: "while"; cond: string; body: Block[] };
export type BlockType = Block["t"];

export interface Feedback { right: number; ok: boolean; explanation: string }
export interface Task {
  id: string; cat: string; cat_name: string; level: string; title: string; text: string;
  examples: { in: string[]; out: string[] }[]; checks: string[];
}
export interface Attempt {
  id: string; token?: string; mode: "practice" | "exam"; group: string; full_name: string;
  deadline: string | null; server_now: string; finished: boolean;
  questions: { q: string; o: string[]; level: string; topic: string }[];
  answers: (number | null)[]; feedback: (Feedback | null)[];
  tasks: Task[]; programs: Block[][]; actions: { runs?: number; checks?: number; violations?: number; auto_finish?: string };
}
export interface RunResult {
  status: "done" | "need_input" | "error"; output: string[]; var?: string; vtype?: string;
  error?: string; block?: string | null;
}
export interface Grade {
  score: number; max: number;
  checks: { code: string; label: string; points: number; ok: boolean }[];
  tests: { in: string[]; expected: string[]; got: string[]; ok: boolean; why: string }[];
}
export interface Result {
  mode: string; full_name: string; group: string; total: number; max: number; grade: number; passed: boolean; pass_mark?: number;
  theory: { score: number; max: number; correct: number; count: number };
  practical: { score: number; max: number; items: (Grade & { id: string; title: string; level: string; tip: string })[] };
  levels: Record<string, [number, number]>;
  band: { title: string; color: string; text: string };
  tips: { icon: string; title: string; text?: string; items?: string[] }[];
  review: { q: string; o: string[]; a: number; chosen: number | null; e: string; level: string; topic: string }[];
  duration_s: number; actions: { runs?: number; checks?: number; violations?: number; auto_finish?: string };
}
export interface Config { groups: string[]; exam_minutes: number; questions: number; tasks: number; pass_mark?: number }

export class ApiError extends Error {
  constructor(msg: string, public status: number) { super(msg); }
}

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api" + path, body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Internet aloqasi yo‘q. Qayta urinib ko‘ring.", 0);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(typeof j.detail === "string" ? j.detail : `Xatolik (${r.status})`, r.status);
  return j as T;
}

const KEY = "axv-mock-active";
export const saved = {
  get(): { id: string; token: string; mode: string } | null {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
  },
  set(v: { id: string; token: string; mode: string }) { localStorage.setItem(KEY, JSON.stringify(v)); },
  clear() { localStorage.removeItem(KEY); },
};

export const LEVEL: Record<string, string> = { easy: "Oson", medium: "O‘rta", medium_plus: "O‘rta+" };
export const uid = () => Math.random().toString(36).slice(2, 9);
