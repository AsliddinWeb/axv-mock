"""Natijaga qarab tavsiyalar."""
from __future__ import annotations

from collections import Counter

PASS = 50  # o‘tish bali

BANDS = [  # (dan, sarlavha, rang, matn)
    (86, "A’lo tayyorgarlik", "mint",
     "Imtihonga tayyorsiz. Endi tezlikni oshiring: Imtihon rejimini vaqtga qarab yana 1–2 marta ishlang va "
     "faqat O‘rta+ savollardagi xatolaringizni qayta ko‘rib chiqing."),
    (71, "Yaxshi, lekin bo‘shliqlar bor", "blue",
     "O‘tish balidan (50) ishonchli o‘tdingiz, 5 bahoga oz qoldi. Pastdagi zaif mavzularni takrorlang va Mashq "
     "rejimida har kuni 1 marta ishlang — xatoni joyida ko‘rish eng tez o‘rgatadi."),
    (56, "O‘tdingiz, zaxira kam", "yellow",
     "O‘tish balidan (50) o‘tdingiz, lekin zaxira katta emas. Avval Oson va O‘rta savollardagi xatolarni yoping, "
     "keyin amaliy topshiriqlarni Flowgorithm’da qayta yig‘ing."),
    (PASS, "Chegarada", "yellow",
     "O‘tish balidan (50) zo‘rg‘a o‘tdingiz: bir-ikki xato bilan pastga tushish mumkin. Pastdagi zaif mavzularni "
     "takrorlang va Mashq rejimida yana ishlang."),
    (35, "Ko‘proq tayyorlanish kerak", "pink",
     "Hozircha o‘tish balidan (50) past. Har kuni bitta haftaning mavzusini takrorlang (dars slaydlari va testlari "
     "axvhub.uz da), so‘ng Mashq rejimida ishlab, izohlarni o‘qing."),
    (0, "Boshidan takrorlash kerak", "pink",
     "Asosiy tushunchalarni qayta o‘rganish kerak. Oson savollardan boshlang: kompyuter qurilmalari, birliklar, "
     "algoritm va blok-sxema belgilari. Har bir xato javobning izohini o‘qing — u nima uchun xato ekanini aytadi."),
]
LEVEL_NAMES = {"easy": "Oson", "medium": "O‘rta", "medium_plus": "O‘rta+"}


def band(pct: float):
    for lo, title, color, text in BANDS:
        if pct >= lo:
            return {"title": title, "color": color, "text": text}
    return None


def grade5(pct: float) -> int:
    return 5 if pct >= 86 else 4 if pct >= 71 else 3 if pct >= 56 else 2


def build(theory: list[dict], practical: list[dict], actions: dict) -> list[dict]:
    """theory: [{level, topic, lesson, ok}], practical: [{title, score, max, checks, tests, runs}]"""
    tips = []
    th_ok = sum(x["ok"] for x in theory)
    th_pct = 100 * th_ok / max(1, len(theory))
    pr_pct = 100 * sum(p["score"] for p in practical) / max(1, sum(p["max"] for p in practical))
    if practical and th_pct - pr_pct >= 20:
        tips.append({"icon": "flow", "title": "Amaliy qism ortda qolyapti",
                     "text": f"Nazariyada {th_pct:.0f}%, amaliyda {pr_pct:.0f}%. Bilim bor, lekin uni dasturga aylantirish "
                             "qiyin bo‘lyapti. Har kuni 2 ta amaliy topshiriqni Mashq rejimida «Tekshirish» bilan ishlang."})
    elif practical and pr_pct - th_pct >= 20:
        tips.append({"icon": "book", "title": "Nazariyani mustahkamlang",
                     "text": f"Amaliyda {pr_pct:.0f}%, nazariyada {th_pct:.0f}%. Dastur tuzish yaxshi, lekin atamalar "
                             "va tushunchalarda xato bor. Pastdagi mavzularni qayta o‘qing."})
    by_lv = {}
    for x in theory:
        a = by_lv.setdefault(x["level"], [0, 0])
        a[0] += x["ok"]
        a[1] += 1
    easy = by_lv.get("easy")
    if easy and easy[0] < easy[1]:
        tips.append({"icon": "alert", "title": "Oson savollarda xato bor",
                     "text": f"Oson savollardan {easy[1] - easy[0]} tasi xato. Bular — eng arzon ballar: savolni oxirigacha "
                             "o‘qing va shoshmang."})
    mp = by_lv.get("medium_plus")
    if mp and mp[1] and mp[0] / mp[1] < .5:
        tips.append({"icon": "target", "title": "O‘rta+ savollar",
                     "text": "Murakkab savollarning yarmidan kami to‘g‘ri. Ular ko‘pincha AND/OR, qoldiq (%) va sikl "
                             "hisobiga oid — qog‘ozda qadamma-qadam hisoblab ko‘ring."})
    wrong = Counter((x["topic"], x["lesson"]) for x in theory if not x["ok"])
    if wrong:
        tips.append({"icon": "list", "title": "Takrorlash uchun mavzular",
                     "items": [f"{L}-dars: {t} ({n} ta xato)" for (t, L), n in wrong.most_common(4)]})
    miss = Counter()
    for p in practical:
        for c in p.get("checks", []):
            if not c["ok"]:
                miss[c["label"]] += 1
    if miss:
        tips.append({"icon": "flow", "title": "Amaliy topshiriqlarda yetishmagan",
                     "items": [m for m, _ in miss.most_common(4)]})
    v = actions.get("violations", 0)
    if v:
        tips.insert(0, {"icon": "alert", "title": "Oynadan chiqish qayd etildi",
                        "text": f"Imtihon vaqtida {v} marta boshqa oyna yoki dasturga o‘tildi. Haqiqiy imtihonda 3 soniyadan uzoq "
                                "chiqish buzilish sanaladi, 3 ta buzilishda imtihon avtomatik topshiriladi va qolgan savollar "
                                "javobsiz qoladi. Imtihon paytida faqat test oynasida ishlang."})
    runs = actions.get("runs", 0)
    if practical and runs == 0 and pr_pct < 100:
        tips.append({"icon": "play", "title": "Dasturni ishga tushirib ko‘ring",
                     "text": "Amaliy topshiriqlarda dastur birorta ham marta ishga tushirilmadi. «Ishga tushirish» "
                             "tugmasi xatoni darhol ko‘rsatadi — topshirishdan oldin har doim sinab ko‘ring."})
    return tips
