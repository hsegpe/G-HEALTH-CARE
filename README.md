# G-Health Care — PT. Graha Prima Energy

Paket deployment siap upload ke **GitHub + Supabase + Cloudflare Pages**.

## Struktur File
- `index.html` — Aplikasi web G-Health Care (sudah termasuk logo GPE).
- `supabase/schema.sql` — Script SQL untuk membuat seluruh tabel database di Supabase.
- `supabase/functions/send-wa-h1/index.ts` — Edge Function untuk pengingat WhatsApp otomatis H-1.

## Langkah Deploy ke Website (Cloudflare Pages)
1. **Supabase**: Buat project baru → buka **SQL Editor** → paste & jalankan isi `supabase/schema.sql`.
2. **GitHub**: Buat repository baru (misalnya `g-health-care`), lalu upload isi folder ini ke branch `main`.
3. **Cloudflare Pages**: Masuk ke **Workers & Pages → Create → Pages → Connect to Git** → pilih repo `g-health-care`.
   - Framework preset: `None`
   - Build command: *(kosongkan)*
   - Build output directory: `/`
   - Klik **Save and Deploy**.
4. **Hubungkan Database**: Buka URL `https://g-health-care.pages.dev` → klik **Hubungkan Supabase** → masukkan **Project URL** & **Anon/Publishable Key** dari Supabase (**Project Settings → API**) → klik **Hubungkan & Sync** → (opsional) klik **Seed Data Demo**.

## Cara Membuat Akun Login (Dokter, HR/HSE, Karyawan)
1. Di Supabase Dashboard, buka **Authentication → Users → Add User → Create new user**.
2. Isi Email & Password karyawan/dokter.
3. Agar aplikasi otomatis mengenali hak akses saat login, tambahkan metadata JSON di Supabase (melalui SQL Editor):

```sql
update auth.users
set raw_user_meta_data = '{"role": "dokter", "full_name": "dr. Rina Wijaya"}'::jsonb
where email = 'dokter@gpe.co.id';

update auth.users
set raw_user_meta_data = '{"role": "hr", "full_name": "Nadia Putri (HR/HSE)"}'::jsonb
where email = 'hr@gpe.co.id';

update auth.users
set raw_user_meta_data = '{"role": "karyawan", "full_name": "Budi Santoso"}'::jsonb
where email = 'karyawan@gpe.co.id';
```

4. Di website **G-Health Care**, klik **Ganti Role / Login** (kiri bawah) → masukkan email & password → klik **Login Supabase**.
