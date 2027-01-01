-- =====================================================================
-- G-Health Care — PT. Graha Prima Energy
-- Jalankan script ini di: Supabase Dashboard > SQL Editor > New Query
-- =====================================================================

create table if not exists health_records (
  id text primary key,
  nik text not null,
  name text not null,
  phone text default '',
  dept text not null,
  date text not null,
  diagnosis text not null,
  status text not null,
  doctor text not null,
  medicine text default '-',
  bp text default '120/80',
  notes text default '',
  created_at timestamptz default now()
);

create table if not exists control_schedules (
  id text primary key,
  name text not null,
  phone text default '',
  dept text not null,
  type text not null,
  date text not null,
  time text not null,
  doctor text not null,
  room text not null,
  status text not null default 'Terjadwal',
  created_at timestamptz default now()
);

create table if not exists health_monitoring (
  id text primary key,
  name text not null,
  dept text not null,
  condition text not null,
  sys integer not null,
  dia integer not null,
  glucose integer not null,
  hr integer not null,
  updated text not null,
  risk text not null,
  note text default '',
  created_at timestamptz default now()
);

create table if not exists reminders (
  id text primary key,
  title text not null,
  patient_name text default '',
  wa_number text default '',
  category text not null,
  due text not null,
  priority text not null,
  done boolean not null default false,
  notified boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists pharmacy_items (
  id text primary key,
  name text not null,
  category text not null,
  stock integer not null default 0,
  unit text not null default 'Strip',
  min_stock integer not null default 10,
  expiry_date text not null,
  created_at timestamptz default now()
);

create table if not exists user_profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role text not null check (role in ('dokter', 'hr', 'karyawan')) default 'karyawan',
  dept text default ''
);

-- Enable RLS
alter table health_records enable row level security;
alter table control_schedules enable row level security;
alter table health_monitoring enable row level security;
alter table reminders enable row level security;
alter table pharmacy_items enable row level security;
alter table user_profiles enable row level security;

-- Policy awal (untuk tahap testing/integrasi awal)
-- Catatan: Setelah akun login dibuat, disarankan memperketat policy sesuai role user_profiles.
drop policy if exists "Allow all health_records" on health_records;
drop policy if exists "Allow all control_schedules" on control_schedules;
drop policy if exists "Allow all health_monitoring" on health_monitoring;
drop policy if exists "Allow all reminders" on reminders;
drop policy if exists "Allow all pharmacy_items" on pharmacy_items;
drop policy if exists "Allow read own profile" on user_profiles;

create policy "Allow all health_records" on health_records for all using (true) with check (true);
create policy "Allow all control_schedules" on control_schedules for all using (true) with check (true);
create policy "Allow all health_monitoring" on health_monitoring for all using (true) with check (true);
create policy "Allow all reminders" on reminders for all using (true) with check (true);
create policy "Allow all pharmacy_items" on pharmacy_items for all using (true) with check (true);
create policy "Allow read own profile" on user_profiles for select using (auth.uid() = id);


-- 7. Tabel Daftar Karyawan PT. Graha Prima Energy
create table if not exists public.employees (
  id text primary key,
  nik text not null,
  name text not null,
  dept text not null,
  position text default '',
  phone text default '',
  blood_type text default '-',
  status text default 'Normal',
  created_at timestamptz default now()
);
alter table public.employees enable row level security;
drop policy if exists "auth_all_employees" on public.employees;
create policy "auth_all_employees" on public.employees for all to authenticated using (true) with check (true);
alter table public.health_monitoring add column if not exists phone text default '';

-- 8. Manajemen Pengguna (Admin & Pelihat / Read-Only)
alter table public.user_profiles add column if not exists email text;
alter table public.user_profiles add column if not exists created_at timestamptz default now();
create unique index if not exists idx_user_profiles_email on public.user_profiles (email);
drop policy if exists "Allow read own profile" on public.user_profiles;
drop policy if exists "auth_all_user_profiles" on public.user_profiles;
create policy "auth_all_user_profiles" on public.user_profiles for all to authenticated using (true) with check (true);

-- 9. Upgrade v2.4: Jobsite (Site GAM / Site JO-IC) & Dokumentasi Foto
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS jobsite text DEFAULT 'Site GAM';
ALTER TABLE public.health_records ADD COLUMN IF NOT EXISTS jobsite text DEFAULT 'Site GAM';
ALTER TABLE public.health_records ADD COLUMN IF NOT EXISTS photo text;
