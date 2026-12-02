import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  RotateCcw,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import { formatTanggalWaktu } from '../lib/format.ts';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { Category, Report, ReportStatus, Urgency } from '../types.ts';

const STATUS_OPTIONS: ReportStatus[] = [
  'Menunggu Verifikasi',
  'Diverifikasi',
  'Sedang Diproses',
  'Menunggu Konfirmasi',
  'Selesai',
  'Ditolak',
];

export function AdminLaporanPage() {
  const { showToast } = useToast();

  const [reports, setReports] = useState<Report[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ReportStatus>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'' | Urgency>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'urgency'>('newest');

  const [verifyTarget, setVerifyTarget] = useState<Report | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Report | null>(null);
  const [processing, setProcessing] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Category[] }>('/api/categories');
      setCategories(res.items);
    } catch {
      // Ignore
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        sortBy,
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (urgencyFilter) params.set('urgency', urgencyFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const data = await apiFetch<{
        items: Report[];
        total: number;
        totalPages: number;
      }>(`/api/reports?${params.toString()}`);

      setReports(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast(
        'Gagal memuat data laporan',
        'error',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter, urgencyFilter, dateFrom, dateTo, sortBy, showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleQuickVerify = async () => {
    if (!verifyTarget) return;
    setProcessing(true);
    try {
      await apiFetch(`/api/reports/${verifyTarget.reportId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Diverifikasi' }),
      });
      showToast(`Laporan ${verifyTarget.ticketNumber} telah diverifikasi`, 'success');
      setVerifyTarget(null);
      void loadReports();
    } catch (err) {
      showToast(
        'Gagal memverifikasi laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleQuickReject = async (reason?: string) => {
    if (!rejectTarget || !reason) return;
    setProcessing(true);
    try {
      await apiFetch(`/api/reports/${rejectTarget.reportId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'Ditolak',
          rejectionReason: reason,
          adminResponse: reason,
        }),
      });
      showToast(`Laporan ${rejectTarget.ticketNumber} telah ditolak`, 'info');
      setRejectTarget(null);
      void loadReports();
    } catch (err) {
      showToast(
        'Gagal menolak laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setProcessing(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    setUrgencyFilter('');
    setDateFrom('');
    setDateTo('');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Manajemen Laporan Sekolah</h2>
          <p className="text-sm text-slate-600">
            Menampilkan <span className="font-semibold tabular-nums">{total}</span> laporan dari
            seluruh siswa
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Filter</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari tiket, judul, pelapor, ruangan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | ReportStatus);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Semua Status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={urgencyFilter}
              onChange={(e) => {
                setUrgencyFilter(e.target.value as '' | Urgency);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Semua Urgensi</option>
              <option value="Rendah">Rendah</option>
              <option value="Sedang">Sedang</option>
              <option value="Tinggi">Tinggi</option>
              <option value="Darurat">Darurat</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'newest' | 'oldest' | 'urgency');
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="newest">Urutkan: Terbaru</option>
              <option value="oldest">Urutkan: Terlama</option>
              <option value="urgency">Urutkan: Urgensi</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <label htmlFor="dateFrom">Dari Tanggal:</label>
            <input
              id="dateFrom"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-[#0F172A]"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="dateTo">Sampai Tanggal:</label>
            <input
              id="dateTo"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-[#0F172A]"
            />
          </div>
        </div>
      </div>

      {/* Reports Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <FolderOpen className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-[#0F172A]">Tidak Ada Laporan</p>
            <p className="mt-1 text-sm text-slate-500">
              Belum ada laporan yang cocok dengan kriteria pencarian atau filter Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No. Tiket</th>
                  <th className="py-3 px-4">Judul Laporan</th>
                  <th className="py-3 px-4">Pelapor</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4">Urgensi</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reports.map((rep) => (
                  <tr key={rep.reportId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {rep.ticketNumber}
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <Link
                        to={`/laporan/${rep.reportId}`}
                        className="font-semibold text-[#0F172A] hover:text-[#2563EB] line-clamp-1"
                      >
                        {rep.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      <span className={rep.isAnonymous ? 'italic text-slate-500' : 'font-medium'}>
                        {rep.reporterName}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {rep.categoryName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">{rep.locationName}</span>
                      <span className="block text-[11px] text-slate-400 truncate max-w-[140px]">
                        {rep.roomDetail}
                      </span>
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
                          title="Detail & Kelola"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {rep.status === 'Menunggu Verifikasi' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setVerifyTarget(rep)}
                              title="Verifikasi Laporan"
                              className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectTarget(rep)}
                              title="Tolak Laporan"
                              className="rounded-lg p-1.5 text-[#DC2626] hover:bg-red-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Halaman {page} dari {totalPages} ({total} total laporan)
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
        open={Boolean(verifyTarget)}
        title="Verifikasi Laporan?"
        description={`Verifikasi laporan "${verifyTarget?.title}" (${verifyTarget?.ticketNumber}) agar dapat masuk ke tahap tindak lanjut?`}
        confirmLabel="Ya, Verifikasi"
        loading={processing}
        onConfirm={handleQuickVerify}
        onCancel={() => setVerifyTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Tolak Laporan"
        description={`Berikan alasan yang jelas mengapa laporan ${rejectTarget?.ticketNumber} ditolak.`}
        confirmLabel="Tolak Laporan"
        variant="danger"
        requireReason
        reasonLabel="Alasan Penolakan"
        reasonPlaceholder="Contoh: Laporan tidak jelas atau bukan merupakan fasilitas sekolah..."
        loading={processing}
        onConfirm={handleQuickReject}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  );
}
