import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  FilePlus2,
  Eye,
  Pencil,
  Trash2,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import { formatTanggalWaktu } from '../lib/format.ts';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { Report, ReportStatus, Urgency } from '../types.ts';

const STATUS_TABS: Array<{ label: string; value: '' | ReportStatus }> = [
  { label: 'Semua', value: '' },
  { label: 'Menunggu Verifikasi', value: 'Menunggu Verifikasi' },
  { label: 'Diverifikasi', value: 'Diverifikasi' },
  { label: 'Sedang Diproses', value: 'Sedang Diproses' },
  { label: 'Menunggu Konfirmasi', value: 'Menunggu Konfirmasi' },
  { label: 'Selesai', value: 'Selesai' },
  { label: 'Ditolak', value: 'Ditolak' },
];

export function RiwayatLaporanPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [reports, setReports] = useState<Report[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ReportStatus>('');
  const [urgencyFilter, setUrgencyFilter] = useState<'' | Urgency>('');

  const [cancelTarget, setCancelTarget] = useState<Report | null>(null);
  const [canceling, setCanceling] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (urgencyFilter) params.set('urgency', urgencyFilter);

      const data = await apiFetch<{
        items: Report[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/reports?${params.toString()}`);

      setReports(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast(
        'Gagal memuat riwayat',
        'error',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, urgencyFilter, showToast]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleCancelReport = async () => {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      await apiFetch(`/api/reports/${cancelTarget.reportId}`, { method: 'DELETE' });
      showToast('Laporan berhasil dibatalkan', 'success');
      setCancelTarget(null);
      void loadReports();
    } catch (err) {
      showToast(
        'Gagal membatalkan laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Riwayat Laporan Saya</h2>
          <p className="text-sm text-slate-600">
            Total <span className="font-semibold tabular-nums">{total}</span> laporan pribadi Anda
          </p>
        </div>
        <Link
          to="/buat-laporan"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>Buat Laporan Baru</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nomor tiket, judul laporan, atau ruangan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <select
            value={urgencyFilter}
            onChange={(e) => {
              setUrgencyFilter(e.target.value as '' | Urgency);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="">Semua Urgensi</option>
            <option value="Rendah">Rendah</option>
            <option value="Sedang">Sedang</option>
            <option value="Tinggi">Tinggi</option>
            <option value="Darurat">Darurat</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table / List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <FolderOpen className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-[#0F172A]">Tidak Ada Laporan Ditemukan</p>
            <p className="mt-1 text-sm text-slate-500">
              Belum ada laporan yang sesuai dengan pencarian atau filter Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No. Tiket</th>
                  <th className="py-3 px-4">Judul Laporan</th>
                  <th className="py-3 px-4">Kategori & Lokasi</th>
                  <th className="py-3 px-4">Urgensi</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reports.map((rep) => {
                  const canEdit = rep.status === 'Menunggu Verifikasi';
                  return (
                    <tr key={rep.reportId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {rep.ticketNumber}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <Link
                          to={`/laporan/${rep.reportId}`}
                          className="font-semibold text-[#0F172A] hover:text-[#2563EB] line-clamp-1"
                        >
                          {rep.title}
                        </Link>
                        {rep.isAnonymous && (
                          <span className="text-[11px] text-slate-500">Dikirim sebagai anonim</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p className="font-medium text-slate-800">{rep.categoryName}</p>
                        <p className="text-slate-500">
                          {rep.locationName} · {rep.roomDetail}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <UrgencyBadge urgency={rep.urgency} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTanggalWaktu(rep.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/laporan/${rep.reportId}`}
                            title="Lihat Detail"
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => navigate(`/buat-laporan?edit=${rep.reportId}`)}
                                title="Ubah Laporan"
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelTarget(rep)}
                                title="Batalkan Laporan"
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Halaman {page} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Laporan?"
        description={`Laporan "${cancelTarget?.title}" (${cancelTarget?.ticketNumber}) akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Batalkan Laporan"
        variant="danger"
        loading={canceling}
        onConfirm={handleCancelReport}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
