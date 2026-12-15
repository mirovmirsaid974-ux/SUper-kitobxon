# Rivoj Language School
Bosh sahifa · 4 ta kurs sahifasi (har til alohida) · ustozlar · manzil va xarita · savol-javob · bot va telefon tugmasi. O'zbekcha (lotin), rus tili qo'shimcha
<img width="1820" height="56" alt="image" src="https://github.com/user-attachments/assets/ef95f9e6-c6e5-45d3-a899-bf56fc1c3ab0" />

## Arizalarni qabul qilish (Supabase)

Ro'yxatdan o'tish formasi arizani `netlify/functions/ariza.js` funksiyasiga yuboradi, u esa Supabase'dagi `arizalar` jadvaliga yozadi.

1. Supabase → **SQL Editor**: `supabase/arizalar.sql` ni bir marta ishga tushiring (jadval va `service_role` uchun yozish ruxsati).
2. Netlify → **Keys and secrets**:
   - `SUPABASE_URL` — loyihaning Project URL manzili (`https://xxxx.supabase.co`);
   - `SUPABASE_SECRET_KEY` — **Secret key** (`sb_secret_...`), URL emas va publishable kalit emas.
3. O'zgaruvchilarni o'zgartirgandan keyin saytni qayta yig'ing (deploy).

Arizalar Supabase → **Table Editor → arizalar** da ko'rinadi.

## Admin panel (/admin)

Sayt manzilidan keyin `/admin` yozib oching (masalan, `https://rivojlc.netlify.app/admin`). Telefonda ham ishlaydi.

- **Arizalar** — saytdan kelgan arizalar ro'yxati (oxirgi 200 ta), o'chirish mumkin.
- **Kurslar** — saytdagi kurs kartalari: tahrirlash (nomi, belgi, tavsif, tartib), «Qabul ochiq / Guruh to'ldi», o'chirish. O'zgarish saytda 1 daqiqa ichida ko'rinadi. «Guruh to'ldi» kursi kulrang bo'ladi va unga ariza qabul qilinmaydi.
- **Yangi kurs** — yangi kurs qo'shish.
- **QR-kodlar** — flayer, banner, hamkor maktab uchun alohida QR-kod. Chop etishga tayyor sahifa (A4 ga 4 tadan). QR orqali kelgan arizada «QR: nomi» ko'rinadi.

Sozlash:

1. Supabase → **SQL Editor**: `supabase/admin.sql` ni bir marta ishga tushiring (kurslar jadvali, hozirgi 4 ta kurs, ruxsatlar).
2. Netlify → **Keys and secrets**: `ADMIN_PAROL` — kamida 10 belgili parol (**Contains secret values** belgilang).
3. Saytni qayta yig'ing (deploy).

Xavfsizlik: parol vaqt bo'yicha xavfsiz solishtiriladi; bitta IP'dan 15 daqiqada 5 tadan ko'p noto'g'ri urinish bo'lsa kirish vaqtincha yopiladi; sessiya 30 kunlik HttpOnly, Secure, SameSite=Strict cookie; barcha o'zgartirishlar POST va CSRF tokeni bilan. `ADMIN_PAROL` o'zgartirilsa, barcha sessiyalar bekor bo'ladi.
