"""25 ta amaliy (Flowgorithm) topshiriq: shart, namunaviy yechim, tekshiruvlar va baholash.

Baholash (5 ball): tuzilish tekshiruvlari — 2 ball, sinov qiymatlari — 3 ball.
Tuzilish dasturning o'zidan (qaysi blok va amallar ishlatilgani) tekshiriladi, sinovlar esa
dasturni haqiqatan ishga tushirib, natijani solishtiradi.
"""
from __future__ import annotations

import random
import re

from .flow import FlowError, Parser, count_blocks, fmt, run_program, tokenize, walk


# ---------------------------------------------------------------- blok yasovchilar
def D(vtype, names): return {"t": "declare", "vtype": vtype, "names": names}
def I(var): return {"t": "input", "var": var}
def O(expr): return {"t": "output", "expr": expr}
def A(var, expr): return {"t": "assign", "var": var, "expr": expr}
def IF(cond, yes, no=()): return {"t": "if", "cond": cond, "yes": list(yes), "no": list(no)}
def FOR(var, frm, to, body, step="1"): return {"t": "for", "var": var, "from": frm, "to": to, "step": step, "body": list(body)}
def WH(cond, body): return {"t": "while", "cond": cond, "body": list(body)}


def T(inp, has=(), no=(), seq=None, exact=False):
    return {"in": [str(x) for x in inp], "has": list(has), "not": list(no), "seq": seq, "exact": exact}


CATS = {"A": "Chiziqli hisob", "B": "Birliklar va qoldiq", "C": "Shart (If)", "D": "Murakkab shart", "E": "Sikllar"}
CHECK_LABELS = {
    "input": "Input bloki ishlatilgan", "output": "Natija Output bilan chiqariladi", "if": "If (shart) bloki bor",
    "for": "For sikli bor", "while": "While sikli bor", "type:Real": "Real turi tanlangan",
    "type:String": "String turi tanlangan", "op:%": "Qoldiq amali (%) ishlatilgan", "op:and": "AND ishlatilgan",
    "op:*": "Ko‘paytirish (*) ishlatilgan", "op:+": "Qo‘shish (+) ishlatilgan", "op:/": "Bo‘lish (/) ishlatilgan",
    "op:-": "Ayirish (-) ishlatilgan", "if2": "Kamida 2 ta If (ichma-ich shart)", "if3": "Kamida 3 ta If (shartlar zanjiri)",
    "init_before_loop": "Yig‘indi sikldan oldin 0 qilingan", "out_after_loop": "Natija sikldan keyin chiqariladi",
    "out_in_loop": "Output sikl ichida", "input_in_loop": "Sikl ichida qayta Input", "parens": "Qavs ishlatilgan",
    "op:>=": "Katta yoki teng (>=) ishlatilgan", "assign": "Hisoblash (qiymat berish) bloki bor",
}

