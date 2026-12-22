"""Flowgorithm uslubidagi blok-dasturlarni bajaruvchi (interpretator).

Dastur — bloklar ro'yxati (JSON):
  {"t": "declare", "vtype": "Integer|Real|String|Boolean", "names": "a, b"}
  {"t": "input", "var": "a"}
  {"t": "output", "expr": "\"Natija: \" & s"}
  {"t": "assign", "var": "s", "expr": "a + b"}
  {"t": "if", "cond": "a > b", "yes": [...], "no": [...]}
  {"t": "for", "var": "i", "from": "1", "to": "10", "step": "1", "body": [...]}
  {"t": "while", "cond": "pin != 1234", "body": [...]}
Har blokda ixtiyoriy "id" bo'ladi — xato qaysi blokda ekanini ko'rsatish uchun.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field

MAX_STEPS = 20000
MAX_OUTPUT = 500
TYPES = {"integer": "Integer", "real": "Real", "string": "String", "boolean": "Boolean"}


class FlowError(Exception):
    def __init__(self, msg: str, block: str | None = None):
        super().__init__(msg)
        self.msg, self.block = msg, block


class NeedInput(Exception):
    def __init__(self, var: str, vtype: str):
        self.var, self.vtype = var, vtype


# ------------------------------------------------------------------ ifodalar
TOKEN = re.compile(r"""
    (?P<ws>\s+)|
    (?P<num>\d+(?:\.\d+)?)|
    (?P<str>"[^"]*"|'[^']*'|«[^»]*»|“[^”]*”)|
    (?P<op><=|>=|!=|<>|==|&&|\|\||[-+*/%^&()<>=!])|
    (?P<name>[A-Za-z_][A-Za-z0-9_]*)
