// Ro'yxatdan o'tish arizasini qabul qiladi:
// 1) Supabase'dagi "arizalar" jadvaliga yozadi,
// 2) so'ng Telegram'ga xabar yuboradi (bot sozlangan bo'lsa).
// Barcha manzil va kalitlar faqat Netlify muhit o'zgaruvchilaridan olinadi:
//   SUPABASE_URL, SUPABASE_SECRET_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID

const KURSLAR = ["Koreys tili", "Arab tili", "Rus tili onlayn", "Ingliz tili", "Bepul daraja testi"];
const VAQTLAR = ["Kunduzgi", "Kechki", "Farqi yo'q"];

const javob = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

const matn = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const html = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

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

async function telegramgaYubor(ariza, bazadaSaqlandi) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) throw new Error("TELEGRAM_BOT_TOKEN yoki TELEGRAM_CHAT_ID o'rnatilmagan");
  const qator = [
    "<b>Yangi ariza</b>",
    `Ism: ${html(ariza.ism)}`,
    `Telefon: ${html(ariza.telefon)}`,
    `Kurs: ${html(ariza.kurs)}`,
    `Vaqt: ${html(ariza.vaqt)}`,
    ariza.izoh ? `Izoh: ${html(ariza.izoh)}` : null,
    `Rozilik: ${ariza.rozilik ? "ha" : "yo'q"}`,
    bazadaSaqlandi ? null : "⚠️ Bazaga saqlanmadi — jurnalni tekshiring",
  ].filter(Boolean);
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: qator.join("\n"), parse_mode: "HTML" }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Telegram ${r.status}: ${(await r.text()).slice(0, 300)}`);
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

  let saqlandi = false;
  try {
    await bazagaYoz(ariza);
    saqlandi = true;
  } catch (e) {
    console.error("Bazaga yozib bo'lmadi:", e.message);
  }

  let yuborildi = false;
  try {
    await telegramgaYubor(ariza, saqlandi);
    yuborildi = true;
  } catch (e) {
    console.error("Telegram'ga yuborib bo'lmadi:", e.message);
  }

  // Ariza hech qayerga yetib bormasa, foydalanuvchiga xato qaytariladi
  if (!saqlandi && !yuborildi) return javob(502, { xato: "Ariza saqlanmadi" });
  return javob(200, { ok: true });
};
