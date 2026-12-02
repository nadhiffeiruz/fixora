import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, UserCheck, UserX, X, Users } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import { formatTanggalSingkat } from '../lib/format.ts';
import { useToast } from '../context/ToastContext.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import type { AdminUserSummary, ReportStatus, Urgency } from '../types.ts';

interface UserDetailResponse {
  user: {
    uid: string;
    nama: string;
    email: string;
    kelas: string;
    statusAkun: 'aktif' | 'nonaktif';
    createdAt: string;
  };
  totalReports: number;
  publicReports: Array<{
    reportId: string;
    ticketNumber: string;
    title: string;
    status: ReportStatus;
    urgency: Urgency;
    createdAt: string;
  }>;
}

export function AdminPenggunaPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'aktif' | 'nonaktif'>('');

  const [detail, setDetail] = useState<UserDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<AdminUserSummary | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);

      const res = await apiFetch<{ items: AdminUserSummary[] }>(
        `/api/admin/users?${params.toString()}`
      );
      setUsers(res.items);
    } catch {
      showToast('Gagal memuat daftar siswa', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openDetail = async (uid: string) => {
    setLoadingDetail(true);
    try {
      const res = await apiFetch<UserDetailResponse>(`/api/admin/users/${uid}`);
      setDetail(res);
    } catch {
      showToast('Gagal memuat detail siswa', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!toggleTarget) return;
    const nextStatus = toggleTarget.statusAkun === 'aktif' ? 'nonaktif' : 'aktif';
    setToggling(true);
    try {
      await apiFetch(`/api/admin/users/${toggleTarget.uid}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ statusAkun: nextStatus }),
      });
      showToast(
        `Akun ${toggleTarget.nama} kini ${nextStatus === 'aktif' ? 'diaktifkan' : 'dinonaktifkan'}`,
        'success'
      );
      setToggleTarget(null);
      await loadUsers();
    } catch (err) {
      showToast(
        'Gagal mengubah status akun',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Manajemen Data Pengguna Siswa</h2>
        <p className="text-sm text-slate-600">
          Pantau daftar akun siswa terdaftar, jumlah laporan, dan kelola status akses akun.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, email, atau kelas..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | 'aktif' | 'nonaktif')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
        >
          <option value="">Semua Status Akun</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-[#0F172A]">Belum Ada Akun Siswa</p>
            <p className="mt-1 text-sm text-slate-500">
              Siswa yang mendaftar melalui halaman registrasi akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4 text-right">Jumlah Laporan</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4">Terdaftar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{u.nama}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.kelas}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {u.reportCount}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                          u.statusAkun === 'aktif'
                            ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                            : 'border-red-200 bg-red-50 text-[#DC2626]'
                        }`}
                      >
                        {u.statusAkun === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                      {formatTanggalSingkat(u.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(u.uid)}
                          title="Lihat Detail Siswa"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(u)}
                          title={u.statusAkun === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                          className={`rounded-lg p-1.5 ${
                            u.statusAkun === 'aktif'
                              ? 'text-[#DC2626] hover:bg-red-50'
                              : 'text-[#16A34A] hover:bg-emerald-50'
                          }`}
                        >
                          {u.statusAkun === 'aktif' ? (
                            <UserX className="h-4 w-4" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {(detail || loadingDetail) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F172A]">Detail Akun Siswa</h3>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingDetail || !detail ? (
              <div className="py-8 text-center text-sm text-slate-500">Memuat data siswa...</div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div>
                    <p className="text-slate-500">Nama Lengkap</p>
                    <p className="mt-0.5 font-semibold text-[#0F172A]">{detail.user.nama}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Kelas</p>
                    <p className="mt-0.5 font-semibold text-[#0F172A]">{detail.user.kelas}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Status Akun</p>
                    <p className="mt-0.5 font-semibold text-[#0F172A]">
                      {detail.user.statusAkun === 'aktif' ? 'Aktif' : 'Nonaktif'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Laporan Dikirim</p>
                    <p className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                      {detail.totalReports}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#0F172A] mb-2">
                    Laporan Publik Terbaru (Laporan anonim disembunyikan demi privasi)
                  </p>
                  {detail.publicReports.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      Tidak ada laporan non-anonim dari siswa ini.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                      {detail.publicReports.map((r) => (
                        <Link
                          key={r.reportId}
                          to={`/laporan/${r.reportId}`}
                          onClick={() => setDetail(null)}
                          className="flex items-center justify-between gap-3 p-3 hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] text-slate-500">
                              {r.ticketNumber}
                            </p>
                            <p className="text-xs font-semibold text-[#0F172A] truncate">
                              {r.title}
                            </p>
                          </div>
                          <StatusBadge status={r.status} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.statusAkun === 'aktif'
            ? 'Nonaktifkan Akun Siswa?'
            : 'Aktifkan Kembali Akun Siswa?'
        }
        description={
          toggleTarget?.statusAkun === 'aktif'
            ? `Akun ${toggleTarget?.nama} (${toggleTarget?.kelas}) tidak akan bisa masuk atau mengirim laporan baru sampai diaktifkan kembali.`
            : `Akun ${toggleTarget?.nama} akan diaktifkan kembali dan dapat menggunakan sistem FIXORA.`
        }
        confirmLabel={
          toggleTarget?.statusAkun === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'
        }
        variant={toggleTarget?.statusAkun === 'aktif' ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={handleToggleStatus}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
