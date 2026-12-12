-- Supabase → SQL Editor'da bir marta ishga tushiring.
create table if not exists public.arizalar (
  id          bigint generated always as identity primary key,
  yaratilgan  timestamptz not null default now(),
  ism         text not null check (char_length(ism) between 1 and 100),
  telefon     text not null check (char_length(telefon) between 9 and 20),
  kurs        text not null,
  vaqt        text not null,
  izoh        text not null default '' check (char_length(izoh) <= 1000),
  rozilik     boolean not null check (rozilik)
);

-- RLS yoqilgan va siyosat yo'q: jadvalga faqat server (secret) kaliti bilan yozish va o'qish mumkin.
alter table public.arizalar enable row level security;

-- Data API orqali yozish uchun server (secret) kalitining roliga ruxsat.
-- Usiz Supabase "42501 permission denied" xatosini qaytaradi.
grant insert on table public.arizalar to service_role;