TASKS = [
    # ---------------- A. Chiziqli
    dict(id="A1", cat="A", level="easy", title="Ikki sonning yig‘indisi",
         text="Ikki butun son kiritilsin. Dastur ularning yig‘indisini chiqarsin.",
         sol=[D("Integer", "a, b, s"), I("a"), I("b"), A("s", "a + b"), O('"Yig‘indi: " & s')],
         tests=[T([7, 5], [12]), T([-3, 10], [7]), T([0, 0], [0])],
         checks=[("input", .5), ("op:+", 1), ("output", .5)],
         tip="Hisoblash Output’dan oldin turadi, aks holda s hali bo‘sh bo‘ladi."),
    dict(id="A2", cat="A", level="easy", title="Kvadratning yuzi va perimetri",
         text="Kvadrat tomoni a kiritilsin. Dastur uning yuzini (a · a) va perimetrini (4 · a) chiqarsin.",
         sol=[D("Integer", "a, s, p"), I("a"), A("s", "a * a"), A("p", "4 * a"), O('"Yuza: " & s'), O('"Perimetr: " & p')],
         tests=[T([5], [25, 20]), T([12], [144, 48])],
         checks=[("input", .5), ("op:*", 1), ("output", .5)],
         tip="Ikkala natija alohida Output bilan chiqsa, o‘qish oson bo‘ladi."),
    dict(id="A3", cat="A", level="medium", title="To‘g‘ri to‘rtburchak",
         text="To‘g‘ri to‘rtburchakning ikki tomoni kiritilsin. Dastur perimetri va yuzini chiqarsin.",
         sol=[D("Integer", "a, b, p, s"), I("a"), I("b"), A("p", "2 * (a + b)"), A("s", "a * b"), O('"Perimetr: " & p'), O('"Yuza: " & s')],
         tests=[T([5, 3], [16, 15]), T([10, 4], [28, 40])],
         checks=[("input", .5), ("parens", 1), ("op:*", .5)],
         tip="Qavssiz 2 * a + b yozilsa, 5 va 3 uchun 13 chiqadi — xato."),
    dict(id="A4", cat="A", level="medium", title="Uch sonning o‘rta arifmetigi",
         text="Uchta son kiritilsin. Dastur ularning o‘rta arifmetigini chiqarsin. Natija kasr bo‘lishi mumkin.",
         sol=[D("Real", "a, b, c, r"), I("a"), I("b"), I("c"), A("r", "(a + b + c) / 3"), O('"O‘rtacha: " & r')],
         tests=[T([4, 5, 6], [5]), T([10, 15, 20], [15]), T([1, 2, 2], [1.666667])],
         checks=[("type:Real", .5), ("parens", 1), ("op:/", .5)],
         tip="a + b + c / 3 deb yozilsa, faqat c uchga bo‘linadi. Qavs shart: (a + b + c) / 3."),
    dict(id="A5", cat="A", level="medium", title="Chegirmali xarid",
         text="Mahsulot narxi va soni kiritilsin. Dastur jami summani va 10% chegirmadan keyingi summani chiqarsin.",
         sol=[D("Real", "narx, son, jami, ch"), I("narx"), I("son"), A("jami", "narx * son"), A("ch", "jami * 0.9"),
              O('"Jami: " & jami'), O('"Chegirma bilan: " & ch')],
         tests=[T([12000, 3], [36000, 32400]), T([5000, 2], [10000, 9000])],
         checks=[("input", .5), ("op:*", 1), ("output", .5)],
         tip="10% chegirma — narxning 90% i qoladi: jami * 0.9 (yoki jami - jami * 10 / 100)."),
    # ---------------- B. Birliklar va qoldiq
    dict(id="B1", cat="B", level="easy", title="Gigabaytdan megabaytga",
         text="GB miqdori kiritilsin. Dastur uni MB ga o‘tkazsin (1 GB = 1024 MB). Kasr son ham kiritilishi mumkin.",
         sol=[D("Real", "gb, mb"), I("gb"), A("mb", "gb * 1024"), O('mb & " MB"')],
         tests=[T(["2.5"], [2560]), T([4], [4096])],
         checks=[("type:Real", 1), ("op:*", .5), ("output", .5)],
         tip="Integer tanlansa 2.5 ni kiritib bo‘lmaydi — shuning uchun Real."),
    dict(id="B2", cat="B", level="easy", title="Baytdan bitga",
         text="Bayt miqdori kiritilsin. Dastur uni bitga o‘tkazsin (1 bayt = 8 bit).",
         sol=[D("Integer", "bayt, bit"), I("bayt"), A("bit", "bayt * 8"), O('bit & " bit"')],
         tests=[T([5], [40]), T([128], [1024])],
         checks=[("input", .5), ("op:*", 1), ("output", .5)],
         tip="Bit — eng kichik birlik, shuning uchun son 8 marta kattalashadi."),
    dict(id="B3", cat="B", level="medium", title="Megabaytdan kilobayt va baytga",
         text="MB miqdori kiritilsin. Dastur uni KB va baytda chiqarsin (1 MB = 1024 KB, 1 KB = 1024 bayt).",
         sol=[D("Integer", "mb, kb, bayt"), I("mb"), A("kb", "mb * 1024"), A("bayt", "kb * 1024"), O('kb & " KB"'), O('bayt & " bayt"')],
         tests=[T([3], [3072, 3145728]), T([1], [1024, 1048576])],
         checks=[("input", .5), ("op:*", 1), ("output", .5)],
         tip="Baytni KB dan hisoblang: bayt = kb * 1024 (yoki mb * 1024 * 1024)."),
    dict(id="B4", cat="B", level="medium_plus", title="Daqiqadan soat va daqiqaga",
         text="Daqiqalar soni kiritilsin. Dastur uni soat va daqiqaga ajratsin. Masalan, 135 daqiqa — 2 soat 15 daqiqa.",
         sol=[D("Integer", "m, soat, daq"), I("m"), A("daq", "m % 60"), A("soat", "(m - daq) / 60"),
              O('soat & " soat " & daq & " daqiqa"')],
         tests=[T([135], [2, 15], seq=[2, 15]), T([60], seq=[1, 0]), T([45], seq=[0, 45])],
         checks=[("op:%", 1), ("op:/", .5), ("output", .5)],
         tip="Qoldiq: m % 60 — ortib qolgan daqiqalar. Soat: (m - qoldiq) / 60."),
    dict(id="B5", cat="B", level="medium_plus", title="Pulni maydalash",
         text="Summa (so‘m) kiritilsin. Dastur undan nechta 5000 so‘mlik chiqishini va qancha qoldiq qolishini chiqarsin.",
         sol=[D("Integer", "s, q, n"), I("s"), A("q", "s % 5000"), A("n", "(s - q) / 5000"),
              O('n & " ta 5000 so‘mlik"'), O('"Qoldiq: " & q & " so‘m"')],
         tests=[T([23000], seq=[4, 3000]), T([10000], seq=[2, 0]), T([4500], seq=[0, 4500])],
         checks=[("op:%", 1), ("op:/", .5), ("output", .5)],
         tip="23000 % 5000 = 3000 (qoldiq), (23000 - 3000) / 5000 = 4."),
    # ---------------- C. Shart
    dict(id="C1", cat="C", level="medium", title="Juft yoki toq",
         text="Butun son kiritilsin. Dastur u juft bo‘lsa «Juft», toq bo‘lsa «Toq» deb chiqarsin.",
         sol=[D("Integer", "n"), I("n"), IF("n % 2 == 0", [O('"Juft"')], [O('"Toq"')])],
         tests=[T([6], ["juft"], ["toq"]), T([7], ["toq"], ["juft"]), T([0], ["juft"], ["toq"])],
         checks=[("op:%", 1), ("if", 1)],
         tip="0 % 2 = 0, demak 0 — juft son."),
    dict(id="C2", cat="C", level="medium", title="Ikki sondan kattasi",
         text="Ikki xil son kiritilsin. Dastur ulardan kattasini chiqarsin.",
         sol=[D("Integer", "a, b"), I("a"), I("b"), IF("a > b", [O('"Katta son: " & a')], [O('"Katta son: " & b')])],
         tests=[T([12, 9], [12], [9]), T([-2, 8], [8], [-2]), T([3, 30], [30])],
         checks=[("input", .5), ("if", 1.5)],
         tip="Shart False bo‘lsa, demak b katta — o‘ng tarmoq."),
    dict(id="C3", cat="C", level="easy", title="Yoshga qarab ruxsat",
         text="Yosh kiritilsin. 14 va undan katta bo‘lsa «Ruxsat berildi», aks holda «Ruxsat yo‘q» deb chiqarsin.",
         sol=[D("Integer", "yosh"), I("yosh"), IF("yosh >= 14", [O('"Ruxsat berildi"')], [O('"Ruxsat yo‘q"')])],
         tests=[T([15], ["berildi"], ["yo‘q"]), T([14], ["berildi"], ["yo‘q"]), T([9], ["yo‘q"], ["berildi"])],
         checks=[("if", 1), ("op:>=", 1)],
         tip="«14 va undan katta» — bu >= belgisi. > yozilsa, 14 yoshga ruxsat berilmaydi."),
    dict(id="C4", cat="C", level="medium", title="5 ga bo‘linadimi?",
         text="Butun son kiritilsin. Dastur u 5 ga qoldiqsiz bo‘linsa «Bo‘linadi», aks holda «Bo‘linmaydi» deb chiqarsin.",
         sol=[D("Integer", "n"), I("n"), IF("n % 5 == 0", [O('"Bo‘linadi"')], [O('"Bo‘linmaydi"')])],
         tests=[T([35], ["bo‘linadi"], ["bo‘linmaydi"]), T([12], ["bo‘linmaydi"]), T([0], ["bo‘linadi"], ["bo‘linmaydi"])],
         checks=[("op:%", 1), ("if", 1)],
         tip="Qoldiq 0 bo‘lsa — bo‘linadi: n % 5 == 0."),
    dict(id="C5", cat="C", level="medium_plus", title="Musbat, manfiy yoki nol",
         text="Son kiritilsin. Dastur u musbat bo‘lsa «Musbat», manfiy bo‘lsa «Manfiy», 0 bo‘lsa «Nol» deb chiqarsin.",
         sol=[D("Integer", "n"), I("n"), IF("n > 0", [O('"Musbat"')], [IF("n < 0", [O('"Manfiy"')], [O('"Nol"')])])],
         tests=[T([7], ["musbat"], ["manfiy", "nol"]), T([-4], ["manfiy"], ["musbat", "nol"]), T([0], ["nol"], ["musbat", "manfiy"])],
         checks=[("if2", 2)],
         tip="Ikkinchi If birinchisining False tarmog‘ida turadi."),
    # ---------------- D. Murakkab shart
    dict(id="D1", cat="D", level="medium_plus", title="Ball bo‘yicha baho",
         text="0–100 oralig‘idagi ball kiritilsin. Dastur bahoni chiqarsin: 86 va undan yuqori — 5, 71–85 — 4, 56–70 — 3, qolgani — 2.",
         sol=[D("Integer", "ball"), I("ball"),
              IF("ball >= 86", [O('"Baho: 5"')], [IF("ball >= 71", [O('"Baho: 4"')], [IF("ball >= 56", [O('"Baho: 3"')], [O('"Baho: 2"')])])])],
         tests=[T([90], seq=[5], exact=False, no=["baho: 4", "baho: 3", "baho: 2"]), T([86], seq=[5], no=["baho: 4"]),
                T([85], seq=[4], no=["baho: 5"]), T([60], seq=[3], no=["baho: 2", "baho: 4"]), T([40], seq=[2], no=["baho: 3"])],
         checks=[("if3", 1.5), ("op:>=", .5)],
         tip="Chegarani tekshiring: 86 → 5, 85 → 4. Shartlar kattasidan boshlanadi."),
    dict(id="D2", cat="D", level="medium", title="Ikki xonali sonmi?",
         text="Butun son kiritilsin. Dastur u ikki xonali (10 dan 99 gacha) bo‘lsa «Ikki xonali», aks holda «Ikki xonali emas» deb chiqarsin.",
         sol=[D("Integer", "n"), I("n"), IF("n >= 10 AND n <= 99", [O('"Ikki xonali"')], [O('"Ikki xonali emas"')])],
         tests=[T([45], ["ikki xonali"], ["emas"]), T([7], ["emas"]), T([100], ["emas"]), T([10], ["ikki xonali"], ["emas"])],
         checks=[("if", 1), ("op:and", 1)],
         tip="Ikkala chegara bir vaqtda bajarilishi kerak — AND."),
    dict(id="D3", cat="D", level="medium", title="Login va parol",
         text="Login va parol kiritilsin. To‘g‘ri login — admin, parol — 2026. Ikkalasi to‘g‘ri bo‘lsa «Xush kelibsiz», aks holda «Login yoki parol xato» deb chiqarsin.",
         sol=[D("String", "login, parol"), I("login"), I("parol"),
              IF('login == "admin" AND parol == "2026"', [O('"Xush kelibsiz"')], [O('"Login yoki parol xato"')])],
         tests=[T(["admin", "2026"], ["xush kelibsiz"], ["xato"]), T(["admin", "1111"], ["xato"], ["xush"]),
                T(["user", "2026"], ["xato"], ["xush"])],
         checks=[("type:String", .5), ("op:and", 1), ("if", .5)],
         tip="Matn qo‘shtirnoqda yoziladi: login == \"admin\". Ikkalasi bir vaqtda — AND."),
    dict(id="D4", cat="D", level="medium_plus", title="Uch sondan eng kattasi",
         text="Uchta son kiritilsin. Dastur ulardan eng kattasini chiqarsin.",
         sol=[D("Integer", "a, b, c, m"), I("a"), I("b"), I("c"), A("m", "a"), IF("b > m", [A("m", "b")]), IF("c > m", [A("m", "c")]),
              O('"Eng katta: " & m')],
         tests=[T([3, 9, 5], [9], ["eng katta: 3", "eng katta: 5"]), T([8, 2, 1], [8], ["eng katta: 2"]), T([4, 6, 10], [10], ["eng katta: 6"])],
         checks=[("if2", 1.5), ("input", .5)],
         tip="Birinchi sonni «eng katta» deb olib, qolganlarini u bilan solishtirish oson."),
    dict(id="D5", cat="D", level="medium_plus", title="Bankomatdan pul yechish",
         text="Hisobda 500 000 so‘m bor. Yechiladigan summa kiritilsin. Pul yetarli bo‘lsa, balansdan ayirib «Pulni oling» va yangi balansni chiqarsin, yetmasa «Mablag‘ yetarli emas» desin.",
         sol=[D("Integer", "balans, summa"), A("balans", "500000"), I("summa"),
              IF("summa <= balans", [A("balans", "balans - summa"), O('"Pulni oling. Balans: " & balans')], [O('"Mablag‘ yetarli emas"')])],
         tests=[T([150000], ["pulni oling", 350000], ["yetarli emas"]), T([600000], ["yetarli emas"], ["pulni oling"]),
                T([500000], ["pulni oling", 0], ["yetarli emas"])],
         checks=[("if", 1), ("op:-", 1)],
         tip="Chegara: 500 000 yechish mumkin, shuning uchun <= belgisi."),
    # ---------------- E. Sikllar
    dict(id="E1", cat="E", level="easy", title="1 dan 10 gacha",
         text="For sikli yordamida 1 dan 10 gacha sonlarni ketma-ket chiqaradigan dastur tuzing.",
         sol=[D("Integer", "i"), FOR("i", "1", "10", [O("i")])],
         tests=[T([], seq=list(range(1, 11)), exact=True)],
         checks=[("for", 1), ("out_in_loop", 1)],
         tip="Har aylanishda i bittaga oshadi, 10 dan keyin sikl tugaydi."),
    dict(id="E2", cat="E", level="medium", title="1 dan n gacha yig‘indi",
         text="n soni kiritilsin. Dastur 1 + 2 + … + n yig‘indisini For sikli bilan hisoblab chiqarsin.",
         sol=[D("Integer", "n, i, s"), I("n"), A("s", "0"), FOR("i", "1", "n", [A("s", "s + i")]), O('"Yig‘indi: " & s')],
         tests=[T([5], [15]), T([10], [55]), T([1], [1])],
         checks=[("for", .5), ("init_before_loop", .5), ("out_after_loop", 1)],
         tip="Output sikl ichiga qo‘yilsa, har qadamda oraliq yig‘indi chiqib ketadi."),
    dict(id="E3", cat="E", level="medium", title="Karra jadvali",
         text="Son kiritilsin. Dastur uning karra jadvalini chiqarsin: 7 x 1 = 7, 7 x 2 = 14, … , 7 x 10 = 70.",
         sol=[D("Integer", "n, i"), I("n"), FOR("i", "1", "10", [O('n & " x " & i & " = " & n * i')])],
         tests=[T([7], seq=[7, 14, 21, 28, 35, 42, 49, 56, 63, 70]), T([3], seq=[3, 6, 9, 12, 15, 18, 21, 24, 27, 30])],
         checks=[("for", 1), ("op:*", .5), ("out_in_loop", .5)],
         tip="Ko‘paytma n * i ni Output ichida hisoblash mumkin."),
    dict(id="E4", cat="E", level="medium", title="Juft sonlar",
         text="Dastur 2 dan 20 gacha bo‘lgan juft sonlarni ketma-ket chiqarsin.",
         sol=[D("Integer", "i"), FOR("i", "2", "20", [O("i")], step="2")],
         tests=[T([], seq=list(range(2, 21, 2)), exact=True)],
         checks=[("for", 1), ("out_in_loop", 1)],
         tip="For siklida qadamni 2 qilish yoki sikl ichida i % 2 == 0 ni tekshirish mumkin."),
    dict(id="E5", cat="E", level="medium_plus", title="PIN-kod tekshiruvi",
         text="To‘g‘ri PIN-kod — 1234. Dastur PIN to‘g‘ri kiritilguncha qayta so‘rasin, har xato javobga «Noto‘g‘ri» desin. Oxirida «Xush kelibsiz» va nechanchi urinishda kirilganini chiqarsin.",
         sol=[D("Integer", "pin, u"), I("pin"), A("u", "1"),
              WH("pin != 1234", [O('"Noto‘g‘ri, qayta kiriting"'), I("pin"), A("u", "u + 1")]), O('"Xush kelibsiz! Urinishlar: " & u')],
         tests=[T([1111, 5555, 1234], ["xush kelibsiz", 3]), T([1234], ["xush kelibsiz", 1], ["noto‘g‘ri"]),
                T([1, 1234], ["noto‘g‘ri", "xush kelibsiz", 2])],
         checks=[("while", 1), ("input_in_loop", 1)],
         tip="Sikldan oldin bitta Input bo‘lishi shart — aks holda pin tekshirilmasdan sikl boshlanadi."),
]
BY_ID = {t["id"]: t for t in TASKS}
assert len(TASKS) == 25 and len(BY_ID) == 25
for _t in TASKS:
    assert abs(sum(p for _, p in _t["checks"]) - 2) < 1e-9, _t["id"]
    assert all(c in CHECK_LABELS for c, _ in _t["checks"]), _t["id"]


