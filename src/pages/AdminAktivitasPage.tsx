import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { formatTanggalWaktu } from '../lib/format.ts';
import { useToast } from '../context/ToastContext.tsx';
import type { ActivityLog } from '../types.ts';

export function AdminAktivitasPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        items: ActivityLog[];
        total: number;
        totalPages: number;
      }>(`/api/admin/activity-logs?page=${page}`);
      setLogs(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      showToast('Gagal memuat riwayat aktivitas', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Riwayat Aktivitas Pengelolaan</h2>
        <p className="text-sm text-slate-600">
          Catatan audit seluruh tindakan admin (<span className="tabular-nums">{total}</span> entri).
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <History className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-[#0F172A]">Belum Ada Aktivitas</p>
            <p className="mt-1 text-sm text-slate-500">
              Setiap perubahan status laporan, kategori, atau akun siswa akan tercatat di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Tindakan</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Laporan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {logs.map((log) => (
                  <tr key={log.logId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTanggalWaktu(log.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                      {log.adminName}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#2563EB] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{log.description}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {log.reportId ? (
                        <Link
                          to={`/laporan/${log.reportId}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          <span>Lihat</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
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
    </div>
  );
}
