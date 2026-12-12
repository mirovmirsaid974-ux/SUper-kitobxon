// Supabase Data API (PostgREST) bilan ishlash uchun umumiy yordamchi.
// Manzil va kalit faqat Netlify muhit o'zgaruvchilaridan: SUPABASE_URL, SUPABASE_SECRET_KEY.

const sozlangan = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

// path: "kurslar?select=..." ko'rinishida; qiymatlar chaqiruvchi tomonidan encodeURIComponent qilinadi.
async function sb(path, { method = "GET", body, prefer } = {}) {
  if (!sozlangan()) throw new Error("SUPABASE_URL yoki SUPABASE_SECRET_KEY o'rnatilmagan");
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${process.env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const KURS_USTUNLARI = "id,slug,nomi,belgi,bandlar,qabul,tartib";
const kurslarniOl = () => sb(`kurslar?select=${KURS_USTUNLARI}&order=tartib.asc,id.asc`);

module.exports = { sb, sozlangan, kurslarniOl };