# ---------------------------------------------------------------- tahlil
def _ops(program) -> set:
    ops = set()
    for b in walk(program):
        for k in ("expr", "cond", "from", "to", "step"):
            src = b.get(k)
            if not src:
                continue
            try:
                toks = tokenize(str(src))
            except FlowError:
                continue
            for kind, v in toks:
                if kind == "op":
                    ops.add("op:" + v)
    return ops


def _has_static(program, code) -> bool:
    blocks = list(walk(program))
    types = {b.get("t") for b in blocks}
    if code in ("input", "output", "if", "for", "while"):
        return code in types
    if code == "assign":
        return "assign" in types
    if code.startswith("type:"):
        want = code[5:].lower()
        return any(b.get("t") == "declare" and str(b.get("vtype", "")).lower() == want for b in blocks)
    if code.startswith("op:"):
        return code in _ops(program)
    if code == "parens":
        return "op:(" in _ops(program)
    if code in ("if2", "if3"):
        return sum(b.get("t") == "if" for b in blocks) >= int(code[2])
    top = program or []
    loops = [i for i, b in enumerate(top) if b.get("t") in ("for", "while")]
    if code == "init_before_loop":
        return bool(loops) and any(b.get("t") == "assign" for b in top[:loops[0]])
    if code == "out_after_loop":
        return bool(loops) and any(b.get("t") == "output" for b in top[loops[-1] + 1:]) and \
            not any(x.get("t") == "output" for L in loops for x in walk(top[L].get("body")))
    in_loop = [x for b in blocks if b.get("t") in ("for", "while") for x in walk(b.get("body"))]
    if code == "out_in_loop":
        return any(x.get("t") == "output" for x in in_loop)
    if code == "input_in_loop":
        return any(x.get("t") == "input" for x in in_loop)
    return False