""", re.X)
WORD_OPS = {"and": "and", "or": "or", "not": "not", "mod": "%", "true": True, "false": False}


def tokenize(src: str):
    src = src.replace("×", "*").replace("÷", "/").replace("−", "-")
    pos, out = 0, []
    while pos < len(src):
        m = TOKEN.match(src, pos)
        if not m:
            raise FlowError(f"Tushunarsiz belgi: «{src[pos]}»")
        pos = m.end()
        kind = m.lastgroup
        v = m.group(kind)
        if kind == "ws":
            continue
        if kind == "num":
            out.append(("num", float(v) if "." in v else int(v)))
        elif kind == "str":
            out.append(("str", v[1:-1]))
        elif kind == "name":
            low = v.lower()
            if low in WORD_OPS:
                w = WORD_OPS[low]
                out.append(("bool", w) if isinstance(w, bool) else ("op", w))
            else:
                out.append(("name", low))
        else:
            out.append(("op", {"&&": "and", "||": "or", "!": "not", "<>": "!=", "=": "=="}.get(v, v)))
    return out


# operator ustuvorligi (kattasi oldin bajariladi)
BIN = {"or": 1, "and": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "&": 5,
       "+": 6, "-": 6, "*": 7, "/": 7, "%": 7, "^": 9}


class Parser:
    def __init__(self, src: str):
        self.src = src
        self.t = tokenize(src)
        self.i = 0
        if not self.t:
            raise FlowError("Ifoda bo‘sh")

    def peek(self):
        return self.t[self.i] if self.i < len(self.t) else (None, None)

    def take(self):
        tok = self.peek()
        self.i += 1
        return tok

    def parse(self):
        node = self.expr(0)
        if self.i < len(self.t):
            raise FlowError(f"Ifodada ortiqcha qism: «{self.src}»")
        return node

    def expr(self, minp):
        left = self.unary()
        while True:
            k, v = self.peek()
            if k != "op" or v not in BIN or BIN[v] < minp:
                return left
            self.take()
            p = BIN[v]
            right = self.expr(p if v == "^" else p + 1)
            left = ("bin", v, left, right)

    def unary(self):
        k, v = self.peek()
        if k == "op" and v == "not":
            self.take()
            return ("not", self.expr(3))
        if k == "op" and v == "-":
            self.take()
            return ("neg", self.unary())
        if k == "op" and v == "+":
            self.take()
            return self.unary()
        return self.atom()

    def atom(self):
        k, v = self.take()
        if k in ("num", "str", "bool"):
            return ("lit", v)
        if k == "name":
            return ("var", v)
        if k == "op" and v == "(":
            node = self.expr(0)
            if self.take() != ("op", ")"):
                raise FlowError(f"Qavs yopilmagan: «{self.src}»")
            return node
        raise FlowError(f"Ifoda noto‘g‘ri: «{self.src}»")


def fmt(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float):
        if math.isfinite(v) and v == int(v) and abs(v) < 1e15:
            return str(int(v))
        return f"{v:.6g}" if abs(v) >= 1e15 or abs(v) < 1e-4 else str(round(v, 6))
    return str(v)


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


# ------------------------------------------------------------------ bajarish
@dataclass
class Var:
    vtype: str
    value: object = None


@dataclass
class Machine:
    inputs: list[str]
    vars: dict[str, Var] = field(default_factory=dict)
    out: list[str] = field(default_factory=list)
    steps: int = 0
    used: set = field(default_factory=set)  # qaysi blok va amallar ishlatildi
    block: str | None = None
    ipos: int = 0

    def tick(self):
        self.steps += 1
        if self.steps > MAX_STEPS:
            raise FlowError("Dastur juda uzoq ishladi — cheksiz sikl bo‘lishi mumkin (shart hech qachon False bo‘lmayapti).")

    def get(self, name):
        if name not in self.vars:
            raise FlowError(f"«{name}» o‘zgaruvchisi e’lon qilinmagan (Declare bloki kerak).")
        v = self.vars[name]
        if v.value is None:
            raise FlowError(f"«{name}» o‘zgaruvchisiga hali qiymat berilmagan.")
        return v.value

    def ev(self, node):
        kind = node[0]
        if kind == "lit":
            return node[1]
        if kind == "var":
            return self.get(node[1])
        if kind == "neg":
            v = self.ev(node[1])
            if not is_num(v):
                raise FlowError("Minus faqat songa qo‘yiladi.")
            return -v
        if kind == "not":
            v = self.ev(node[1])
            if not isinstance(v, bool):
                raise FlowError("NOT faqat True/False qiymatga qo‘llanadi.")
            return not v
        _, op, a, b = node
        self.used.add("op:" + op)
        if op in ("and", "or"):
            x = self.ev(a)
            if not isinstance(x, bool):
                raise FlowError(f"{op.upper()} ikki tomonida shart (True/False) bo‘lishi kerak.")
            if op == "and" and not x:
                return False
            if op == "or" and x:
                return True
            y = self.ev(b)
            if not isinstance(y, bool):
                raise FlowError(f"{op.upper()} ikki tomonida shart (True/False) bo‘lishi kerak.")
            return y
        x, y = self.ev(a), self.ev(b)
        if op == "&":
            return fmt(x) + fmt(y)
        if op in ("==", "!="):
            if is_num(x) and is_num(y):
                r = x == y
            elif type(x) is type(y):
                r = (x.lower() == y.lower()) if isinstance(x, str) else x == y
            else:
                raise FlowError("Son bilan matnni taqqoslab bo‘lmaydi.")
            return r if op == "==" else not r
        if op in ("<", ">", "<=", ">="):
            if not (is_num(x) and is_num(y)) and not (isinstance(x, str) and isinstance(y, str)):
                raise FlowError("Taqqoslash uchun ikkala tomon son bo‘lishi kerak.")
            return {"<": x < y, ">": x > y, "<=": x <= y, ">=": x >= y}[op]
        if op == "+" and (isinstance(x, str) or isinstance(y, str)):
            return fmt(x) + fmt(y)
        if not (is_num(x) and is_num(y)):
            raise FlowError(f"«{op}» amali faqat sonlar bilan ishlaydi (matnni ulash uchun & ishlating).")
        if op == "+":
            return x + y
        if op == "-":
            return x - y
        if op == "*":
            return x * y
        if op == "/":
            if y == 0:
                raise FlowError("Nolga bo‘lish mumkin emas.")
            r = x / y
            return int(r) if isinstance(x, int) and isinstance(y, int) and x % y == 0 else r
        if op == "%":
            if y == 0:
                raise FlowError("Nolga bo‘lish mumkin emas (% amalida).")
            return math.fmod(x, y) if isinstance(x, float) or isinstance(y, float) else int(math.fmod(x, y))
        if op == "^":
            try:
                r = x ** y
            except (OverflowError, ZeroDivisionError):
                raise FlowError("Daraja hisoblanmadi.")
            if isinstance(r, complex):
                raise FlowError("Daraja hisoblanmadi.")
            return r
        raise FlowError(f"Noma’lum amal: {op}")

    def calc(self, src, what="Ifoda"):
        if not str(src or "").strip():
            raise FlowError(f"{what} yozilmagan.")
        return self.ev(Parser(str(src)).parse())

    def store(self, name, value):
        name = (name or "").strip().lower()
        if not name:
            raise FlowError("O‘zgaruvchi nomi yozilmagan.")
        if name not in self.vars:
            raise FlowError(f"«{name}» o‘zgaruvchisi e’lon qilinmagan (Declare bloki kerak).")
        var = self.vars[name]
        t = var.vtype
        if t == "Integer":
            if not is_num(value):
                raise FlowError(f"«{name}» butun son (Integer), unga matn yoki True/False berib bo‘lmaydi.")
            if isinstance(value, float):
                if value != int(value):
                    raise FlowError(f"«{name}» Integer — unga kasr son ({fmt(value)}) berib bo‘lmaydi. Real turini tanlang.")
                value = int(value)
        elif t == "Real":
            if not is_num(value):
                raise FlowError(f"«{name}» Real — unga faqat son beriladi.")
            value = float(value)
        elif t == "String":
            value = fmt(value) if not isinstance(value, str) else value
        elif t == "Boolean" and not isinstance(value, bool):
            raise FlowError(f"«{name}» Boolean — unga faqat True yoki False beriladi.")
        var.value = value

    def read(self, name):
        name = (name or "").strip().lower()
        if name not in self.vars:
            raise FlowError(f"«{name or '?'}» o‘zgaruvchisi e’lon qilinmagan (Declare bloki kerak).")
        t = self.vars[name].vtype
        if self.ipos >= len(self.inputs):
            raise NeedInput(name, t)
        raw = str(self.inputs[self.ipos]).strip()
        self.ipos += 1
        if t == "Integer":
            try:
                v = int(raw)
            except ValueError:
                raise FlowError(f"«{name}» uchun butun son kiritilishi kerak edi, «{raw}» kiritildi.")
        elif t == "Real":
            try:
                v = float(raw.replace(",", "."))
            except ValueError:
                raise FlowError(f"«{name}» uchun son kiritilishi kerak edi, «{raw}» kiritildi.")
        elif t == "Boolean":
            if raw.lower() not in ("true", "false"):
                raise FlowError(f"«{name}» uchun true yoki false kiritilishi kerak edi.")
            v = raw.lower() == "true"
        else:
            v = raw
        self.vars[name].value = v

    def run(self, blocks):
        for b in blocks or []:
            self.exec(b)

    def cond(self, src):
        v = self.calc(src, "Shart")
        if not isinstance(v, bool):
            raise FlowError(f"Shart True yoki False bo‘lishi kerak: «{src}»")
        return v

    def exec(self, b):
        self.tick()
        prev, self.block = self.block, b.get("id")
        t = b.get("t")
        self.used.add(t)
        if t == "declare":
            vt = TYPES.get(str(b.get("vtype", "")).lower())
            if not vt:
                raise FlowError("Declare blokida tur tanlanmagan.")
            names = [n.strip().lower() for n in str(b.get("names", "")).split(",") if n.strip()]
            if not names:
                raise FlowError("Declare blokida o‘zgaruvchi nomi yozilmagan.")
            for n in names:
                if not re.fullmatch(r"[a-z_][a-z0-9_]*", n):
                    raise FlowError(f"O‘zgaruvchi nomi noto‘g‘ri: «{n}» (harf bilan boshlanadi, bo‘sh joysiz).")
                if n in WORD_OPS:
                    raise FlowError(f"«{n}» nomini o‘zgaruvchiga berib bo‘lmaydi.")
                self.vars[n] = Var(vt)
            self.used.add("type:" + vt)
        elif t == "input":
            self.read(b.get("var"))
        elif t == "output":
            if len(self.out) >= MAX_OUTPUT:
                raise FlowError("Juda ko‘p natija chiqdi — cheksiz sikl bo‘lishi mumkin.")
            self.out.append(fmt(self.calc(b.get("expr"), "Output ifodasi")))
        elif t == "assign":
            self.store(b.get("var"), self.calc(b.get("expr"), "Qiymat"))
        elif t == "if":
            self.run(b.get("yes") if self.cond(b.get("cond")) else b.get("no"))
        elif t == "while":
            while self.cond(b.get("cond")):
                self.tick()
                self.run(b.get("body"))
                self.block = b.get("id")
        elif t == "for":
            name = (b.get("var") or "").strip().lower()
            start = self.calc(b.get("from"), "Boshlanish qiymati")
            end = self.calc(b.get("to"), "Oxirgi qiymat")
            step = self.calc(b.get("step") or "1", "Qadam")
            if not all(is_num(x) for x in (start, end, step)):
                raise FlowError("For sikli qiymatlari son bo‘lishi kerak.")
            if step == 0:
                raise FlowError("For siklida qadam 0 bo‘lishi mumkin emas.")
            self.store(name, start)
            while (self.get(name) <= end) if step > 0 else (self.get(name) >= end):
                self.tick()
                self.run(b.get("body"))
                self.block = b.get("id")
                self.store(name, self.get(name) + step)
        else:
            raise FlowError(f"Noma’lum blok: {t}")
        self.block = prev


def run_program(program: list, inputs: list[str] | None = None) -> dict:
    """Natija: status = done | need_input | error."""
    m = Machine(inputs=list(inputs or []))
    try:
        m.run(program)
        return {"status": "done", "output": m.out, "used": sorted(m.used)}
    except NeedInput as e:
        return {"status": "need_input", "output": m.out, "var": e.var, "vtype": e.vtype, "used": sorted(m.used)}
    except FlowError as e:
        return {"status": "error", "output": m.out, "error": e.msg, "block": e.block or m.block, "used": sorted(m.used)}
    except RecursionError:
        return {"status": "error", "output": m.out, "error": "Dastur juda murakkab.", "block": m.block, "used": sorted(m.used)}


def walk(program):
    for b in program or []:
        yield b
        for k in ("yes", "no", "body"):
            yield from walk(b.get(k))


def count_blocks(program) -> int:
    return sum(1 for _ in walk(program))
