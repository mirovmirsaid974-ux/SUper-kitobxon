// Ro'yxatdan o'tish arizasini qabul qilib, Supabase'dagi "arizalar" jadvaliga yozadi.
// Manzil va kalit faqat Netlify muhit o'zgaruvchilaridan olinadi:
//   SUPABASE_URL, SUPABASE_SECRET_KEY
const { sb, kurslarniOl } = require("../lib/supabase");

// Baza o'qilmasa ishlatiladigan zaxira ro'yxat (saytda yozilgan kurslar)
const ZAXIRA_KURSLAR = ["Koreys tili", "Arab tili", "Rus tili onlayn", "Ingliz tili"];
const DARAJA_TESTI = "Bepul daraja testi";
const VAQTLAR = ["Kunduzgi", "Kechki", "Farqi yo'q"];

const javob = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

const matn = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Kurs nomini bazadagi ro'yxat bo'yicha tekshiradi. "Guruh to'ldi" bo'lsa — rad etiladi.
async function kursniTekshir(nomi) {
  if (nomi === DARAJA_TESTI) return { ok: true };
  let kurslar;
  try {
    kurslar = await kurslarniOl();
  } catch (e) {
    console.error("Kurslarni tekshirib bo'lmadi, zaxira ro'yxat ishlatildi:", e.message);
    return { ok: ZAXIRA_KURSLAR.includes(nomi) };
  }
  const k = kurslar.find((x) => x.nomi === nomi);
  if (!k) return { ok: false, xato: "Kurs topilmadi" };
  if (!k.qabul) return { ok: false, xato: "Bu kurs bo'yicha guruh to'ldi" };
  return { ok: true };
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

  const manba = matn(d.manba, 40).toLowerCase();
  const ariza = {
    ism: matn(d.ism, 100),
    telefon: matn(d.telefon, 20).replace(/[^\d+]/g, ""),
    kurs: matn(d.kurs, 100),
    vaqt: VAQTLAR.includes(d.vaqt) ? d.vaqt : "",
    izoh: matn(d.izoh, 1000),
    rozilik: d.rozilik === true,
  };
  // "manba" ustuni supabase/admin.sql bilan qo'shiladi; bo'sh bo'lsa yuborilmaydi,
  // shunda ustun hali yo'q bo'lsa ham oddiy arizalar saqlanaveradi.
  if (/^[a-z0-9-]{1,40}$/.test(manba)) ariza.manba = manba;

  if (!ariza.ism) return javob(400, { xato: "Ism kiritilmagan" });
  if (ariza.telefon.replace(/\D/g, "").length < 9) return javob(400, { xato: "Telefon raqam noto'g'ri" });
  if (!ariza.kurs || !ariza.vaqt) return javob(400, { xato: "Kurs yoki vaqt noto'g'ri" });
  if (!ariza.rozilik) return javob(400, { xato: "Rozilik belgisi qo'yilmagan" });

  const kurs = await kursniTekshir(ariza.kurs);
  if (!kurs.ok) return javob(400, { xato: kurs.xato || "Kurs noto'g'ri" });

  try {
    await sb("arizalar", { method: "POST", body: ariza, prefer: "return=minimal" });
  } catch (e) {
    console.error("Bazaga yozib bo'lmadi:", e.message);
    return javob(502, { xato: "Ariza saqlanmadi" });
  }
  return javob(200, { ok: true });
};