def norm(s: str) -> str:
    s = s.lower()
    for ch in "‘’ʻʼ`´'":
        s = s.replace(ch, "'")
    return re.sub(r"\s+", " ", s).strip()


NUM = re.compile(r"-?\d+(?:[.,]\d+)?")


def nums(text: str) -> list[float]:
    return [float(x.replace(",", ".")) for x in NUM.findall(text)]


def _close(a, b):
    return abs(a - b) <= max(0.01, abs(b) * 1e-6)


def check_test(test, output: list[str]) -> tuple[bool, str]:
    text = norm("\n".join(output))
    found = nums(text)
    for h in test["has"]:
        if isinstance(h, (int, float)):
            if not any(_close(x, h) for x in found):
                return False, f"Natijada {fmt(h)} bo‘lishi kerak edi"
        elif norm(h) not in text:
            return False, f"Natijada «{h}» so‘zi bo‘lishi kerak edi"
    for w in test["not"]:
        if isinstance(w, (int, float)):
            if any(_close(x, w) for x in found):
                return False, f"Bu holatda {fmt(w)} chiqmasligi kerak edi"
        elif norm(w) in text:
            return False, f"Bu holatda «{w}» chiqmasligi kerak edi"
    if test["seq"]:
        seq = test["seq"]
        if test["exact"]:
            if len(found) != len(seq) or not all(_close(a, b) for a, b in zip(found, seq)):
                return False, "Chiqqan sonlar: " + (", ".join(fmt(x) for x in found[:15]) or "hech narsa") + \
                       " — kerak edi: " + ", ".join(fmt(x) for x in seq)
        else:
            k = 0
            for x in found:
                if k < len(seq) and _close(x, seq[k]):
                    k += 1
            if k < len(seq):
                return False, "Kutilgan sonlar tartibi: " + ", ".join(fmt(x) for x in seq)
    return True, ""


