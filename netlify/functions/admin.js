// Rivoj Language School — admin panel (/admin).
// Kurslarni boshqarish, arizalarni ko'rish va reklama QR-kodlarini chop etish.
// Muhit o'zgaruvchilari: SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_PAROL (kamida 10 belgi).
const crypto = require("crypto");
const QRCode = require("qrcode");
const { sb, sozlangan, kurslarniOl } = require("../lib/supabase");

const COOKIE = "rivoj_admin";
const SESSIYA_SONIYA = 30 * 24 * 60 * 60;
const URINISH_OYNA_MS = 15 * 60 * 1000;
const URINISH_CHEGARA = 5;
const BOSH = "/admin";

/* ---------- yordamchilar ---------- */
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const b64u = (buf) => buf.toString("base64url");
const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();
const tengmi = (a, b) => {
  // Uzunlikdan qat'i nazar vaqt bo'yicha xavfsiz solishtirish
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};
const matn = (v, max) => String(v ?? "").trim().slice(0, max);
const qisqa = (v, max) => [...String(v ?? "").trim()].slice(0, max).join("");
const butun = (v, min, max, def) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const slugla = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[ʻʼ'`’‘]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const cookieOl = (event) => {
  const raw = event.headers.cookie || event.headers.Cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return "";
};
const ipOl = (event) =>
  event.headers["x-nf-client-connection-ip"] ||
  String(event.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
  "nomalum";

function kalit() {
  const parol = process.env.ADMIN_PAROL || "";
  if (parol.length < 10) return null;
  return { parol, key: hmac(parol, "rivoj-admin-v1") };
}
function sessiyaYasa(key) {
  const exp = Math.floor(Date.now() / 1000) + SESSIYA_SONIYA;
  return `${exp}.${b64u(hmac(key, "s." + exp))}`;
}
function sessiyaTekshir(key, token) {
  const [exp, sig] = String(token).split(".");
  if (!/^\d+$/.test(exp || "") || !sig) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return tengmi(sig, b64u(hmac(key, "s." + exp))) ? exp : null;
}
const csrfYasa = (key, exp) => b64u(hmac(key, "c." + exp));

/* ---------- javoblar ---------- */
const XAVFSIZLIK = (nonce) => ({
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
});
const sahifa = (status, html, nonce, extra = {}) => ({
  statusCode: status,
  headers: { ...XAVFSIZLIK(nonce), ...extra },
  body: html,
});
const yonaltir = (manzil, extra = {}) => ({
  statusCode: 303,
  headers: { Location: manzil, "Cache-Control": "no-store", ...extra },
  body: "",
});

const XABARLAR = {
  saqlandi: "Saqlandi.",
  qoshildi: "Yangi kurs qo'shildi.",
  ochirildi: "O'chirildi.",
  xato: "Xatolik yuz berdi. Qayta urinib ko'ring.",
  notogri: "Ma'lumotlar noto'g'ri to'ldirilgan.",
};

/* ---------- HTML ---------- */
const CSS = `
:root{--bg:#f1f8f4;--card:#fff;--ink:#0f2219;--mute:#4d6359;--deep:#004b3c;--acc:#00d95c;--line:#dbe8e1;--red:#c0392b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Manrope,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--deep)}h1,h2,h3{font-family:Sora,Manrope,system-ui,sans-serif;margin:0;line-height:1.15}
.top{background:var(--deep);color:#fff;padding:12px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;position:sticky;top:0;z-index:5}
.top b{font:800 17px Sora,system-ui,sans-serif}.top small{display:block;color:#b9dccb;font-size:11px;letter-spacing:.06em}
.top nav{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}.top nav a{color:#fff;text-decoration:none;font-weight:700;font-size:13px;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.1)}
main{max-width:960px;margin:0 auto;padding:16px}
section{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;margin-bottom:16px;scroll-margin-top:70px}
section>h2{font-size:20px;margin-bottom:12px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:0 16px;border-radius:999px;border:1.5px solid var(--deep);background:var(--deep);color:#fff;font:700 14px Manrope,system-ui,sans-serif;cursor:pointer;text-decoration:none}
.btn.g{background:transparent;color:var(--ink);border-color:var(--line)}.btn.acc{background:var(--acc);border-color:var(--acc);color:#05281c}
.btn.red{background:transparent;color:var(--red);border-color:#f0c4bd}.btn.sm{min-height:36px;padding:0 12px;font-size:13px}
.top .btn{background:transparent;border-color:rgba(255,255,255,.5);min-height:36px}
label{display:grid;gap:4px;font-weight:700;font-size:13px}
input,select,textarea{font:15px Manrope,system-ui,sans-serif;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:#fff;color:var(--ink);min-height:44px;width:100%}
textarea{min-height:90px;resize:vertical}
input:focus-visible,select:focus-visible,textarea:focus-visible,.btn:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px}
.flash{padding:12px 14px;border-radius:12px;background:#dff7e9;margin-bottom:16px;font-weight:700}.flash.x{background:#fde8e5;color:var(--red)}
.kurs{border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:10px}
.kurs.off{background:#f6f7f6}.kurs .h{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--deep);color:#fff;font:800 17px Sora,system-ui,sans-serif;flex:none}
.off .ic{background:#9aa9a2}.kurs h3{font-size:17px}.kurs .act{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}
.tag{font-size:12px;font-weight:800;padding:3px 10px;border-radius:999px;background:var(--acc);color:#05281c}.tag.off{background:#e3e7e5;color:var(--mute)}
.kurs ul{margin:8px 0 0;padding-left:18px;color:var(--mute)}
details{margin-top:8px}summary{cursor:pointer;font-weight:700;color:var(--deep);min-height:32px}
details form{display:grid;gap:10px;margin-top:8px}
form.inline{display:inline}
.ariza{border-top:1px solid var(--line);padding:10px 0;display:grid;gap:2px}.ariza:first-of-type{border-top:0}
.ariza .h{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.ariza .t{color:var(--mute);font-size:13px}
.ariza .izoh{color:var(--mute);white-space:pre-wrap}.muted{color:var(--mute);font-size:13px}
.login{max-width:380px;margin:12vh auto;padding:16px}.login form{display:grid;gap:12px}
@media(max-width:640px){.top{position:static}}
`;

function qobiq(nonce, title, ichki, { menyu = true, csrf = "" } = {}) {
  return `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)}</title><style>${CSS}</style></head><body>
${menyu ? `<header class="top"><div><b>Rivoj</b><small>ADMIN PANEL</small></div><nav>
<a href="#arizalar">Arizalar</a><a href="#kurslar">Kurslar</a><a href="#yangi">Yangi kurs</a><a href="#qr">QR-kodlar</a></nav>
<form method="post" action="${BOSH}" class="inline"><input type="hidden" name="amal" value="chiqish"><input type="hidden" name="csrf" value="${esc(csrf)}"><button class="btn sm">Chiqish</button></form></header>` : ""}
${ichki}
<script nonce="${nonce}">document.querySelectorAll('form[data-confirm]').forEach(function(f){f.addEventListener('submit',function(e){if(!confirm(f.getAttribute('data-confirm')))e.preventDefault()})});
var p=document.getElementById('print');if(p)p.addEventListener('click',function(){window.print()});</script>
</body></html>`;
}

function kirishSahifasi(nonce, xato) {
  return qobiq(
    nonce,
    "Kirish — Rivoj admin",
    `<main class="login"><section><h2>Admin panelga kirish</h2>
${xato ? `<div class="flash x">${esc(xato)}</div>` : ""}
<form method="post" action="${BOSH}"><input type="hidden" name="amal" value="kirish">
<label>Parol<input type="password" name="parol" autocomplete="current-password" required autofocus></label>
<button class="btn">Kirish</button></form></section></main>`,
    { menyu: false }
  );
}

function yopiqSahifa(nonce, sabab) {
  return qobiq(nonce, "Admin panel yopiq", `<main class="login"><section><h2>Admin panel yopiq</h2><p>${esc(sabab)}</p></section></main>`, {
    menyu: false,
  });
}

const vaqtFormat = (iso) => {
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
      }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])
    );
    return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
  } catch {
    return String(iso);
  }
};

