# FIXORA — Sistem Pelaporan dan Fasilitas Sekolah

> **"Laporkan Masalah, Wujudkan Perubahan."**

FIXORA adalah platform web full-stack untuk pelaporan masalah, kerusakan fasilitas, pengaduan, dan aspirasi siswa di lingkungan sekolah.

## Arsitektur & Penyimpanan Data

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts, React Router
- **Backend**: Express.js + TypeScript (`server.ts`)
- **Database**: SQLite (`better-sqlite3`) tersimpan di `data/fixora.db`
- **Penyimpanan Foto Bukti**: Tersimpan aman di folder lokal `uploads/` dan disajikan melalui `/api/uploads/:filename` dengan validasi MIME (`JPG`, `PNG`, `WEBP`) serta batas ukuran 5 MB per berkas.

## Cara Membuat Akun Administrator Pertama dengan Aman

Pendaftaran publik (`/daftar`) hanya membuat akun dengan peran **Siswa**. Hak akses **Administrator** tidak dapat dipilih melalui pendaftaran biasa.

1. **Melalui Halaman Setup Admin (Pertama Kali)**:
   - Saat sistem belum memiliki akun Administrator sama sekali, buka halaman masuk (`/masuk`) dan pilih tab **Setup Admin**.
   - Isi nama lengkap, alamat email sekolah, dan kata sandi (minimal 8 karakter).
   - Setelah akun admin pertama diaktifkan, formulir setup otomatis terkunci permanen sehingga pihak lain tidak dapat mendaftarkan diri sebagai admin.
2. **Menggunakan Kode Otorisasi (`ADMIN_PASSCODE`)**:
   - Untuk keamanan tambahan sebelum membagikan tautan aplikasi, atur variabel lingkungan `ADMIN_PASSCODE` pada panel **Secrets / Environment Variables**.
   - Apabila `ADMIN_PASSCODE` diatur, formulir **Setup Admin** wajib memasukkan kode otorisasi tersebut dan memverifikasinya di sisi server.
