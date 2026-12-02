import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  ArrowRight,
  FolderOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { formatBulanLabel, formatTanggalSingkat } from '../lib/format.ts';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.tsx';
import type { Report, SiswaStats } from '../types.ts';

export function SiswaDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<SiswaStats | null>(null);
  const [recentReports, setRecentReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, listRes] = await Promise.all([
        apiFetch<SiswaStats>('/api/reports/stats'),
        apiFetch<{ items: Report[] }>('/api/reports?limit=5&page=1'),
      ]);
      setStats(statsRes);
      setRecentReports(listRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const statCards = [
    {
      label: 'Total Laporan Saya',
      value: stats?.summary.total ?? 0,
      icon: ClipboardList,
      iconBg: 'bg-[#EFF6FF] text-[#2563EB]',
      sub: 'Seluruh laporan terkirim',
    },
    {
      label: 'Menunggu Verifikasi',
      value: stats?.summary.menunggu ?? 0,
      icon: Clock,
      iconBg: 'bg-amber-50 text-[#F59E0B]',
      sub: 'Menunggu peninjauan admin',
    },
    {
      label: 'Sedang Diproses',
      value: stats?.summary.diproses ?? 0,
      icon: Wrench,
      iconBg: 'bg-indigo-50 text-indigo-600',
      sub: 'Dalam tahap perbaikan',
    },
    {
      label: 'Laporan Selesai',
      value: stats?.summary.selesai ?? 0,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-[#16A34A]',
      sub: 'Telah tuntas ditangani',
    },
  ];

  const chartData = (stats?.byMonth || []).map((item) => ({
    name: formatBulanLabel(item.bulan),
    Terkirim: item.total,
    Selesai: item.selesai,
  }));

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB]">
            Portal Pelaporan Siswa · {user?.kelas}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[#0F172A] tracking-tight">
            Selamat datang, {user?.nama}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Laporkan kerusakan fasilitas atau sampaikan aspirasi untuk kenyamanan belajar bersama.
          </p>
        </div>
        <Link
          to="/buat-laporan"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shrink-0 whitespace-nowrap"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>Buat Laporan</span>
        </Link>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center justify-between gap-4">
          <p className="text-sm text-[#DC2626]">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="rounded-lg bg-white border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* 4 KPI Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              {loading ? (
                <div className="mt-3 h-8 w-16 rounded bg-slate-100 animate-pulse" />
              ) : (
                <p className="mt-3 text-2xl font-bold text-[#0F172A] tabular-nums">{card.value}</p>
              )}
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Chart + Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Perkembangan Laporan Bulanan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan laporan terkirim dan laporan yang sudah selesai.
            </p>
          </div>
          <div className="h-64 w-full flex-1">
            {loading ? (
              <div className="h-full w-full rounded-lg bg-slate-50 animate-pulse" />
            ) : chartData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-slate-600">Belum ada data grafik</p>
                <p className="text-xs text-slate-400 mt-1">
                  Grafik akan muncul setelah Anda mengirimkan laporan pertama.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Terkirim" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Selesai" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">Laporan Terbaru Saya</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pantau status penanganan terkini dari laporan Anda.
              </p>
            </div>
            <Link
              to="/riwayat"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-slate-50 animate-pulse" />
              ))}
            </div>
          ) : recentReports.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-12 px-4 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <FolderOpen className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">Belum Ada Laporan</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                Anda belum pernah mengirimkan laporan. Temukan fasilitas rusak atau ada saran?
              </p>
              <Link
                to="/buat-laporan"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Laporan Pertama</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentReports.map((rep) => (
                <Link
                  key={rep.reportId}
                  to={`/laporan/${rep.reportId}`}
                  className="block py-3.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                          {rep.ticketNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rep.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTanggalSingkat(rep.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#0F172A] truncate">
                        {rep.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {rep.locationName} · {rep.roomDetail}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <UrgencyBadge urgency={rep.urgency} />
                      <StatusBadge status={rep.status} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