const csrfInput = (csrf) => `<input type="hidden" name="csrf" value="${esc(csrf)}">`;

function kursHtml(k, csrf) {
  const bandlar = String(k.bandlar || "").split("\n").map((s) => s.trim()).filter(Boolean);
  return `<div class="kurs${k.qabul ? "" : " off"}">
<div class="h"><span class="ic">${esc(k.belgi || "•")}</span><h3>${esc(k.nomi)}</h3>
<span class="tag${k.qabul ? "" : " off"}">${k.qabul ? "Qabul ochiq" : "Guruh to'ldi"}</span>
<div class="act">
<form method="post" action="${BOSH}" class="inline">${csrfInput(csrf)}<input type="hidden" name="amal" value="kurs_qabul"><input type="hidden" name="id" value="${esc(k.id)}">
<button class="btn sm ${k.qabul ? "g" : "acc"}">${k.qabul ? "Guruh to'ldi qilish" : "Qabulni ochish"}</button></form>
<form method="post" action="${BOSH}" class="inline" data-confirm="«${esc(k.nomi)}» kursini o'chirasizmi? Bu qaytarilmaydi.">${csrfInput(csrf)}<input type="hidden" name="amal" value="kurs_ochir"><input type="hidden" name="id" value="${esc(k.id)}">
<button class="btn sm red">O'chirish</button></form></div></div>
${bandlar.length ? `<ul>${bandlar.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
<details><summary>Tahrirlash</summary>
<form method="post" action="${BOSH}">${csrfInput(csrf)}<input type="hidden" name="amal" value="kurs_saqlash"><input type="hidden" name="id" value="${esc(k.id)}">
<div class="grid2"><label>Nomi<input name="nomi" value="${esc(k.nomi)}" maxlength="100" required></label>
<label>Belgi (1–4 belgi, masalan En)<input name="belgi" value="${esc(k.belgi)}" maxlength="4"></label>
<label>Tartib (kichik raqam — oldinda)<input name="tartib" type="number" value="${esc(k.tartib)}" min="-999" max="999"></label></div>
<label>Tavsif (har qatorda bitta band)<textarea name="bandlar" maxlength="1000">${esc(k.bandlar)}</textarea></label>
<button class="btn">Saqlash</button></form></details></div>`;
}

function arizaHtml(a, csrf) {
  return `<div class="ariza"><div class="h"><b>${esc(a.ism)}</b><a href="tel:${esc(a.telefon)}">${esc(a.telefon)}</a>
<span class="t">${esc(vaqtFormat(a.yaratilgan))}</span></div>
<div>${esc(a.kurs)} · ${esc(a.vaqt)}${a.manba ? ` · <span class="muted">QR: ${esc(a.manba)}</span>` : ""}</div>
${a.izoh ? `<div class="izoh">${esc(a.izoh)}</div>` : ""}
<form method="post" action="${BOSH}" data-confirm="${esc(a.ism)} arizasini o'chirasizmi?">${csrfInput(csrf)}<input type="hidden" name="amal" value="ariza_ochir"><input type="hidden" name="id" value="${esc(a.id)}">
<button class="btn sm red">O'chirish</button></form></div>`;
}

async function boshSahifa(nonce, csrf, xabarKod) {
  const [kurslar, arizalar] = await Promise.all([
    kurslarniOl(),
    sb("arizalar?select=id,yaratilgan,ism,telefon,kurs,vaqt,izoh,manba&order=yaratilgan.desc&limit=200"),
  ]);
  const xabar = XABARLAR[xabarKod];
  return qobiq(
    nonce,
    "Admin panel — Rivoj Language School",
    `<main>${xabar ? `<div class="flash${xabarKod === "xato" || xabarKod === "notogri" ? " x" : ""}">${esc(xabar)}</div>` : ""}
<section id="arizalar"><h2>Arizalar <span class="muted">(oxirgi ${arizalar.length} ta)</span></h2>
${arizalar.length ? arizalar.map((a) => arizaHtml(a, csrf)).join("") : `<p class="muted">Hozircha ariza yo'q.</p>`}
<p class="muted">Maxfiylik siyosatiga ko'ra 12 oydan eski arizalarni o'chirib turing.</p></section>
<section id="kurslar"><h2>Kurslar</h2><p class="muted">O'zgarishlar saytda 1 daqiqa ichida ko'rinadi. «Guruh to'ldi» kursi saytda kulrang bo'ladi va unga ariza qabul qilinmaydi.</p>
${kurslar.map((k) => kursHtml(k, csrf)).join("") || `<p class="muted">Kurs yo'q.</p>`}</section>
<section id="yangi"><h2>Yangi kurs</h2>
<form method="post" action="${BOSH}" style="display:grid;gap:10px">${csrfInput(csrf)}<input type="hidden" name="amal" value="kurs_yangi">
<div class="grid2"><label>Nomi<input name="nomi" maxlength="100" required placeholder="Masalan: Nemis tili"></label>
<label>Belgi (1–4 belgi)<input name="belgi" maxlength="4" placeholder="De"></label>
<label>Tartib<input name="tartib" type="number" value="${kurslar.length + 1}" min="-999" max="999"></label></div>
<label>Tavsif (har qatorda bitta band)<textarea name="bandlar" maxlength="1000" placeholder="Noldan boshlab&#10;So'zlashuv va grammatika"></textarea></label>
<button class="btn">Qo'shish</button></form></section>
<section id="qr"><h2>QR-kodlar</h2>
<p class="muted">Flayer, banner yoki hamkor maktab uchun alohida QR-kod. Har qatorga bitta nom yozing. Odam QR-kodni skanerlasa, sayt ochiladi va uning arizasida shu nom («QR: …») ko'rinadi.</p>
<form method="get" action="${BOSH}" style="display:grid;gap:10px"><input type="hidden" name="qr" value="1">
<label>Nomlar (har qatorda bittasi, 30 tagacha)<textarea name="nomlar" required placeholder="Flayer&#10;Banner&#10;12-maktab"></textarea></label>
<button class="btn acc">Chop etish sahifasini ochish</button></form></section></main>`,
    { csrf }
  );
}

async function qrSahifa(nonce, saytUrl, nomlarMatn) {
  const nomlar = String(nomlarMatn || "")
    .split(/\r?\n/)
    .map((s) => qisqa(s, 40))
    .filter(Boolean)
    .slice(0, 30);
  const kartalar = [];
  for (const nom of nomlar) {
    const manba = slugla(nom) || "qr";
    const url = `${saytUrl}/?manba=${encodeURIComponent(manba)}#kontakt`;
    const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#004b3c", light: "#ffffff" } });
    kartalar.push(`<div class="q">${svg}<b>${esc(nom)}</b><span>Kursga yozilish uchun skanerlang</span><small>${esc(url)}</small></div>`);
  }
  return `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>QR-kodlar — Rivoj Language School</title><style>
@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font:14px/1.4 Manrope,system-ui,sans-serif;color:#0f2219;background:#fff}
.bar{display:flex;gap:10px;padding:12px;flex-wrap:wrap;align-items:center}.bar a,.bar button{min-height:42px;padding:0 16px;border-radius:999px;border:1.5px solid #004b3c;background:#004b3c;color:#fff;font:700 14px Manrope,system-ui,sans-serif;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.bar a{background:transparent;color:#0f2219;border-color:#dbe8e1}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8mm;padding:0 12px 12px}
.q{border:1.5px dashed #9fb6ab;border-radius:6mm;padding:6mm;text-align:center;break-inside:avoid;display:flex;flex-direction:column;align-items:center;gap:2mm}
.q svg{width:55mm;height:55mm}.q b{font:800 22pt Sora,system-ui,sans-serif;color:#004b3c}.q span{font-weight:700}.q small{color:#4d6359;font-size:8pt;word-break:break-all}
.brand{font:800 12pt Sora,system-ui,sans-serif}
@media print{.bar{display:none}.grid{padding:0}}
</style></head><body>
<div class="bar"><a href="${BOSH}#qr">← Orqaga</a><button type="button" id="print">Chop etish</button>
<span>${kartalar.length ? `${kartalar.length} ta QR-kod. A4 varaqqa 4 tadan sig'adi.` : "Nom kiritilmagan."}</span></div>
<div class="grid">${kartalar.join("")}</div>
<script nonce="${nonce}">document.getElementById('print').addEventListener('click',function(){window.print()});</script>
</body></html>`;
}

/* ---------- amallar ---------- */
async function urinishlarSoni(ip) {
  const dan = new Date(Date.now() - URINISH_OYNA_MS).toISOString();
  const rows = await sb(`admin_kirish?select=id&ip=eq.${encodeURIComponent(ip)}&vaqt=gte.${encodeURIComponent(dan)}`);
  return rows.length;
}
async function urinishYoz(ip) {
  await sb("admin_kirish", { method: "POST", body: { ip }, prefer: "return=minimal" });
  const eski = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await sb(`admin_kirish?vaqt=lt.${encodeURIComponent(eski)}`, { method: "DELETE" }).catch(() => {});
}

function kursMaydonlari(f) {
  const nomi = matn(f.get("nomi"), 100);
  const belgi = qisqa(f.get("belgi"), 4);
  const bandlar = String(f.get("bandlar") || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 1000);
  const tartib = butun(f.get("tartib"), -999, 999, 0);
  if (!nomi) return null;
  return { nomi, belgi, bandlar, tartib };
}
const idOl = (f) => {
  const id = String(f.get("id") || "");
  return /^\d{1,15}$/.test(id) ? id : null;
};

async function amalBajar(amal, f) {
  if (amal === "kurs_qabul") {
    const id = idOl(f);
    if (!id) return "notogri";
    const [k] = await sb(`kurslar?select=qabul&id=eq.${id}`);
    if (!k) return "notogri";
    await sb(`kurslar?id=eq.${id}`, { method: "PATCH", body: { qabul: !k.qabul, yangilangan: new Date().toISOString() } });
    return "saqlandi#kurslar";
  }
  if (amal === "kurs_saqlash") {
    const id = idOl(f);
    const m = kursMaydonlari(f);
    if (!id || !m) return "notogri#kurslar";
    await sb(`kurslar?id=eq.${id}`, { method: "PATCH", body: { ...m, yangilangan: new Date().toISOString() } });
    return "saqlandi#kurslar";
  }
  if (amal === "kurs_ochir") {
    const id = idOl(f);
    if (!id) return "notogri";
    await sb(`kurslar?id=eq.${id}`, { method: "DELETE" });
    return "ochirildi#kurslar";
  }
  if (amal === "kurs_yangi") {
    const m = kursMaydonlari(f);
    if (!m) return "notogri#yangi";
    const mavjud = new Set((await sb("kurslar?select=slug")).map((x) => x.slug));
    const asos = slugla(m.nomi) || "kurs";
    let slug = asos;
    for (let i = 2; mavjud.has(slug); i++) slug = `${asos.slice(0, 36)}-${i}`;
    await sb("kurslar", { method: "POST", body: { ...m, slug }, prefer: "return=minimal" });
    return "qoshildi#kurslar";
  }
  if (amal === "ariza_ochir") {
    const id = idOl(f);
    if (!id) return "notogri";
    await sb(`arizalar?id=eq.${id}`, { method: "DELETE" });
    return "ochirildi#arizalar";
  }
  return "notogri";
}

/* ---------- asosiy ---------- */
exports.handler = async (event) => {
  const nonce = b64u(crypto.randomBytes(16));
  if (!sozlangan()) return sahifa(404, yopiqSahifa(nonce, "Supabase sozlanmagan (SUPABASE_URL, SUPABASE_SECRET_KEY)."), nonce);
  const k = kalit();
  if (!k)
    return sahifa(
      503,
      yopiqSahifa(nonce, "Netlify'da ADMIN_PAROL muhit o'zgaruvchisi o'rnatilmagan yoki 10 belgidan qisqa. Uni qo'shing va saytni qayta yig'ing (deploy)."),
      nonce
    );

  const exp = sessiyaTekshir(k.key, cookieOl(event));
  const csrf = exp ? csrfYasa(k.key, exp) : "";

  try {
    if (event.httpMethod === "GET" || event.httpMethod === "HEAD") {
      if (!exp) return sahifa(200, kirishSahifasi(nonce), nonce);
      const q = event.queryStringParameters || {};
      if (q.qr) {
        const sayt = (process.env.URL || `https://${event.headers.host}`).replace(/\/+$/, "");
        return sahifa(200, await qrSahifa(nonce, sayt, q.nomlar), nonce);
      }
      return sahifa(200, await boshSahifa(nonce, csrf, q.xabar), nonce);
    }

    if (event.httpMethod !== "POST") return { statusCode: 405, headers: { Allow: "GET, POST" }, body: "" };

    const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "";
    const f = new URLSearchParams(raw);
    const amal = f.get("amal");

    if (amal === "kirish") {
      const ip = ipOl(event);
      if ((await urinishlarSoni(ip)) >= URINISH_CHEGARA)
        return sahifa(429, kirishSahifasi(nonce, "Juda ko'p noto'g'ri urinish. Biroz kuting (15 daqiqa)."), nonce);
      if (!tengmi(f.get("parol") || "", k.parol)) {
        await urinishYoz(ip);
        return sahifa(401, kirishSahifasi(nonce, "Parol noto'g'ri."), nonce);
      }
      await sb(`admin_kirish?ip=eq.${encodeURIComponent(ip)}`, { method: "DELETE" }).catch(() => {});
      return yonaltir(BOSH, {
        "Set-Cookie": `${COOKIE}=${sessiyaYasa(k.key)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSIYA_SONIYA}`,
      });
    }

    // Qolgan barcha amallar: kirgan bo'lish va CSRF tokeni shart
    if (!exp) return yonaltir(BOSH);
    if (!tengmi(f.get("csrf") || "", csrf)) return sahifa(403, yopiqSahifa(nonce, "Sahifa eskirgan. Orqaga qaytib, sahifani yangilang."), nonce);

    if (amal === "chiqish")
      return yonaltir(BOSH, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });

    let natija;
    try {
      natija = await amalBajar(amal, f);
    } catch (e) {
      console.error("Admin amali bajarilmadi:", amal, e.message);
      natija = "xato";
    }
    const [kod, bolim] = natija.split("#");
    return yonaltir(`${BOSH}?xabar=${kod}${bolim ? "#" + bolim : ""}`);
  } catch (e) {
    console.error("Admin panel xatosi:", e.message);
    return sahifa(502, yopiqSahifa(nonce, "Bazaga ulanib bo'lmadi. Birozdan keyin qayta urinib ko'ring."), nonce);
  }
};
