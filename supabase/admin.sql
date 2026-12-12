-- Admin panel uchun. Supabase → SQL Editor'da bir marta ishga tushiring
-- (arizalar.sql allaqachon ishga tushirilgan bo'lishi kerak).

-- 1) Kurslar jadvali: saytdagi kurs kartalari shu yerdan olinadi.
create table if not exists public.kurslar (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9-]{1,40}$'),
  nomi        text not null check (char_length(nomi) between 1 and 100),
  belgi       text not null default '' check (char_length(belgi) <= 4),
  bandlar     text not null default '' check (char_length(bandlar) <= 1000),
  qabul       boolean not null default true,
  tartib      integer not null default 0,
  yangilangan timestamptz not null default now()
);
alter table public.kurslar enable row level security;

-- Jadval bo'sh bo'lsa, saytdagi hozirgi 4 ta kurs bilan to'ldiriladi.
insert into public.kurslar (slug, nomi, belgi, bandlar, tartib)
select * from (values
  ('arab',   'Arab tili',       'ع',  E'2 oylik boshlang''ich kurs: harflar, o''qish, yozish\nGrammatika va so''zlashuv\nAyollar uchun kechki guruh', 1),
  ('ingliz', 'Ingliz tili',     'En', E'Boshlang''ichdan yuqori darajagacha\nIELTS: to''rt ko''nikma, haftalik mock imtihon\nCEFR: rasmiy formatdagi testlar', 2),
  ('rus',    'Rus tili onlayn', 'Р',  E'Butun O''zbekiston bo''yicha onlayn darslar\nSo''zlashuv, grammatika, uy vazifasi tekshiruvi\nUydan turib, qulay vaqtda', 3),
  ('koreys', 'Koreys tili',     '한', E'Noldan boshlab: hangul, o''qish, yozish\nSo''zlashuv va grammatika\nTOPIK imtihoniga tayyorgarlik', 4)
) as v(slug, nomi, belgi, bandlar, tartib)
where not exists (select 1 from public.kurslar);

-- 2) Arizaga QR-kod manbasi (masalan, "flayer"): qaysi QR orqali kelgani.
alter table public.arizalar add column if not exists manba text not null default ''
  check (char_length(manba) <= 40);

-- 3) Admin panelga noto'g'ri parol urinishlari (15 daqiqada 5 tadan ko'p bo'lsa — kutish).
create table if not exists public.admin_kirish (
  id    bigint generated always as identity primary key,
  ip    text not null,
  vaqt  timestamptz not null default now()
);
alter table public.admin_kirish enable row level security;

-- 4) Server (secret) kalitining roliga ruxsatlar. Usiz "42501 permission denied" bo'ladi.
grant select, insert, update, delete on table public.kurslar to service_role;
grant select, insert, delete on table public.arizalar to service_role;
grant select, insert, delete on table public.admin_kirish to service_role;
