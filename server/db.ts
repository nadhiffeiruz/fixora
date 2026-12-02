import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DB_PATH = path.join(DATA_DIR, 'fixora.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('siswa', 'admin')),
      kelas TEXT NOT NULL DEFAULT '',
      status_akun TEXT NOT NULL DEFAULT 'aktif' CHECK(status_akun IN ('aktif', 'nonaktif')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      category_id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      location_id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      report_id TEXT PRIMARY KEY,
      ticket_number TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(uid),
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(category_id),
      location_id TEXT NOT NULL REFERENCES locations(location_id),
      room_detail TEXT NOT NULL,
      description TEXT NOT NULL,
      urgency TEXT NOT NULL CHECK(urgency IN ('Rendah', 'Sedang', 'Tinggi', 'Darurat')),
      image_urls TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL CHECK(status IN (
        'Menunggu Verifikasi',
        'Diverifikasi',
        'Sedang Diproses',
        'Menunggu Konfirmasi',
        'Selesai',
        'Ditolak'
      )),
      admin_response TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_history (
      history_id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES reports(report_id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      changed_by TEXT NOT NULL,
      changed_by_role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      notification_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      target_role TEXT NOT NULL CHECK(target_role IN ('siswa', 'admin')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      report_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      log_id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL REFERENCES users(uid),
      admin_name TEXT NOT NULL,
      action TEXT NOT NULL,
      report_id TEXT,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS anonymous_reveals (
      reveal_id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES reports(report_id) ON DELETE CASCADE,
      admin_id TEXT NOT NULL REFERENCES users(uid),
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id);
    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
    CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_target ON notifications(target_role, user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_history_report_id ON report_history(report_id);
  `);

  seedInitialCatalogs();
}

function seedInitialCatalogs(): void {
  const now = new Date().toISOString();

  const catCount = (db.prepare('SELECT COUNT(*) AS cnt FROM categories').get() as { cnt: number }).cnt;
  if (catCount === 0) {
    const defaultCategories: Array<{ name: string; description: string }> = [
      { name: 'Kerusakan Fasilitas', description: 'Meja, kursi, pintu, jendela, atau perlengkapan umum yang rusak.' },
      { name: 'Kelistrikan', description: 'Lampu mati, stopkontak bermasalah, AC, kipas angin, atau proyektor.' },
      { name: 'Kebersihan Lingkungan', description: 'Sampah menumpuk, saluran air tersumbat, atau area kotor.' },
      { name: 'Infrastruktur Bangunan', description: 'Atap bocor, dinding retak, lantai pecah, atau plafon rusak.' },
      { name: 'Peralatan Kelas', description: 'Papan tulis, spidol, speaker kelas, atau perlengkapan belajar.' },
      { name: 'Keamanan Sekolah', description: 'Pagar rusak, kunci pintu tidak berfungsi, atau potensi bahaya area.' },
      { name: 'Pengaduan Lainnya', description: 'Permasalahan lain di lingkungan sekolah yang membutuhkan tindak lanjut.' },
      { name: 'Aspirasi dan Saran', description: 'Usulan peningkatan fasilitas, layanan, maupun kenyamanan sekolah.' },
    ];

    const insertCat = db.prepare(
      'INSERT INTO categories (category_id, name, description, created_at) VALUES (?, ?, ?, ?)'
    );
    const seedCats = db.transaction(() => {
      for (const item of defaultCategories) {
        insertCat.run(`cat_${crypto.randomUUID().slice(0, 8)}`, item.name, item.description, now);
      }
    });
    seedCats();
  }

  const locCount = (db.prepare('SELECT COUNT(*) AS cnt FROM locations').get() as { cnt: number }).cnt;
  if (locCount === 0) {
    const defaultLocations: Array<{ name: string; description: string }> = [
      { name: 'Ruang Kelas', description: 'Area ruang belajar siswa di seluruh gedung.' },
      { name: 'Laboratorium Komputer', description: 'Ruang praktikum komputer dan jaringan.' },
      { name: 'Perpustakaan', description: 'Ruang baca, koleksi buku, dan area diskusi.' },
      { name: 'Toilet', description: 'Fasilitas sanitasi siswa dan guru.' },
      { name: 'Lapangan', description: 'Lapangan olahraga, upacara, dan area terbuka.' },
      { name: 'Kantin', description: 'Area makan dan kios jajanan sekolah.' },
      { name: 'Koridor', description: 'Selasar penghubung antar ruang dan tangga.' },
      { name: 'Ruang Guru', description: 'Ruang kerja guru, tata usaha, dan staf sekolah.' },
    ];

    const insertLoc = db.prepare(
      'INSERT INTO locations (location_id, name, description, created_at) VALUES (?, ?, ?, ?)'
    );
    const seedLocs = db.transaction(() => {
      for (const item of defaultLocations) {
        insertLoc.run(`loc_${crypto.randomUUID().slice(0, 8)}`, item.name, item.description, now);
      }
    });
    seedLocs();
  }
}
