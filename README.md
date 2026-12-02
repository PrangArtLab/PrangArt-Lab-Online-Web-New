# PrangArt Lab — Music Production Studio

Platform produksi musik tari, aransemen musik non-tari, transkripsi notasi, Ruang Klien terintegrasi, dan Panel **Admin PrangArt Lab** berbasis **React + Vite + Express** dengan persistensi **Firebase / Firestore** serta integrasi **Google Workspace** dan **Gemini AI**.

## Fitur Utama

- **Katalog & Pemesanan Karya**: Kalkulator paket layanan (`Musik Tari`, `Musik Non-Tari`, `Transkripsi Notasi`), persetujuan SPK digital, dan penyusunan sinopsis karya berbantuan Gemini AI (`/api/ai/synopsis`).
- **Ruang Klien Real-Time**: Pelacakan progres produksi, konfirmasi pembayaran DP 50% & Pelunasan 50%, ruang diskusi revisi, serta unduh dokumen resmi (SPK, Invoice, Kuitansi, Data Pemesanan PDF atas nama **Fikri Yassaar Arrazaq**).
- **Panel Admin PrangArt Lab**: Verifikasi pembayaran, pembaruan tahap produksi dan tanggal finishing, rekapitulasi keuangan & PDF/CSV master, pengelolaan katalog tarif, dan data akun klien.
- **Integrasi Google Workspace & WhatsApp** *(Tab `Google Workspace` di Admin PrangArt Lab)*:
  - **Google Spreadsheet**: Pembuatan otomatis spreadsheet master 3 tab (`Proyek & Pesanan`, `Data Klien`, `Rekap Keuangan`) dan sinkronisasi data dari Firestore.
  - **Google Drive**: Pembuatan folder `PrangArt Lab Studio` dan pengarsipan dokumen PDF resmi (Data Pemesanan, SPK, Invoice, Kuitansi, Rekap Studio).
  - **Google Docs**: Pembuatan naskah Brief Produksi & draf SPK langsung ke Google Docs, pratinjau isi dokumen, serta penambahan catatan progres.
  - **Google Slides**: Pembuatan dek presentasi Konsep Karya per proyek dan dek Profil & Katalog Studio otomatis ke Google Slides.
  - **Google Calendar**: Sinkronisasi deadline produksi (`finishingDate`) serta penjadwalan sesi konsultasi klien.
  - **Gmail**: Membaca kotak masuk studio dan mengirim notifikasi email invoice/progres ke klien dengan dialog konfirmasi wajib sebelum pengiriman.
  - **WhatsApp Studio**: Komposer pesan WhatsApp dengan template tagihan/progres/tautan Docs & Slides, normalisasi nomor `62...`, peluncur `wa.me`, dan riwayat tindak lanjut.

## Struktur Proyek Utama

- `src/` — Aplikasi React (halaman publik, Ruang Klien, Admin PrangArt Lab, komponen dokumen PDF, integrasi Google Workspace).
- `server.ts` — Server Express + Vite middleware, health check (`/api/health`), bootstrap katalog (`/api/bootstrap`), dan proxy server-side Gemini AI.
- `firestore.rules` & `firebase-blueprint.json` — Aturan keamanan & skema koleksi Firestore (termasuk perlindungan PII klien & pengaturan khusus admin).
- `.github/workflows/deploy.yml` — Alur CI/CD GitHub Actions (TypeScript typecheck, lint aturan Firestore, build Vite, smoke test server produksi, dan deploy ke Google Cloud Run).

## Variabel Lingkungan (`.env`)

Salin `.env.example` menjadi `.env` saat menjalankan secara lokal (jangan pernah commit `.env`):

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
ADMIN_EMAIL=prangart.lab@gmail.com
ADMIN_PASSWORD=your_admin_password_if_used
```

> Konfigurasi publik Firebase berada pada `firebase-applet-config.json` (project `website-prangart-8ceeb`, database `ai-studio-prangartlabmusic-a2f50491-7f31-46a5-a04a-03b0589b2ed9`) dan `workspace-oauth-config.json`.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Perintah verifikasi sebelum push:

```bash
npm run lint
npx eslint firestore.rules
npm run build
```

## Push ke Repositori GitHub Baru

Repositori Git lokal telah diinisialisasi pada branch `main` dengan commit awal yang bersih. Untuk menghubungkan ke repositori baru Anda di GitHub:

```bash
git remote add origin https://github.com/USERNAME/NAMA-REPO-BARU.git
git branch -M main
git push -u origin main
```

### Deploy ke GitHub Pages (Agar Tidak Blank Page)

Proyek ini menggunakan React + Vite + TypeScript sehingga GitHub Pages tidak dapat menyajikan folder root secara langsung dari branch `main`. Workflow otomatis sudah tersedia pada `.github/workflows/pages.yml` (mengatur `VITE_BASE_PATH` sesuai nama repositori dan menyalin `dist/404.html` untuk SPA routing).

1. Di repositori GitHub Anda, buka **Settings → Pages**.
2. Pada **Build and deployment → Source**, pilih **GitHub Actions** (bukan *Deploy from a branch*).
3. Push ke branch `main` atau jalankan workflow **Deploy to GitHub Pages** secara manual dari tab **Actions**.
4. Tambahkan domain GitHub Pages Anda (misalnya `username.github.io`) ke **Firebase Console → Authentication → Settings → Authorized domains** agar login Google dan Ruang Klien berfungsi normal.

> Catatan: Pada hosting statis GitHub Pages (tanpa backend Express), seluruh fitur Firebase, Google Workspace, WhatsApp gratis (`wa.me`), dan unduh PDF berjalan langsung di browser. Fitur proxy server-side Gemini (`/api/ai/synopsis`) aktif saat dijalankan di server Node.js/Cloud Run.

### Secrets Opsional untuk Auto-Deploy Cloud Run (GitHub Actions)

Workflow `.github/workflows/deploy.yml` menjalankan verifikasi (`lint`, aturan Firestore, `build`, dan smoke test) pada setiap push. Jika ingin menjalankan deploy ke Cloud Run lewat **Actions → CI Verify & Optional Cloud Run Deploy → Run workflow** (centang opsi deploy Cloud Run), tambahkan GitHub Repository Secrets berikut:
- `GCP_PROJECT_ID`
- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_SERVICE_ACCOUNT`
