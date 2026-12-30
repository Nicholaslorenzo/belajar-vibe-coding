# belajar-vibe-coding

Starter backend project menggunakan **Bun**, **ElysiaJS**, **Drizzle ORM**, dan **MySQL**.

## Prasyarat

- [Bun](https://bun.sh/) (v1.5+)
- Server **MySQL** yang aktif (lokal atau remote)

## Instalasi

```bash
bun install
```

## Konfigurasi Environment

1. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   *(Di PowerShell: `Copy-Item .env.example .env`)*

2. Sesuaikan nilai variabel di `.env`:
   - `PORT`: port HTTP server (default `3000`)
   - `DATABASE_URL`: connection string MySQL, contoh: `mysql://root:password@localhost:3306/app_db`

## Menjalankan Server

Mode development (auto-reload):
```bash
bun run dev
```

Mode produksi:
```bash
bun run start
```

Typecheck:
```bash
bun run typecheck
```

## Database & Drizzle

Definisikan tabel dan relasi pada `src/db/schema.ts`, lalu jalankan perintah berikut sesuai kebutuhan:

- Generate file migrasi SQL: `bun run db:generate`
- Jalankan migrasi ke database: `bun run db:migrate`
- Push skema langsung saat development: `bun run db:push`
- Validasi konsistensi migrasi: `bun run db:check`
- Buka Drizzle Studio: `bun run db:studio`

## Struktur Folder

```text
├── drizzle.config.ts     # Konfigurasi Drizzle Kit (dialect MySQL)
├── .env.example          # Template environment variables
└── src/
    ├── index.ts          # Entry point server & graceful shutdown
    ├── app.ts            # Konfigurasi instance ElysiaJS
    ├── config/
    │   └── env.ts        # Pembacaan & validasi env
    ├── db/
    │   ├── index.ts      # Pool MySQL (mysql2) & instance Drizzle
    │   └── schema.ts     # Definisi skema tabel Drizzle
    └── routes/
        └── health.ts     # Endpoint pengecekan status server & DB
```

## Endpoint Dasar

- `GET /` — Informasi dasar service (`200 OK`)
- `GET /health` — Pengecekan status server dan koneksi MySQL (`200 OK` jika DB terhubung, `503 Service Unavailable` jika `DATABASE_URL` belum diatur atau MySQL tidak dapat dijangkau)
