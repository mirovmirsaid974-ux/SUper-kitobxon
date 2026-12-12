// Saytdagi kurslar ro'yxatini JSON qilib beradi (Supabase "kurslar" jadvalidan).
// Supabase sozlanmagan bo'lsa 404: sayt o'zidagi yozilgan kurslarni ko'rsatadi.
const { sozlangan, kurslarniOl } = require("../lib/supabase");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return { statusCode: 405, body: "" };
  if (!sozlangan()) return { statusCode: 404, body: "" };
  try {
    const rows = await kurslarniOl();
    const kurslar = rows.map((k) => ({
      slug: k.slug,
      nomi: k.nomi,
      belgi: k.belgi,
      bandlar: String(k.bandlar || "").split("\n").map((s) => s.trim()).filter(Boolean),
      qabul: k.qabul,
    }));
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
      body: JSON.stringify({ kurslar }),
    };
  } catch (e) {
    console.error("Kurslarni o'qib bo'lmadi:", e.message);
    return { statusCode: 502, headers: { "Cache-Control": "no-store" }, body: "" };
  }
};