def expected_output(task, test) -> list[str]:
    r = run_program(task["sol"], test["in"])
    assert r["status"] == "done", (task["id"], r)
    return r["output"]


def grade(task_id: str, program: list) -> dict:
    """Dasturni baholaydi: {score, max, checks: [...], tests: [...]}"""
    task = BY_ID[task_id]
    program = program or []
    checks = [{"code": c, "label": CHECK_LABELS[c], "points": p, "ok": _has_static(program, c)} for c, p in task["checks"]]
    tests = []
    per = 3 / len(task["tests"])
    for t in task["tests"]:
        r = run_program(program, t["in"]) if program else {"status": "error", "output": [], "error": "Dastur bo‘sh"}
        if r["status"] == "done":
            ok, why = check_test(t, r["output"])
        elif r["status"] == "need_input":
            ok, why = False, "Dastur kutilganidan ko‘p qiymat so‘radi (ortiqcha Input)"
        else:
            ok, why = False, r.get("error", "Xato")
        tests.append({"in": t["in"], "expected": expected_output(task, t), "got": r["output"][:30], "ok": ok, "why": why})
    score = sum(c["points"] for c in checks if c["ok"]) + per * sum(t["ok"] for t in tests)
    if not any(t["ok"] for t in tests):  # hech bir sinov o'tmasa, tuzilish uchun ko'pi bilan 1 ball
        score = min(score, 1)
    if count_blocks(program) == 0:
        score = 0
    return {"score": round(score * 2) / 2, "max": 5, "checks": checks, "tests": tests}


def public(task) -> dict:
    """O'quvchiga ko'rsatiladigan qism (yechimsiz)."""
    shows = []
    for t in task["tests"]:
        shows.append({"in": t["in"], "out": expected_output(task, t)})
    return {"id": task["id"], "cat": task["cat"], "cat_name": CATS[task["cat"]], "level": task["level"],
            "title": task["title"], "text": task["text"], "examples": shows[:2],
            "checks": [CHECK_LABELS[c] for c, _ in task["checks"]]}


def pick_exam(rnd: random.Random) -> list[str]:
    """Imtihon: har turdan (A–E) bittadan, jami 5 ta topshiriq."""
    return [rnd.choice([t["id"] for t in TASKS if t["cat"] == c]) for c in CATS]
