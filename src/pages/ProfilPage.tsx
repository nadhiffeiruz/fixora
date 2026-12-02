import { useState, type FormEvent } from 'react';
import { Save, UserCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { formatTanggalSingkat } from '../lib/format.ts';
import type { User } from '../types.ts';

export function ProfilPage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [nama, setNama] = useState(user?.nama || '');
  const [kelas, setKelas] = useState(user?.kelas || '');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const isAdmin = user.role === 'admin';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          nama: nama.trim(),
          kelas: isAdmin ? user.kelas : kelas.trim(),
        }),
      });
      updateUser(res.user);
      showToast('Profil akun berhasil diperbarui', 'success');
    } catch (err) {
      showToast(
        'Gagal memperbarui profil',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6 mb-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
            <UserCircle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">{user.nama}</h2>
            <p className="text-sm text-slate-600">{user.email}</p>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 font-medium text-[#16A34A]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {isAdmin ? 'Administrator Sekolah' : `Siswa · ${user.kelas}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>Bergabung {formatTanggalSingkat(user.createdAt)}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Alamat Email
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
            />
            <p className="mt-1 text-xs text-slate-500">
              Email akun digunakan sebagai identitas masuk dan tidak dapat diubah langsung.
            </p>
          </div>

          {!isAdmin && (
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Kelas
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Peran Sistem</p>
              <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                {isAdmin ? 'Administrator' : 'Siswa'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Status Akun</p>
              <p className="mt-0.5 text-sm font-semibold text-[#16A34A]">
                {user.statusAkun === 'aktif' ? 'Aktif' : 'Nonaktif'}
              </p>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-5 mt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
