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
