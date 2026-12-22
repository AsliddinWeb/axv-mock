"""Natijalarni Excel (.xlsx) faylga chiqarish: umumiy varaq + har bir guruh uchun alohida varaq."""
from __future__ import annotations

import io
import re
from datetime import timedelta, timezone

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from .advice import PASS, grade5

TZ = timezone(timedelta(hours=5))
HEAD = ["№", "Ism familiya", "Guruh", "Rejim", "Sana", "Nazariy (75)", "Amaliy (25)", "Jami (100)", "Baho",
        "Natija", "Sarflangan vaqt (daq.)", "Ishga tushirgan", "Oynadan chiqish", "Izoh"]
WIDTH = [5, 28, 20, 10, 17, 13, 12, 12, 7, 10, 13, 13, 12, 30]
INK = "1C1B2E"
THIN = Side(style="thin", color="C9C2B2")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
GREEN, PINK, YELLOW = PatternFill("solid", fgColor="C9F5DC"), PatternFill("solid", fgColor="FFD0E0"), PatternFill("solid", fgColor="FFE58A")


def _sheet_name(name: str, used: set) -> str:
    base = re.sub(r"[\[\]:*?/\\]", "-", name)[:31] or "Guruh"
    n, k = base, 2
    while n in used:
        n = f"{base[:28]} {k}"
        k += 1
    used.add(n)
    return n


def _fill(ws, rows, title: str):
    ws.append([title])
    ws["A1"].font = Font(bold=True, size=14, color=INK)
    ws.append([f"Jami: {len(rows)} ta natija"])
    ws["A2"].font = Font(italic=True, color="6B6A80")
    ws.append(HEAD)
    for c in range(1, len(HEAD) + 1):
        cell = ws.cell(row=3, column=c)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=INK)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER
        ws.column_dimensions[get_column_letter(c)].width = WIDTH[c - 1]
    ws.row_dimensions[3].height = 32
    for i, r in enumerate(rows, 1):
        created = r.created_at if r.created_at.tzinfo else r.created_at.replace(tzinfo=timezone.utc)
        fin = r.finished_at if r.finished_at.tzinfo else r.finished_at.replace(tzinfo=timezone.utc)
        ws.append([i, r.full_name, r.grp, "Imtihon" if r.mode == "exam" else "Mashq",
                   created.astimezone(TZ).replace(tzinfo=None), r.theory_score, r.practical_score, r.total,
                   grade5(r.total), "O‘tdi" if r.total >= PASS else "O‘tmadi",
                   round((fin - created).total_seconds() / 60), (r.actions or {}).get("runs", 0),
                   (r.actions or {}).get("violations", 0), (r.actions or {}).get("auto_finish") or ""])
        row = ws.max_row
        for c in range(1, len(HEAD) + 1):
            ws.cell(row=row, column=c).border = BORDER
        ws.cell(row=row, column=5).number_format = "dd.mm.yyyy hh:mm"
        for c in (6, 7, 8):
            ws.cell(row=row, column=c).number_format = "0.#"
        ws.cell(row=row, column=8).font = Font(bold=True)
        ws.cell(row=row, column=9).alignment = Alignment(horizontal="center")
    last = ws.max_row
    if rows:
        rng = f"H4:H{last}"
        ws.conditional_formatting.add(rng, CellIsRule(operator="greaterThanOrEqual", formula=["71"], fill=GREEN))
        ws.conditional_formatting.add(rng, CellIsRule(operator="between", formula=[str(PASS), "70.99"], fill=YELLOW))
        ws.conditional_formatting.add(rng, CellIsRule(operator="lessThan", formula=[str(PASS)], fill=PINK))
        ws.append([])
        ws.append(["", "O‘rtacha", "", "", "", f"=ROUND(AVERAGE(F4:F{last}),1)", f"=ROUND(AVERAGE(G4:G{last}),1)",
                   f"=ROUND(AVERAGE(H4:H{last}),1)"])
        for c in range(2, 9):
            ws.cell(row=ws.max_row, column=c).font = Font(bold=True)
    ws.freeze_panes = "C4"
    ws.auto_filter.ref = f"A3:{get_column_letter(len(HEAD))}{max(last, 3)}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth = 1
    ws.sheet_properties.pageSetUpPr.fitToPage = True


def build(rows) -> bytes:
    """rows — yakunlangan urinishlar (guruh, ism bo'yicha tartiblangan)."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Hammasi"
    _fill(ws, rows, "AXV · Imtihon mashqi natijalari")
    used = {"Hammasi"}
    for g in sorted({r.grp for r in rows}):
        _fill(wb.create_sheet(_sheet_name(g, used)), [r for r in rows if r.grp == g], f"Guruh: {g}")
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
