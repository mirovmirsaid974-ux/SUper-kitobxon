// Ro'yxatdan o'tish arizasini qabul qilib, Supabase'dagi "arizalar" jadvaliga yozadi.
// Manzil va kalit faqat Netlify muhit o'zgaruvchilaridan olinadi:
//   SUPABASE_URL, SUPABASE_SECRET_KEY

const KURSLAR = ["Koreys tili", "Arab tili", "Rus tili onlayn", "Ingliz tili", "Bepul daraja testi"];
const VAQTLAR = ["Kunduzgi", "Kechki", "Farqi yo'q"];

const javob = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

const matn = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function bazagaYoz(ariza) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL yoki SUPABASE_SECRET_KEY o'rnatilmagan");
  const r = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/arizalar`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(ariza),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return javob(405, { xato: "Faqat POST so'rovi qabul qilinadi" });

  let d;
  try {
    d = JSON.parse(event.body || "{}");
  } catch {
    return javob(400, { xato: "Noto'g'ri so'rov" });
  }

  // Spam tuzog'i: odam bu maydonni ko'rmaydi
  if (matn(d.website, 200)) return javob(200, { ok: true });

  const ariza = {
    ism: matn(d.ism, 100),
    telefon: matn(d.telefon, 20).replace(/[^\d+]/g, ""),
    kurs: KURSLAR.includes(d.kurs) ? d.kurs : "",
    vaqt: VAQTLAR.includes(d.vaqt) ? d.vaqt : "",
    izoh: matn(d.izoh, 1000),
    rozilik: d.rozilik === true,
  };

  if (!ariza.ism) return javob(400, { xato: "Ism kiritilmagan" });
  if (ariza.telefon.replace(/\D/g, "").length < 9) return javob(400, { xato: "Telefon raqam noto'g'ri" });
  if (!ariza.kurs || !ariza.vaqt) return javob(400, { xato: "Kurs yoki vaqt noto'g'ri" });
  if (!ariza.rozilik) return javob(400, { xato: "Rozilik belgisi qo'yilmagan" });

  try {
    await bazagaYoz(ariza);
  } catch (e) {
    console.error("Bazaga yozib bo'lmadi:", e.message);
    return javob(502, { xato: "Ariza saqlanmadi" });
  }
  return javob(200, { ok: true });
};
