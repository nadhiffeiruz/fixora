import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, UPLOADS_DIR } from './server/db.ts';

initDatabase();

const JWT_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_PASSCODE = (process.env.ADMIN_PASSCODE || '').trim();

const ALLOWED_URGENCIES = ['Rendah', 'Sedang', 'Tinggi', 'Darurat'] as const;
const ALLOWED_STATUSES = [
  'Menunggu Verifikasi',
  'Diverifikasi',
  'Sedang Diproses',
  'Menunggu Konfirmasi',
  'Selesai',
  'Ditolak',
] as const;

type UserRole = 'siswa' | 'admin';

interface JwtPayload {
  uid: string;
  role: UserRole;
}

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    nama: string;
    email: string;
    role: UserRole;
    kelas: string;
    statusAkun: 'aktif' | 'nonaktif';
    createdAt: string;
  };
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
}

function generateTicketNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomInt(1000, 9999);
  return `FXR-${y}${m}${d}-${suffix}`;
}

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function sanitizeImageUrls(urls: unknown): string[] | null {
  if (!Array.isArray(urls)) return null;
  if (urls.length > 3) return null;
  const cleaned: string[] = [];
  for (const item of urls) {
    if (typeof item !== 'string') return null;
    if (!/^\/api\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(item)) {
      return null;
    }
    cleaned.push(item);
  }
  return cleaned;
}

function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const row = db
      .prepare(
        'SELECT uid, nama, email, role, kelas, status_akun, created_at FROM users WHERE uid = ?'
      )
      .get(decoded.uid) as
      | {
          uid: string;
          nama: string;
          email: string;
          role: UserRole;
          kelas: string;
          status_akun: 'aktif' | 'nonaktif';
          created_at: string;
        }
      | undefined;

    if (!row) {
      res.status(401).json({ error: 'Akun tidak ditemukan. Silakan masuk ulang.' });
      return;
    }
    if (row.status_akun !== 'aktif') {
      res.status(403).json({
        error: 'Akun Anda sedang dinonaktifkan oleh administrator sekolah.',
      });
      return;
    }
    req.user = {
      uid: row.uid,
      nama: row.nama,
      email: row.email,
      role: row.role,
      kelas: row.kelas,
      statusAkun: row.status_akun,
      createdAt: row.created_at,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sesi berakhir atau tidak valid. Silakan masuk kembali.' });
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus untuk Administrator.' });
    return;
  }
  next();
}

