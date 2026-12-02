import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Sparkles,
  Clock,
  Wrench,
  CheckCircle2,
  XCircle,
  ArrowRight,
  AlertTriangle,
  History,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { apiFetch } from '../lib/api.ts';
import { formatBulanLabel, formatTanggalSingkat, formatWaktuRelatif } from '../lib/format.ts';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.tsx';
import type { AdminStats } from '../types.ts';

const PIE_COLORS = ['#F59E0B', '#2563EB', '#4F46E5', '#0284C7', '#16A34A', '#DC2626'];

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<AdminStats>('/api/reports/stats');
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat statistik admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const kpiCards = [
    {
      label: 'Total Laporan',
      value: stats?.summary.total ?? 0,
      icon: ClipboardList,
      tone: 'bg-[#EFF6FF] text-[#2563EB]',
    },
    {
      label: 'Laporan Baru Hari Ini',
      value: stats?.summary.baru ?? 0,
      icon: Sparkles,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Menunggu Verifikasi',
      value: stats?.summary.menungguVerifikasi ?? 0,
      icon: Clock,
      tone: 'bg-amber-50 text-[#F59E0B]',
    },
    {
      label: 'Sedang Diproses',
      value: stats?.summary.sedangDiproses ?? 0,
      icon: Wrench,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Laporan Selesai',
      value: stats?.summary.selesai ?? 0,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-[#16A34A]',
    },
    {
      label: 'Laporan Ditolak',
      value: stats?.summary.ditolak ?? 0,
      icon: XCircle,
      tone: 'bg-red-50 text-[#DC2626]',
    },
  ];

  const monthlyData = (stats?.byMonth || []).map((m) => ({
    name: formatBulanLabel(m.bulan),
    Masuk: m.total,
    Selesai: m.selesai,
  }));

  const categoryData = (stats?.byCategory || []).filter((c) => c.total > 0);
  const statusData = (stats?.byStatus || []).filter((s) => s.total > 0);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center justify-between">
          <p className="text-sm text-[#DC2626]">{error}</p>
          <button
            type="button"
            onClick={loadStats}
            className="rounded-lg bg-white border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626]"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* 6 KPI Stat Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 leading-tight">
                  {card.label}
                </span>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              {loading ? (
                <div className="mt-3 h-7 w-12 rounded bg-slate-100 animate-pulse" />
              ) : (
                <p className="mt-3 text-2xl font-bold text-[#0F172A] tabular-nums">{card.value}</p>
              )}
            </div>
          );
        })}
      </section>

      {/* 3 Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Chart */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">Laporan Berdasarkan Bulan</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Jumlah laporan masuk vs selesai per bulan.
          </p>
          <div className="h-64">
            {loading ? (
              <div className="h-full rounded-lg bg-slate-50 animate-pulse" />
            ) : monthlyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data laporan untuk ditampilkan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  <Bar dataKey="Masuk" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Selesai" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Chart */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">Laporan Berdasarkan Kategori</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Distribusi kategori permasalahan sekolah.
          </p>
          <div className="h-64">
            {loading ? (
              <div className="h-full rounded-lg bg-slate-50 animate-pulse" />
            ) : categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data kategori laporan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={categoryData}
                  margin={{ top: 5, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 11, fill: '#0F172A' }}
                  />
                  <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  <Bar dataKey="total" name="Jumlah" fill="#0F172A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Status Donut Chart */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">Berdasarkan Status</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Proporsi status saat ini.</p>
          <div className="h-64">
            {loading ? (
              <div className="h-full rounded-lg bg-slate-50 animate-pulse" />
            ) : statusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data status.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="total"
                    nameKey="name"
                    cx="50%"
                    cy="44%"
                    innerRadius={42}
                    outerRadius={70}
                    paddingAngle={2}
                  >
                    {statusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* High Urgency + Recent Reports + Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* High Urgency */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Laporan Urgensi Tinggi & Darurat
              </h3>
            </div>
            <Link
              to="/admin/laporan"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Kelola Semua
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : (stats?.highUrgencyReports || []).length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Tidak ada laporan aktif dengan urgensi tinggi atau darurat.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats?.highUrgencyReports.map((rep) => (
                <Link
                  key={rep.reportId}
                  to={`/laporan/${rep.reportId}`}
                  className="flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {rep.ticketNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{rep.locationName}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A] truncate">
                      {rep.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <UrgencyBadge urgency={rep.urgency} />
                    <StatusBadge status={rep.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Admin Activity */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-semibold text-[#0F172A]">Aktivitas Admin Terbaru</h3>
            </div>
            <Link
              to="/admin/aktivitas"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Riwayat Lengkap
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : (stats?.recentLogs || []).length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Belum ada aktivitas pengelolaan tercatat.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats?.recentLogs.map((log) => (
                <div key={log.logId} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">{log.action}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatWaktuRelatif(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{log.description}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Oleh {log.adminName}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Reports Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Laporan Terbaru Masuk</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar laporan terakhir yang dikirimkan siswa.
            </p>
          </div>
          <Link
            to="/admin/laporan"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>Buka Manajemen Laporan</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {(stats?.recentReports || []).length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Belum ada laporan masuk di database.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No. Tiket</th>
                  <th className="py-3 px-4">Judul</th>
                  <th className="py-3 px-4">Pelapor</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {stats?.recentReports.map((rep) => (
                  <tr key={rep.reportId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {rep.ticketNumber}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <Link
                        to={`/laporan/${rep.reportId}`}
                        className="font-semibold text-[#0F172A] hover:text-[#2563EB] line-clamp-1"
                      >
                        {rep.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{rep.reporterName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{rep.categoryName}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                      {formatTanggalSingkat(rep.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={rep.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
