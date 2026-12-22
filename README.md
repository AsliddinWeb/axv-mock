# AXV · Imtihon mashqi (axv.neonsoft.uz)

8-sinf Informatika yakuniy imtihoniga tayyorgarlik sayti: **25 ta nazariy savol (×3)** + **5 ta Flowgorithm amaliy topshirig‘i (×5)** = 100 ball, o‘tish bali 50.

## Imkoniyatlar
- **Mashq rejimi** — har javobdan keyin to‘g‘ri/xato va izoh darhol chiqadi; amaliyda «Tekshirish» tugmasi ball va xatolarni ko‘rsatadi; vaqt cheklanmagan.
- **Imtihon rejimi** — nizomdagidek: boshlashdan oldin qoidalar oynasi; 90 daqiqa, vaqt to‘xtamaydi (kompyuter o‘chsa javoblar saqlanadi); boshqa oyna/dasturga 3 soniyadan ko‘p o‘tish — buzilish, 3 tasida test avtomatik topshiriladi; natija oxirida, o‘qituvchi panelida va Excel’da buzilishlar soni ko‘rinadi.
- Ikkala rejimda guruh va ism-familiya so‘raladi.
- **Amaliy qism** — brauzerdagi Flowgorithm uslubidagi blok-sxema muharriri (Declare, Input, Output, Assign, If, For, While). Dastur serverda haqiqatan ishga tushiriladi.
- **Amaliyni baholash** (har topshiriq 5 ball):
  - tuzilish — 2 ball: kerakli bloklar va amallar (%, AND, Real turi, sikl ichidagi Input va h.k.);
  - 3 ball: dastur turli qiymatlar bilan sinab ko‘riladi.
  - O‘quvchining harakatlari ham hisobga olinadi: necha marta ishga tushirgani va tekshirgani.
- **Natija** — baho (2–5), ball bandiga qarab tavsiya (86+, 71–85, 56–70, 50–55, 35–49, <35). Undan tashqari: zaif mavzular, nazariya va amaliy farqi, darajalar bo‘yicha tahlil, har bir xato savolning izohi.
- **O‘qituvchi paneli**: `/#admin` — login va parol bilan kirish (5 ta xato urinishdan keyin 15 daqiqa blok, sessiya 12 soat). Natijalar jadvali, guruh bo‘yicha filtr, **Excel (.xlsx)**: umumiy varaq + har guruhga alohida varaq, ranglar va o‘rtacha ball.

## Tuzilishi
```
backend/   FastAPI + SQLAlchemy (asyncpg) — API, interpretator (flow.py), 25 topshiriq va baholash (practical.py), tavsiyalar (advice.py)
frontend/  Preact + Vite + TypeScript — UI; Docker ichida nginx statik fayllarni beradi va /api ni backendga uzatadi
deploy/    serverdagi nginx konfiguratsiyasi
```
Savollar banki (`backend/data/questions.json`, 498 ta, takrorlar tozalangan) va test tuzuvchi (`bank.py`) Telegram bot bilan umumiy.

**Portlar:** tashqariga faqat bitta port chiqadi — `127.0.0.1:8099` (web konteyner). Postgres va FastAPI faqat Docker ichki tarmog‘ida.

## Serverga o‘rnatish (Ubuntu + nginx)
```bash
cd /home/projects
git clone https://github.com/AsliddinWeb/axv-mock.git
cd axv-mock
cp .env.example .env
nano .env                      # POSTGRES_PASSWORD, ADMIN_USER, ADMIN_PASSWORD, SECRET_KEY
ss -ltnp | grep :8099          # bo'sh bo'lishi kerak (band bo'lsa .env da WEB_PORT ni o'zgartiring)
docker compose up -d --build
curl -s localhost:8099/api/health    # {"ok":true}
```
nginx va SSL:
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/axv.neonsoft.uz
sudo ln -s /etc/nginx/sites-available/axv.neonsoft.uz /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d axv.neonsoft.uz -d www.axv.neonsoft.uz
```
DNS: `axv` va `www.axv` uchun A yozuv server IP’siga.

Yangilash: `git pull && docker compose up -d --build`

## Lokal ishlab chiqish
```bash
uv venv .venv && uv pip install -p .venv/bin/python -r backend/requirements.txt pytest httpx
cd backend && ADMIN_PASSWORD=dev ../.venv/bin/uvicorn app.main:create_app --factory --port 8011   # SQLite bilan
cd frontend && npm install && npm run dev                                                        # http://localhost:5173
cd backend && ../.venv/bin/python -m pytest -q tests
```