function logAdminActivity(
  adminId: string,
  adminName: string,
  action: string,
  description: string,
  reportId: string | null = null
): void {
  db.prepare(
    'INSERT INTO activity_logs (log_id, admin_id, admin_name, action, report_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(generateId('log'), adminId, adminName, action, reportId, description, new Date().toISOString());
}

function createNotification(
  userId: string,
  targetRole: 'siswa' | 'admin',
  title: string,
  message: string,
  reportId: string | null = null
): void {
  db.prepare(
    'INSERT INTO notifications (notification_id, user_id, target_role, title, message, report_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
  ).run(generateId('ntf'), userId, targetRole, title, message, reportId, new Date().toISOString());
}

// Multer storage config for evidence photos
const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const ext = extMap[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Format file harus berupa JPG, PNG, atau WEBP.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health & bootstrap check
  app.get('/api/health', (_req, res) => {
    try {
      const adminRow = db
        .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
        .get() as { cnt: number };
      res.json({
        ok: true,
        db: 'connected',
        hasAdmin: adminRow.cnt > 0,
        requiresPasscode: ADMIN_PASSCODE.length > 0,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Koneksi database gagal.' });
    }
  });

  // Auth: Register Siswa (strictly role = 'siswa')
  app.post('/api/auth/register', async (req, res) => {
    const { nama, email, password, kelas } = req.body ?? {};
    if (
      typeof nama !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof kelas !== 'string'
    ) {
      res.status(400).json({ error: 'Semua kolom wajib diisi dengan format yang benar.' });
      return;
    }

    const cleanNama = nama.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanKelas = kelas.trim();

    if (cleanNama.length < 2 || cleanNama.length > 80) {
      res.status(400).json({ error: 'Nama lengkap harus antara 2 hingga 80 karakter.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (cleanKelas.length < 2 || cleanKelas.length > 40) {
      res.status(400).json({ error: 'Kelas harus diisi (contoh: XI IPA 2).' });
      return;
    }

    const existing = db.prepare('SELECT uid FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
      return;
    }

    const uid = generateId('usr');
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = new Date().toISOString();

    db.prepare(
      "INSERT INTO users (uid, nama, email, password_hash, role, kelas, status_akun, created_at) VALUES (?, ?, ?, ?, 'siswa', ?, 'aktif', ?)"
    ).run(uid, cleanNama, cleanEmail, passwordHash, cleanKelas, createdAt);

    const token = signToken({ uid, role: 'siswa' });
    res.status(201).json({
      token,
      user: {
        uid,
        nama: cleanNama,
        email: cleanEmail,
        role: 'siswa',
        kelas: cleanKelas,
        statusAkun: 'aktif',
        createdAt,
      },
    });
  });

  // Auth: First-run Admin Bootstrap (locks automatically once an admin exists)
  app.post('/api/auth/bootstrap-admin', async (req, res) => {
    const { nama, email, password, passcode } = req.body ?? {};
    if (typeof nama !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Nama, email, dan kata sandi wajib diisi.' });
      return;
    }

    const cleanNama = nama.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanNama.length < 2 || cleanNama.length > 80) {
      res.status(400).json({ error: 'Nama lengkap harus antara 2 hingga 80 karakter.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }
    if (password.length < 8 || password.length > 100) {
      res.status(400).json({ error: 'Kata sandi admin minimal 8 karakter.' });
      return;
    }

    if (ADMIN_PASSCODE.length > 0) {
      if (typeof passcode !== 'string' || !safeEqualString(passcode.trim(), ADMIN_PASSCODE)) {
        res.status(403).json({ error: 'Kode otorisasi admin tidak sesuai.' });
        return;
      }
    }

    const existingEmail = db.prepare('SELECT uid FROM users WHERE email = ?').get(cleanEmail);
    if (existingEmail) {
      res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const uid = generateId('adm');
    const createdAt = new Date().toISOString();

    const claimTx = db.transaction(() => {
      const adminCount = (
        db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get() as { cnt: number }
      ).cnt;
      if (adminCount > 0) {
        return false;
      }
      db.prepare(
        "INSERT INTO users (uid, nama, email, password_hash, role, kelas, status_akun, created_at) VALUES (?, ?, ?, ?, 'admin', 'Administrator Sekolah', 'aktif', ?)"
      ).run(uid, cleanNama, cleanEmail, passwordHash, createdAt);
      return true;
    });

    const claimed = claimTx();
    if (!claimed) {
      res.status(409).json({
        error: 'Akun admin utama sudah pernah diaktivasi. Silakan masuk melalui formulir login.',
      });
      return;
    }

    const token = signToken({ uid, role: 'admin' });
    res.status(201).json({
      token,
      user: {
        uid,
        nama: cleanNama,
        email: cleanEmail,
        role: 'admin',
        kelas: 'Administrator Sekolah',
        statusAkun: 'aktif',
        createdAt,
      },
    });
  });

  // Auth: Login
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const row = db
      .prepare(
        'SELECT uid, nama, email, password_hash, role, kelas, status_akun, created_at FROM users WHERE email = ?'
      )
      .get(cleanEmail) as
      | {
          uid: string;
          nama: string;
          email: string;
          password_hash: string;
          role: UserRole;
          kelas: string;
          status_akun: 'aktif' | 'nonaktif';
          created_at: string;
        }
      | undefined;

    if (!row) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    if (row.status_akun !== 'aktif') {
      res.status(403).json({
        error: 'Akun Anda sedang dinonaktifkan. Hubungi administrator sekolah.',
      });
      return;
    }

    const token = signToken({ uid: row.uid, role: row.role });
    res.json({
      token,
      user: {
        uid: row.uid,
        nama: row.nama,
        email: row.email,
        role: row.role,
        kelas: row.kelas,
        statusAkun: row.status_akun,
        createdAt: row.created_at,
      },
    });
  });

  // Auth: Current user
  app.get('/api/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // Auth: Update profile
  app.patch('/api/auth/profile', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { nama, kelas } = req.body ?? {};
    if (typeof nama !== 'string' || nama.trim().length < 2 || nama.trim().length > 80) {
      res.status(400).json({ error: 'Nama lengkap harus antara 2 hingga 80 karakter.' });
      return;
    }
    const cleanNama = nama.trim();
    const cleanKelas =
      user.role === 'siswa'
        ? typeof kelas === 'string' && kelas.trim().length >= 2 && kelas.trim().length <= 40
          ? kelas.trim()
          : null
        : user.kelas;

    if (cleanKelas === null) {
      res.status(400).json({ error: 'Kelas wajib diisi (2-40 karakter).' });
      return;
    }

    db.prepare('UPDATE users SET nama = ?, kelas = ? WHERE uid = ?').run(
      cleanNama,
      cleanKelas,
      user.uid
    );
    res.json({
      user: {
        ...user,
        nama: cleanNama,
        kelas: cleanKelas,
      },
    });
  });

  // Categories CRUD
  app.get('/api/categories', authenticate, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.category_id AS categoryId, c.name, c.description, c.created_at AS createdAt,
                COUNT(r.report_id) AS usageCount
         FROM categories c
         LEFT JOIN reports r ON r.category_id = c.category_id
         GROUP BY c.category_id
         ORDER BY c.name ASC`
      )
      .all();
    res.json({ items: rows });
  });

  app.post('/api/categories', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { name, description } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      res.status(400).json({ error: 'Nama kategori harus antara 2 hingga 60 karakter.' });
      return;
    }
    const cleanName = name.trim();
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 200) : '';
    const dup = db
      .prepare('SELECT category_id FROM categories WHERE LOWER(name) = LOWER(?)')
      .get(cleanName);
    if (dup) {
      res.status(409).json({ error: 'Kategori dengan nama tersebut sudah ada.' });
      return;
    }

    const id = generateId('cat');
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO categories (category_id, name, description, created_at) VALUES (?, ?, ?, ?)'
    ).run(id, cleanName, cleanDesc, now);

    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Tambah Kategori',
      `Menambahkan kategori "${cleanName}"`
    );

    res.status(201).json({
      item: { categoryId: id, name: cleanName, description: cleanDesc, createdAt: now, usageCount: 0 },
    });
  });

  app.patch('/api/categories/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { name, description } = req.body ?? {};
    const existing = db
      .prepare('SELECT category_id, name FROM categories WHERE category_id = ?')
      .get(id) as { category_id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      res.status(400).json({ error: 'Nama kategori harus antara 2 hingga 60 karakter.' });
      return;
    }
    const cleanName = name.trim();
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 200) : '';

    const dup = db
      .prepare('SELECT category_id FROM categories WHERE LOWER(name) = LOWER(?) AND category_id != ?')
      .get(cleanName, id);
    if (dup) {
      res.status(409).json({ error: 'Kategori lain dengan nama tersebut sudah ada.' });
      return;
    }

    db.prepare('UPDATE categories SET name = ?, description = ? WHERE category_id = ?').run(
      cleanName,
      cleanDesc,
      id
    );
    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Ubah Kategori',
      `Mengubah kategori "${existing.name}" menjadi "${cleanName}"`
    );
    res.json({ ok: true });
  });

  app.delete('/api/categories/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { reassignTo } = req.body ?? {};
    const existing = db
      .prepare('SELECT category_id, name FROM categories WHERE category_id = ?')
      .get(id) as { category_id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }

    const usage = (
      db.prepare('SELECT COUNT(*) AS cnt FROM reports WHERE category_id = ?').get(id) as { cnt: number }
    ).cnt;

    if (usage > 0) {
      if (typeof reassignTo !== 'string' || reassignTo === id) {
        res.status(409).json({
          error: `Kategori "${existing.name}" masih digunakan oleh ${usage} laporan. Pilih kategori pengganti sebelum menghapus.`,
          usageCount: usage,
        });
        return;
      }
      const target = db
        .prepare('SELECT category_id, name FROM categories WHERE category_id = ?')
        .get(reassignTo) as { category_id: string; name: string } | undefined;
      if (!target) {
        res.status(400).json({ error: 'Kategori pengganti tidak valid.' });
        return;
      }

      const tx = db.transaction(() => {
        db.prepare('UPDATE reports SET category_id = ? WHERE category_id = ?').run(reassignTo, id);
        db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);
      });
      tx();

      logAdminActivity(
        req.user!.uid,
        req.user!.nama,
        'Hapus Kategori',
        `Menghapus kategori "${existing.name}" dan memindahkan ${usage} laporan ke "${target.name}"`
      );
      res.json({ ok: true });
      return;
    }

    db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);
    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Hapus Kategori',
      `Menghapus kategori "${existing.name}"`
    );
    res.json({ ok: true });
  });

  // Locations CRUD
  app.get('/api/locations', authenticate, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT l.location_id AS locationId, l.name, l.description, l.created_at AS createdAt,
                COUNT(r.report_id) AS usageCount
         FROM locations l
         LEFT JOIN reports r ON r.location_id = l.location_id
         GROUP BY l.location_id
         ORDER BY l.name ASC`
      )
      .all();
    res.json({ items: rows });
  });

  app.post('/api/locations', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { name, description } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      res.status(400).json({ error: 'Nama lokasi harus antara 2 hingga 60 karakter.' });
      return;
    }
    const cleanName = name.trim();
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 200) : '';
    const dup = db
      .prepare('SELECT location_id FROM locations WHERE LOWER(name) = LOWER(?)')
      .get(cleanName);
    if (dup) {
      res.status(409).json({ error: 'Lokasi dengan nama tersebut sudah ada.' });
      return;
    }

    const id = generateId('loc');
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO locations (location_id, name, description, created_at) VALUES (?, ?, ?, ?)'
    ).run(id, cleanName, cleanDesc, now);

    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Tambah Lokasi',
      `Menambahkan lokasi "${cleanName}"`
    );

    res.status(201).json({
      item: { locationId: id, name: cleanName, description: cleanDesc, createdAt: now, usageCount: 0 },
    });
  });

  app.patch('/api/locations/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { name, description } = req.body ?? {};
    const existing = db
      .prepare('SELECT location_id, name FROM locations WHERE location_id = ?')
      .get(id) as { location_id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Lokasi tidak ditemukan.' });
      return;
    }
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      res.status(400).json({ error: 'Nama lokasi harus antara 2 hingga 60 karakter.' });
      return;
    }
    const cleanName = name.trim();
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 200) : '';

    const dup = db
      .prepare('SELECT location_id FROM locations WHERE LOWER(name) = LOWER(?) AND location_id != ?')
      .get(cleanName, id);
    if (dup) {
      res.status(409).json({ error: 'Lokasi lain dengan nama tersebut sudah ada.' });
      return;
    }

    db.prepare('UPDATE locations SET name = ?, description = ? WHERE location_id = ?').run(
      cleanName,
      cleanDesc,
      id
    );
    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Ubah Lokasi',
      `Mengubah lokasi "${existing.name}" menjadi "${cleanName}"`
    );
    res.json({ ok: true });
  });

  app.delete('/api/locations/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { reassignTo } = req.body ?? {};
    const existing = db
      .prepare('SELECT location_id, name FROM locations WHERE location_id = ?')
      .get(id) as { location_id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Lokasi tidak ditemukan.' });
      return;
    }

    const usage = (
      db.prepare('SELECT COUNT(*) AS cnt FROM reports WHERE location_id = ?').get(id) as { cnt: number }
    ).cnt;

    if (usage > 0) {
      if (typeof reassignTo !== 'string' || reassignTo === id) {
        res.status(409).json({
          error: `Lokasi "${existing.name}" masih digunakan oleh ${usage} laporan. Pilih lokasi pengganti sebelum menghapus.`,
          usageCount: usage,
        });
        return;
      }
      const target = db
        .prepare('SELECT location_id, name FROM locations WHERE location_id = ?')
        .get(reassignTo) as { location_id: string; name: string } | undefined;
      if (!target) {
        res.status(400).json({ error: 'Lokasi pengganti tidak valid.' });
        return;
      }

      const tx = db.transaction(() => {
        db.prepare('UPDATE reports SET location_id = ? WHERE location_id = ?').run(reassignTo, id);
        db.prepare('DELETE FROM locations WHERE location_id = ?').run(id);
      });
      tx();

      logAdminActivity(
        req.user!.uid,
        req.user!.nama,
        'Hapus Lokasi',
        `Menghapus lokasi "${existing.name}" dan memindahkan ${usage} laporan ke "${target.name}"`
      );
      res.json({ ok: true });
      return;
    }

    db.prepare('DELETE FROM locations WHERE location_id = ?').run(id);
    logAdminActivity(
      req.user!.uid,
      req.user!.nama,
      'Hapus Lokasi',
      `Menghapus lokasi "${existing.name}"`
    );
    res.json({ ok: true });
  });

  // Upload endpoint
  app.post('/api/uploads', authenticate, (req: AuthenticatedRequest, res) => {
    uploadMiddleware.array('photos', 3)(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'Ukuran setiap foto maksimal 5 MB.' });
            return;
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            res.status(400).json({ error: 'Maksimal 3 foto bukti per laporan.' });
            return;
          }
        }
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengunggah foto.' });
        return;
      }
      const files = (req.files as Express.Multer.File[]) || [];
      const urls = files.map((f) => `/api/uploads/${f.filename}`);
      res.status(201).json({ urls });
    });
  });

  // Safe image serving with path confinement
  app.get('/api/uploads/:filename', (req, res) => {
    const { filename } = req.params;
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Akses file ditolak.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Foto tidak ditemukan.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Dashboard Stats (Siswa & Admin)
  app.get('/api/reports/stats', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    if (user.role === 'siswa') {
      const counts = db
        .prepare(
          `SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status IN ('Menunggu Verifikasi', 'Diverifikasi') THEN 1 ELSE 0 END) AS menunggu,
            SUM(CASE WHEN status IN ('Sedang Diproses', 'Menunggu Konfirmasi') THEN 1 ELSE 0 END) AS diproses,
            SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END) AS selesai,
            SUM(CASE WHEN status = 'Ditolak' THEN 1 ELSE 0 END) AS ditolak
           FROM reports
           WHERE user_id = ?`
        )
        .get(user.uid) as {
        total: number;
        menunggu: number | null;
        diproses: number | null;
        selesai: number | null;
        ditolak: number | null;
      };

      const byMonth = db
        .prepare(
          `SELECT strftime('%Y-%m', created_at) AS bulan,
                  COUNT(*) AS total,
                  SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END) AS selesai
           FROM reports
           WHERE user_id = ?
           GROUP BY strftime('%Y-%m', created_at)
           ORDER BY bulan ASC
           LIMIT 6`
        )
        .all(user.uid);

      res.json({
        role: 'siswa',
        summary: {
          total: counts.total || 0,
          menunggu: counts.menunggu || 0,
          diproses: counts.diproses || 0,
          selesai: counts.selesai || 0,
          ditolak: counts.ditolak || 0,
        },
        byMonth,
      });
      return;
    }

    // Admin stats
    const counts = db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) AS baru,
          SUM(CASE WHEN status = 'Menunggu Verifikasi' THEN 1 ELSE 0 END) AS menungguVerifikasi,
          SUM(CASE WHEN status IN ('Diverifikasi', 'Sedang Diproses', 'Menunggu Konfirmasi') THEN 1 ELSE 0 END) AS sedangDiproses,
          SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END) AS selesai,
          SUM(CASE WHEN status = 'Ditolak' THEN 1 ELSE 0 END) AS ditolak
         FROM reports`
      )
      .get() as Record<string, number | null>;

    const byMonth = db
      .prepare(
        `SELECT strftime('%Y-%m', created_at) AS bulan,
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END) AS selesai
         FROM reports
         GROUP BY strftime('%Y-%m', created_at)
         ORDER BY bulan ASC
         LIMIT 6`
      )
      .all();

    const byCategory = db
      .prepare(
        `SELECT c.name AS name, COUNT(r.report_id) AS total
         FROM categories c
         LEFT JOIN reports r ON r.category_id = c.category_id
         GROUP BY c.category_id
         ORDER BY total DESC`
      )
      .all();

    const byStatus = db
      .prepare(
        `SELECT status AS name, COUNT(*) AS total
         FROM reports
         GROUP BY status`
      )
      .all();

    const highUrgencyRaw = db
      .prepare(
        `SELECT r.report_id AS reportId, r.ticket_number AS ticketNumber, r.title, r.urgency, r.status,
                r.is_anonymous AS isAnonymous, r.created_at AS createdAt,
                c.name AS categoryName, l.name AS locationName, u.nama AS userName
         FROM reports r
         JOIN categories c ON c.category_id = r.category_id
         JOIN locations l ON l.location_id = r.location_id
         JOIN users u ON u.uid = r.user_id
         WHERE r.urgency IN ('Tinggi', 'Darurat') AND r.status NOT IN ('Selesai', 'Ditolak')
         ORDER BY CASE r.urgency WHEN 'Darurat' THEN 1 ELSE 2 END, r.created_at DESC
         LIMIT 5`
      )
      .all() as Array<Record<string, unknown>>;

    const recentReportsRaw = db
      .prepare(
        `SELECT r.report_id AS reportId, r.ticket_number AS ticketNumber, r.title, r.urgency, r.status,
                r.is_anonymous AS isAnonymous, r.created_at AS createdAt,
                c.name AS categoryName, l.name AS locationName, u.nama AS userName
         FROM reports r
         JOIN categories c ON c.category_id = r.category_id
         JOIN locations l ON l.location_id = r.location_id
         JOIN users u ON u.uid = r.user_id
         ORDER BY r.created_at DESC
         LIMIT 6`
      )
      .all() as Array<Record<string, unknown>>;

    const maskReporter = (row: Record<string, unknown>) => ({
      reportId: row.reportId,
      ticketNumber: row.ticketNumber,
      title: row.title,
      urgency: row.urgency,
      status: row.status,
      isAnonymous: Boolean(row.isAnonymous),
      createdAt: row.createdAt,
      categoryName: row.categoryName,
      locationName: row.locationName,
      reporterName: row.isAnonymous ? 'Pelapor Anonim' : row.userName,
    });

    const recentLogs = db
      .prepare(
        `SELECT log_id AS logId, admin_name AS adminName, action, report_id AS reportId, description, created_at AS createdAt
         FROM activity_logs
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all();

    res.json({
      role: 'admin',
      summary: {
        total: counts.total || 0,
        baru: counts.baru || 0,
        menungguVerifikasi: counts.menungguVerifikasi || 0,
        sedangDiproses: counts.sedangDiproses || 0,
        selesai: counts.selesai || 0,
        ditolak: counts.ditolak || 0,
      },
      byMonth,
      byCategory,
      byStatus,
      highUrgencyReports: highUrgencyRaw.map(maskReporter),
      recentReports: recentReportsRaw.map(maskReporter),
      recentLogs,
    });
  });

  // List reports (Siswa: own only, Admin: all with anonymous masking)
  app.get('/api/reports', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : '';
    const urgency = typeof req.query.urgency === 'string' ? req.query.urgency.trim() : '';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : '';
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'newest';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (user.role === 'siswa') {
      conditions.push('r.user_id = ?');
      params.push(user.uid);
    }

    if (search) {
      if (user.role === 'admin') {
        conditions.push(
          '(r.title LIKE ? OR r.ticket_number LIKE ? OR r.room_detail LIKE ? OR (r.is_anonymous = 0 AND u.nama LIKE ?))'
        );
        const like = `%${search}%`;
        params.push(like, like, like, like);
      } else {
        conditions.push('(r.title LIKE ? OR r.ticket_number LIKE ? OR r.room_detail LIKE ?)');
        const like = `%${search}%`;
        params.push(like, like, like);
      }
    }

    if (status && (ALLOWED_STATUSES as readonly string[]).includes(status)) {
      conditions.push('r.status = ?');
      params.push(status);
    }

    if (categoryId) {
      conditions.push('r.category_id = ?');
      params.push(categoryId);
    }

    if (urgency && (ALLOWED_URGENCIES as readonly string[]).includes(urgency)) {
      conditions.push('r.urgency = ?');
      params.push(urgency);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      conditions.push('date(r.created_at) >= date(?)');
      params.push(dateFrom);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      conditions.push('date(r.created_at) <= date(?)');
      params.push(dateTo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderClause = 'ORDER BY r.created_at DESC';
    if (sortBy === 'oldest') {
      orderClause = 'ORDER BY r.created_at ASC';
    } else if (sortBy === 'urgency') {
      orderClause =
        "ORDER BY CASE r.urgency WHEN 'Darurat' THEN 1 WHEN 'Tinggi' THEN 2 WHEN 'Sedang' THEN 3 ELSE 4 END, r.created_at DESC";
    }

    const countRow = db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM reports r
         JOIN users u ON u.uid = r.user_id
         ${whereClause}`
      )
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT r.report_id AS reportId, r.ticket_number AS ticketNumber, r.user_id AS userId,
                r.is_anonymous AS isAnonymous, r.title, r.category_id AS categoryId,
                r.location_id AS locationId, r.room_detail AS roomDetail, r.description,
                r.urgency, r.image_urls AS imageUrls, r.status,
                r.admin_response AS adminResponse, r.rejection_reason AS rejectionReason,
                r.created_at AS createdAt, r.updated_at AS updatedAt,
                c.name AS categoryName, l.name AS locationName,
                u.nama AS userName, u.kelas AS userKelas
         FROM reports r
         JOIN categories c ON c.category_id = r.category_id
         JOIN locations l ON l.location_id = r.location_id
         JOIN users u ON u.uid = r.user_id
         ${whereClause}
         ${orderClause}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const items = rows.map((row) => {
      const isAnon = Boolean(row.isAnonymous);
      const maskForAdmin = user.role === 'admin' && isAnon;
      return {
        reportId: row.reportId,
        ticketNumber: row.ticketNumber,
        userId: maskForAdmin ? null : row.userId,
        isAnonymous: isAnon,
        title: row.title,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        locationId: row.locationId,
        locationName: row.locationName,
        roomDetail: row.roomDetail,
        description: row.description,
        urgency: row.urgency,
        imageUrls: JSON.parse(String(row.imageUrls || '[]')),
        status: row.status,
        adminResponse: row.adminResponse,
        rejectionReason: row.rejectionReason,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        reporterName: maskForAdmin ? 'Pelapor Anonim' : row.userName,
        reporterKelas: maskForAdmin ? null : row.userKelas,
      };
    });

    res.json({
      items,
      total: countRow.total,
      page,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    });
  });

  // Get single report detail
  app.get('/api/reports/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;

    const row = db
      .prepare(
        `SELECT r.report_id AS reportId, r.ticket_number AS ticketNumber, r.user_id AS userId,
                r.is_anonymous AS isAnonymous, r.title, r.category_id AS categoryId,
                r.location_id AS locationId, r.room_detail AS roomDetail, r.description,
                r.urgency, r.image_urls AS imageUrls, r.status,
                r.admin_response AS adminResponse, r.rejection_reason AS rejectionReason,
                r.created_at AS createdAt, r.updated_at AS updatedAt,
                c.name AS categoryName, l.name AS locationName,
                u.nama AS userName, u.kelas AS userKelas, u.email AS userEmail
         FROM reports r
         JOIN categories c ON c.category_id = r.category_id
         JOIN locations l ON l.location_id = r.location_id
         JOIN users u ON u.uid = r.user_id
         WHERE r.report_id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    if (user.role === 'siswa' && row.userId !== user.uid) {
      res.status(403).json({ error: 'Anda tidak memiliki izin untuk melihat laporan ini.' });
      return;
    }

    const history = db
      .prepare(
        `SELECT history_id AS historyId, status, note, changed_by AS changedBy,
                changed_by_role AS changedByRole, created_at AS createdAt
         FROM report_history
         WHERE report_id = ?
         ORDER BY created_at ASC`
      )
      .all(id);

    const isAnon = Boolean(row.isAnonymous);
    const maskForAdmin = user.role === 'admin' && isAnon;

    let revealInfo: { reason: string; createdAt: string; nama: string; kelas: string; email: string } | null = null;
    if (user.role === 'admin' && isAnon) {
      const revealRow = db
        .prepare(
          'SELECT reason, created_at AS createdAt FROM anonymous_reveals WHERE report_id = ? ORDER BY created_at DESC LIMIT 1'
        )
        .get(id) as { reason: string; createdAt: string } | undefined;
      if (revealRow) {
        revealInfo = {
          reason: revealRow.reason,
          createdAt: revealRow.createdAt,
          nama: String(row.userName),
          kelas: String(row.userKelas),
          email: String(row.userEmail),
        };
      }
    }

    res.json({
      item: {
        reportId: row.reportId,
        ticketNumber: row.ticketNumber,
        userId: maskForAdmin ? null : row.userId,
        isAnonymous: isAnon,
        title: row.title,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        locationId: row.locationId,
        locationName: row.locationName,
        roomDetail: row.roomDetail,
        description: row.description,
        urgency: row.urgency,
        imageUrls: JSON.parse(String(row.imageUrls || '[]')),
        status: row.status,
        adminResponse: row.adminResponse,
        rejectionReason: row.rejectionReason,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        reporterName: maskForAdmin ? 'Pelapor Anonim' : row.userName,
        reporterKelas: maskForAdmin ? null : row.userKelas,
        revealInfo,
      },
      history,
    });
  });

  // Create new report
  app.post('/api/reports', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const {
      title,
      categoryId,
      locationId,
      roomDetail,
      description,
      urgency,
      imageUrls,
      isAnonymous,
    } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      typeof categoryId !== 'string' ||
      typeof locationId !== 'string' ||
      typeof roomDetail !== 'string' ||
      typeof description !== 'string' ||
      typeof urgency !== 'string'
    ) {
      res.status(400).json({ error: 'Seluruh kolom wajib harus diisi.' });
      return;
    }

    const cleanTitle = title.trim();
    const cleanRoom = roomDetail.trim();
    const cleanDesc = description.trim();

    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      res.status(400).json({ error: 'Judul laporan harus antara 5 hingga 150 karakter.' });
      return;
    }
    if (cleanRoom.length < 2 || cleanRoom.length > 100) {
      res.status(400).json({ error: 'Ruangan atau area sekolah harus diisi (2-100 karakter).' });
      return;
    }
    if (cleanDesc.length < 15 || cleanDesc.length > 2000) {
      res.status(400).json({ error: 'Deskripsi permasalahan minimal 15 karakter.' });
      return;
    }
    if (!(ALLOWED_URGENCIES as readonly string[]).includes(urgency)) {
      res.status(400).json({ error: 'Tingkat urgensi tidak valid.' });
      return;
    }

    const validCat = db
      .prepare('SELECT category_id, name FROM categories WHERE category_id = ?')
      .get(categoryId) as { category_id: string; name: string } | undefined;
    if (!validCat) {
      res.status(400).json({ error: 'Kategori yang dipilih tidak ditemukan.' });
      return;
    }

    const validLoc = db
      .prepare('SELECT location_id, name FROM locations WHERE location_id = ?')
      .get(locationId) as { location_id: string; name: string } | undefined;
    if (!validLoc) {
      res.status(400).json({ error: 'Lokasi yang dipilih tidak ditemukan.' });
      return;
    }

    const safeUrls = sanitizeImageUrls(imageUrls ?? []);
    if (safeUrls === null) {
      res.status(400).json({ error: 'Daftar URL foto bukti tidak valid (maksimal 3 foto).' });
      return;
    }

    const reportId = generateId('rep');
    let ticketNumber = generateTicketNumber();
    while (db.prepare('SELECT 1 FROM reports WHERE ticket_number = ?').get(ticketNumber)) {
      ticketNumber = generateTicketNumber();
    }
    const now = new Date().toISOString();
    const anonFlag = isAnonymous ? 1 : 0;

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO reports (
          report_id, ticket_number, user_id, is_anonymous, title,
          category_id, location_id, room_detail, description, urgency,
          image_urls, status, admin_response, rejection_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Verifikasi', '', '', ?, ?)`
      ).run(
        reportId,
        ticketNumber,
        user.uid,
        anonFlag,
        cleanTitle,
        categoryId,
        locationId,
        cleanRoom,
        cleanDesc,
        urgency,
        JSON.stringify(safeUrls),
        now,
        now
      );

      db.prepare(
        `INSERT INTO report_history (history_id, report_id, status, note, changed_by, changed_by_role, created_at)
         VALUES (?, ?, 'Menunggu Verifikasi', ?, ?, ?, ?)`
      ).run(
        generateId('his'),
        reportId,
        'Laporan dikirim dan menunggu verifikasi oleh admin sekolah.',
        anonFlag ? 'Pelapor Anonim' : user.nama,
        user.role,
        now
      );

      createNotification(
        user.uid,
        'siswa',
        'Laporan Berhasil Dikirim',
        `Laporan "${cleanTitle}" dengan nomor tiket ${ticketNumber} telah diterima sistem.`,
        reportId
      );

      const isHigh = urgency === 'Tinggi' || urgency === 'Darurat';
      createNotification(
        'ALL_ADMINS',
        'admin',
        isHigh ? `Laporan Urgensi ${urgency}: ${ticketNumber}` : `Laporan Baru: ${ticketNumber}`,
        `Laporan "${cleanTitle}" di ${validLoc.name} (${cleanRoom}) membutuhkan verifikasi.`,
        reportId
      );
    });

    tx();

    res.status(201).json({
      reportId,
      ticketNumber,
    });
  });

  // Update report (Siswa only, while 'Menunggu Verifikasi')
  app.patch('/api/reports/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;
    const existing = db
      .prepare('SELECT report_id, user_id, status, is_anonymous FROM reports WHERE report_id = ?')
      .get(id) as
      | { report_id: string; user_id: string; status: string; is_anonymous: number }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    if (existing.user_id !== user.uid) {
      res.status(403).json({ error: 'Anda tidak berhak mengubah laporan ini.' });
      return;
    }
    if (existing.status !== 'Menunggu Verifikasi') {
      res.status(400).json({
        error: 'Laporan yang sudah diverifikasi atau diproses tidak dapat diubah lagi.',
      });
      return;
    }

    const {
      title,
      categoryId,
      locationId,
      roomDetail,
      description,
      urgency,
      imageUrls,
      isAnonymous,
    } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      typeof categoryId !== 'string' ||
      typeof locationId !== 'string' ||
      typeof roomDetail !== 'string' ||
      typeof description !== 'string' ||
      typeof urgency !== 'string'
    ) {
      res.status(400).json({ error: 'Seluruh kolom wajib harus diisi.' });
      return;
    }

    const cleanTitle = title.trim();
    const cleanRoom = roomDetail.trim();
    const cleanDesc = description.trim();
    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      res.status(400).json({ error: 'Judul laporan harus antara 5 hingga 150 karakter.' });
      return;
    }
    if (cleanRoom.length < 2 || cleanRoom.length > 100) {
      res.status(400).json({ error: 'Ruangan atau area sekolah harus diisi (2-100 karakter).' });
      return;
    }
    if (cleanDesc.length < 15 || cleanDesc.length > 2000) {
      res.status(400).json({ error: 'Deskripsi permasalahan minimal 15 karakter.' });
      return;
    }
    if (!(ALLOWED_URGENCIES as readonly string[]).includes(urgency)) {
      res.status(400).json({ error: 'Tingkat urgensi tidak valid.' });
      return;
    }
    if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(categoryId)) {
      res.status(400).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    if (!db.prepare('SELECT 1 FROM locations WHERE location_id = ?').get(locationId)) {
      res.status(400).json({ error: 'Lokasi tidak ditemukan.' });
      return;
    }

    const safeUrls = sanitizeImageUrls(imageUrls ?? []);
    if (safeUrls === null) {
      res.status(400).json({ error: 'Daftar URL foto bukti tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    const anonFlag = isAnonymous ? 1 : 0;

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE reports
         SET title = ?, category_id = ?, location_id = ?, room_detail = ?,
             description = ?, urgency = ?, image_urls = ?, is_anonymous = ?, updated_at = ?
         WHERE report_id = ?`
      ).run(
        cleanTitle,
        categoryId,
        locationId,
        cleanRoom,
        cleanDesc,
        urgency,
        JSON.stringify(safeUrls),
        anonFlag,
        now,
        id
      );

      db.prepare(
        `INSERT INTO report_history (history_id, report_id, status, note, changed_by, changed_by_role, created_at)
         VALUES (?, ?, 'Menunggu Verifikasi', ?, ?, ?, ?)`
      ).run(
        generateId('his'),
        id,
        'Detail laporan diperbarui oleh pelapor sebelum verifikasi.',
        anonFlag ? 'Pelapor Anonim' : user.nama,
        user.role,
        now
      );
    });
    tx();

    res.json({ ok: true });
  });

  // Delete / Cancel report
  app.delete('/api/reports/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;
    const existing = db
      .prepare('SELECT report_id, ticket_number, user_id, status, title FROM reports WHERE report_id = ?')
      .get(id) as
      | { report_id: string; ticket_number: string; user_id: string; status: string; title: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    if (user.role === 'siswa') {
      if (existing.user_id !== user.uid) {
        res.status(403).json({ error: 'Anda tidak berhak membatalkan laporan ini.' });
        return;
      }
      if (existing.status !== 'Menunggu Verifikasi') {
        res.status(400).json({
          error: 'Laporan yang sudah diverifikasi tidak dapat dibatalkan.',
        });
        return;
      }
      db.prepare('DELETE FROM reports WHERE report_id = ?').run(id);
      res.json({ ok: true });
      return;
    }

    // Admin deleting invalid report must provide reason
    const { reason } = req.body ?? {};
    if (typeof reason !== 'string' || reason.trim().length < 5) {
      res.status(400).json({ error: 'Alasan penghapusan laporan tidak valid wajib diisi (min 5 karakter).' });
      return;
    }
    const cleanReason = reason.trim().slice(0, 500);

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM reports WHERE report_id = ?').run(id);
      createNotification(
        existing.user_id,
        'siswa',
        `Laporan ${existing.ticket_number} Dihapus`,
        `Laporan "${existing.title}" dihapus karena tidak valid. Alasan: ${cleanReason}`,
        null
      );
      logAdminActivity(
        user.uid,
        user.nama,
        'Hapus Laporan Tidak Valid',
        `Menghapus laporan ${existing.ticket_number} ("${existing.title}") dengan alasan: ${cleanReason}`,
        null
      );
    });
    tx();

    res.json({ ok: true });
  });

  // Admin: Update status & optional response
  app.patch('/api/reports/:id/status', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;
    const { status, adminResponse, rejectionReason } = req.body ?? {};

    if (typeof status !== 'string' || !(ALLOWED_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({ error: 'Status laporan tidak valid.' });
      return;
    }

    const existing = db
      .prepare('SELECT report_id, ticket_number, user_id, title, status, admin_response FROM reports WHERE report_id = ?')
      .get(id) as
      | {
          report_id: string;
          ticket_number: string;
          user_id: string;
          title: string;
          status: string;
          admin_response: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    const cleanResponse =
      typeof adminResponse === 'string' && adminResponse.trim().length > 0
        ? adminResponse.trim().slice(0, 1500)
        : existing.admin_response;

    let cleanRejection = '';
    if (status === 'Ditolak') {
      if (typeof rejectionReason !== 'string' || rejectionReason.trim().length < 5) {
        res.status(400).json({ error: 'Alasan penolakan wajib diisi minimal 5 karakter.' });
        return;
      }
      cleanRejection = rejectionReason.trim().slice(0, 500);
    }

    const now = new Date().toISOString();
    const noteText =
      status === 'Ditolak'
        ? `Laporan ditolak: ${cleanRejection}`
        : typeof adminResponse === 'string' && adminResponse.trim().length > 0
        ? `Status diubah menjadi "${status}". Tanggapan: ${adminResponse.trim()}`
        : `Status laporan diperbarui menjadi "${status}".`;

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE reports
         SET status = ?, admin_response = ?, rejection_reason = ?, updated_at = ?
         WHERE report_id = ?`
      ).run(status, cleanResponse, cleanRejection, now, id);

      db.prepare(
        `INSERT INTO report_history (history_id, report_id, status, note, changed_by, changed_by_role, created_at)
         VALUES (?, ?, ?, ?, ?, 'admin', ?)`
      ).run(generateId('his'), id, status, noteText, user.nama, now);

      let notifTitle = `Pembaruan Status ${existing.ticket_number}`;
      let notifMsg = `Laporan "${existing.title}" kini berstatus: ${status}.`;
      if (status === 'Diverifikasi') {
        notifTitle = `Laporan ${existing.ticket_number} Diverifikasi`;
        notifMsg = `Laporan "${existing.title}" telah diverifikasi oleh admin sekolah.`;
      } else if (status === 'Sedang Diproses') {
        notifTitle = `Laporan ${existing.ticket_number} Sedang Diproses`;
        notifMsg = `Tim sekolah sedang menindaklanjuti laporan "${existing.title}".`;
      } else if (status === 'Selesai') {
        notifTitle = `Laporan ${existing.ticket_number} Selesai`;
        notifMsg = `Penanganan untuk laporan "${existing.title}" telah selesai dilakukan.`;
      } else if (status === 'Ditolak') {
        notifTitle = `Laporan ${existing.ticket_number} Ditolak`;
        notifMsg = `Laporan "${existing.title}" ditolak. Alasan: ${cleanRejection}`;
      }

      createNotification(existing.user_id, 'siswa', notifTitle, notifMsg, id);

      logAdminActivity(
        user.uid,
        user.nama,
        `Ubah Status -> ${status}`,
        `Mengubah status laporan ${existing.ticket_number} dari "${existing.status}" menjadi "${status}"`,
        id
      );
    });
    tx();

    res.json({ ok: true });
  });

  // Admin: Respond to report
  app.post('/api/reports/:id/respond', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;
    const { adminResponse } = req.body ?? {};

    if (typeof adminResponse !== 'string' || adminResponse.trim().length < 3) {
      res.status(400).json({ error: 'Tanggapan admin minimal 3 karakter.' });
      return;
    }

    const existing = db
      .prepare('SELECT report_id, ticket_number, user_id, title, status FROM reports WHERE report_id = ?')
      .get(id) as
      | { report_id: string; ticket_number: string; user_id: string; title: string; status: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    const cleanResponse = adminResponse.trim().slice(0, 1500);
    const now = new Date().toISOString();

    const tx = db.transaction(() => {
      db.prepare('UPDATE reports SET admin_response = ?, updated_at = ? WHERE report_id = ?').run(
        cleanResponse,
        now,
        id
      );

      db.prepare(
        `INSERT INTO report_history (history_id, report_id, status, note, changed_by, changed_by_role, created_at)
         VALUES (?, ?, ?, ?, ?, 'admin', ?)`
      ).run(generateId('his'), id, existing.status, `Tanggapan admin: ${cleanResponse}`, user.nama, now);

      createNotification(
        existing.user_id,
        'siswa',
        `Tanggapan Admin untuk ${existing.ticket_number}`,
        `Admin menanggapi laporan "${existing.title}": "${cleanResponse.slice(0, 100)}${
          cleanResponse.length > 100 ? '...' : ''
        }"`,
        id
      );

      logAdminActivity(
        user.uid,
        user.nama,
        'Beri Tanggapan',
        `Memberikan tanggapan pada laporan ${existing.ticket_number}`,
        id
      );
    });
    tx();

    res.json({ ok: true });
  });

  // Admin: Authorized reveal of anonymous reporter with mandatory audit reason
  app.post(
    '/api/reports/:id/reveal-identity',
    authenticate,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const user = req.user!;
      const { id } = req.params;
      const { reason } = req.body ?? {};

      if (typeof reason !== 'string' || reason.trim().length < 10) {
        res.status(400).json({
          error: 'Alasan sah pembukaan identitas wajib diisi minimal 10 karakter demi audit keamanan.',
        });
        return;
      }

      const row = db
        .prepare(
          `SELECT r.report_id, r.ticket_number, r.is_anonymous, u.nama, u.kelas, u.email
           FROM reports r
           JOIN users u ON u.uid = r.user_id
           WHERE r.report_id = ?`
        )
        .get(id) as
        | {
            report_id: string;
            ticket_number: string;
            is_anonymous: number;
            nama: string;
            kelas: string;
            email: string;
          }
        | undefined;

      if (!row) {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }
      if (!row.is_anonymous) {
        res.status(400).json({ error: 'Laporan ini bukan laporan anonim.' });
        return;
      }

      const cleanReason = reason.trim().slice(0, 400);
      const now = new Date().toISOString();

      const tx = db.transaction(() => {
        db.prepare(
          'INSERT INTO anonymous_reveals (reveal_id, report_id, admin_id, reason, created_at) VALUES (?, ?, ?, ?, ?)'
        ).run(generateId('rev'), id, user.uid, cleanReason, now);

        logAdminActivity(
          user.uid,
          user.nama,
          'Akses Identitas Anonim',
          `Membuka identitas pelapor anonim pada tiket ${row.ticket_number}. Alasan: ${cleanReason}`,
          id
        );
      });
      tx();

      res.json({
        identity: {
          nama: row.nama,
          kelas: row.kelas,
          email: row.email,
          reason: cleanReason,
          createdAt: now,
        },
      });
    }
  );

  // Notifications
  app.get('/api/notifications', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const items =
      user.role === 'admin'
        ? db
            .prepare(
              `SELECT notification_id AS notificationId, title, message, report_id AS reportId, is_read AS isRead, created_at AS createdAt
               FROM notifications
               WHERE target_role = 'admin'
               ORDER BY created_at DESC
               LIMIT 50`
            )
            .all()
        : db
            .prepare(
              `SELECT notification_id AS notificationId, title, message, report_id AS reportId, is_read AS isRead, created_at AS createdAt
               FROM notifications
               WHERE target_role = 'siswa' AND user_id = ?
               ORDER BY created_at DESC
               LIMIT 50`
            )
            .all(user.uid);

    const mapped = (items as Array<Record<string, unknown>>).map((n) => ({
      ...n,
      isRead: Boolean(n.isRead),
    }));
    const unreadCount = mapped.filter((n) => !n.isRead).length;
    res.json({ items: mapped, unreadCount });
  });

  app.patch('/api/notifications/read-all', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    if (user.role === 'admin') {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE target_role = 'admin'").run();
    } else {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE target_role = 'siswa' AND user_id = ?").run(
        user.uid
      );
    }
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { id } = req.params;
    if (user.role === 'admin') {
      db.prepare(
        "UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND target_role = 'admin'"
      ).run(id);
    } else {
      db.prepare(
        "UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND target_role = 'siswa' AND user_id = ?"
      ).run(id, user.uid);
    }
    res.json({ ok: true });
  });

  // Admin: User Management
  app.get('/api/admin/users', authenticate, requireAdmin, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const conditions = ["u.role = 'siswa'"];
    const params: Array<string> = [];

    if (search) {
      conditions.push('(u.nama LIKE ? OR u.email LIKE ? OR u.kelas LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (status === 'aktif' || status === 'nonaktif') {
      conditions.push('u.status_akun = ?');
      params.push(status);
    }

    const rows = db
      .prepare(
        `SELECT u.uid, u.nama, u.email, u.kelas, u.status_akun AS statusAkun, u.created_at AS createdAt,
                COUNT(r.report_id) AS reportCount
         FROM users u
         LEFT JOIN reports r ON r.user_id = u.uid
         WHERE ${conditions.join(' AND ')}
         GROUP BY u.uid
         ORDER BY u.created_at DESC`
      )
      .all(...params);

    res.json({ items: rows });
  });

  app.get('/api/admin/users/:uid', authenticate, requireAdmin, (req, res) => {
    const { uid } = req.params;
    const userRow = db
      .prepare(
        "SELECT uid, nama, email, kelas, status_akun AS statusAkun, created_at AS createdAt FROM users WHERE uid = ? AND role = 'siswa'"
      )
      .get(uid) as Record<string, unknown> | undefined;

    if (!userRow) {
      res.status(404).json({ error: 'Pengguna siswa tidak ditemukan.' });
      return;
    }

    const totalReports = (
      db.prepare('SELECT COUNT(*) AS cnt FROM reports WHERE user_id = ?').get(uid) as { cnt: number }
    ).cnt;

    // Only show non-anonymous reports in user profile so anonymity cannot be leaked via user management
    const publicReports = db
      .prepare(
        `SELECT report_id AS reportId, ticket_number AS ticketNumber, title, status, urgency, created_at AS createdAt
         FROM reports
         WHERE user_id = ? AND is_anonymous = 0
         ORDER BY created_at DESC
         LIMIT 10`
      )
      .all(uid);

    res.json({
      user: userRow,
      totalReports,
      publicReports,
    });
  });

  app.patch('/api/admin/users/:uid/status', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const admin = req.user!;
    const { uid } = req.params;
    const { statusAkun } = req.body ?? {};
    if (statusAkun !== 'aktif' && statusAkun !== 'nonaktif') {
      res.status(400).json({ error: 'Status akun harus "aktif" atau "nonaktif".' });
      return;
    }

    const target = db
      .prepare("SELECT uid, nama FROM users WHERE uid = ? AND role = 'siswa'")
      .get(uid) as { uid: string; nama: string } | undefined;
    if (!target) {
      res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
      return;
    }

    db.prepare('UPDATE users SET status_akun = ? WHERE uid = ?').run(statusAkun, uid);
    logAdminActivity(
      admin.uid,
      admin.nama,
      statusAkun === 'aktif' ? 'Aktifkan Akun Siswa' : 'Nonaktifkan Akun Siswa',
      `Mengubah status akun "${target.nama}" menjadi ${statusAkun}`
    );

    res.json({ ok: true });
  });

  // Admin: Activity Logs
  app.get('/api/admin/activity-logs', authenticate, requireAdmin, (req, res) => {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = 20;
    const offset = (page - 1) * limit;

    const total = (db.prepare('SELECT COUNT(*) AS cnt FROM activity_logs').get() as { cnt: number }).cnt;
    const items = db
      .prepare(
        `SELECT log_id AS logId, admin_id AS adminId, admin_name AS adminName,
                action, report_id AS reportId, description, created_at AS createdAt
         FROM activity_logs
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(limit, offset);

    res.json({
      items,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  // API 404 fallback
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Vite or static production middleware
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FIXORA server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server FIXORA:', err);
  process.exit(1);
});
