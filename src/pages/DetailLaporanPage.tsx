import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Tag,
  User,
  Shield,
  MessageSquare,
  CheckCircle2,
  Pencil,
  Trash2,
  ShieldAlert,
  Lock,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiFetch, ApiError } from '../lib/api.ts';
import { formatTanggalWaktu } from '../lib/format.ts';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import type { Report, ReportHistory, ReportStatus } from '../types.ts';

const ALL_STATUSES: ReportStatus[] = [
  'Menunggu Verifikasi',
  'Diverifikasi',
  'Sedang Diproses',
  'Menunggu Konfirmasi',
  'Selesai',
  'Ditolak',
];

export function DetailLaporanPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<ReportHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admin action state
  const [selectedStatus, setSelectedStatus] = useState<ReportStatus>('Diverifikasi');
  const [adminResponseInput, setAdminResponseInput] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  // Dialogs
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteAdminOpen, setDeleteAdminOpen] = useState(false);
  const [cancelSiswaOpen, setCancelSiswaOpen] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ item: Report; history: ReportHistory[] }>(
        `/api/reports/${id}`
      );
      setReport(data.item);
      setHistory(data.history);
      setSelectedStatus(data.item.status);
      setAdminResponseInput(data.item.adminResponse || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail laporan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleAdminStatusSubmit = async () => {
    if (!report) return;
    if (selectedStatus === 'Ditolak') {
      setConfirmStatusOpen(false);
      setRejectOpen(true);
      return;
    }
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: selectedStatus,
          adminResponse: adminResponseInput.trim(),
        }),
      });
      showToast('Status laporan berhasil diperbarui', 'success');
      setConfirmStatusOpen(false);
      await loadDetail();
    } catch (err) {
      showToast(
        'Gagal memperbarui status',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingAction(false);
    }
  };

  const handleSendResponseOnly = async (e: FormEvent) => {
    e.preventDefault();
    if (!report || adminResponseInput.trim().length < 3) {
      showToast('Tanggapan minimal 3 karakter', 'warning');
      return;
    }
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ adminResponse: adminResponseInput.trim() }),
      });
      showToast('Tanggapan berhasil dikirim ke siswa', 'success');
      await loadDetail();
    } catch (err) {
      showToast(
        'Gagal mengirim tanggapan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingAction(false);
    }
  };

  const handleReject = async (reason?: string) => {
    if (!report || !reason) return;
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'Ditolak',
          rejectionReason: reason,
          adminResponse: adminResponseInput.trim() || reason,
        }),
      });
      showToast('Laporan ditolak dan pelapor telah diberi notifikasi', 'info');
      setRejectOpen(false);
      await loadDetail();
    } catch (err) {
      showToast(
        'Gagal menolak laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingAction(false);
    }
  };

  const handleAdminDelete = async (reason?: string) => {
    if (!report || !reason) return;
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason }),
      });
      showToast('Laporan tidak valid berhasil dihapus', 'success');
      navigate('/admin/laporan');
    } catch (err) {
      showToast(
        'Gagal menghapus laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
      setSavingAction(false);
    }
  };

  const handleSiswaCancel = async () => {
    if (!report) return;
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}`, { method: 'DELETE' });
      showToast('Laporan berhasil dibatalkan', 'success');
      navigate('/riwayat');
    } catch (err) {
      showToast(
        'Gagal membatalkan laporan',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
      setSavingAction(false);
    }
  };

  const handleRevealIdentity = async (reason?: string) => {
    if (!report || !reason) return;
    setSavingAction(true);
    try {
      await apiFetch(`/api/reports/${report.reportId}/reveal-identity`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      showToast('Identitas pelapor dibuka dan tercatat dalam log audit', 'warning');
      setRevealOpen(false);
      await loadDetail();
    } catch (err) {
      showToast(
        'Gagal membuka identitas',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingAction(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="h-8 w-36 rounded bg-slate-200 animate-pulse" />
        <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-[#0F172A]">
          {error || 'Laporan tidak ditemukan'}
        </p>
        <button
          type="button"
          onClick={() => navigate(user?.role === 'admin' ? '/admin/laporan' : '/riwayat')}
          className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
        >
          Kembali ke Daftar Laporan
        </button>
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const canSiswaModify = !isAdmin && report.status === 'Menunggu Verifikasi';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(isAdmin ? '/admin/laporan' : '/riwayat')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Daftar Laporan</span>
        </button>

        {canSiswaModify && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/buat-laporan?edit=${report.reportId}`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Ubah Laporan</span>
            </button>
            <button
              type="button"
              onClick={() => setCancelSiswaOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Batalkan</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Main Detail */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-sm font-semibold text-[#0F172A] bg-slate-100 px-2.5 py-1 rounded-md tabular-nums">
                  {report.ticketNumber}
                </span>
                <UrgencyBadge urgency={report.urgency} />
              </div>
              <StatusBadge status={report.status} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#0F172A] leading-snug">
              {report.title}
            </h2>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  Kategori: <strong className="text-[#0F172A]">{report.categoryName}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  Lokasi:{' '}
                  <strong className="text-[#0F172A]">
                    {report.locationName} ({report.roomDetail})
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                <span className="tabular-nums">
                  Dikirim: <strong className="text-[#0F172A]">{formatTanggalWaktu(report.createdAt)}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                {report.isAnonymous ? (
                  <Shield className="h-4 w-4 text-[#2563EB] shrink-0" />
                ) : (
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                )}
                <span>
                  Pelapor:{' '}
                  <strong className="text-[#0F172A]">
                    {report.reporterName}
                    {report.reporterKelas ? ` (${report.reporterKelas})` : ''}
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-2">Deskripsi Permasalahan</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {report.description}
              </p>
            </div>

            {/* Evidence Images */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">Foto Bukti</h3>
              {report.imageUrls.length === 0 ? (
                <p className="text-xs text-slate-500">Tidak ada foto bukti yang dilampirkan.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {report.imageUrls.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setLightboxUrl(url)}
                      className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      <img
                        src={url}
                        alt={`Foto bukti ${idx + 1}`}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Rejection reason callout */}
            {report.status === 'Ditolak' && report.rejectionReason && (
              <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-xs font-semibold text-[#DC2626]">Alasan Penolakan</p>
                <p className="mt-1 text-sm text-slate-800">{report.rejectionReason}</p>
              </div>
            )}

            {/* Admin response display */}
            {report.adminResponse && (
              <div className="mt-6 rounded-lg border border-blue-200 bg-[#EFF6FF] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
                  <MessageSquare className="h-4 w-4" />
                  <span>Tanggapan Admin Sekolah</span>
                </div>
                <p className="mt-1.5 text-sm text-[#0F172A] leading-relaxed whitespace-pre-line">
                  {report.adminResponse}
                </p>
              </div>
            )}

            {/* Admin Authorized Anonymous Reveal Section */}
            {isAdmin && report.isAnonymous && (
              <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Lock className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Perlindungan Identitas Pelapor Anonim
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Identitas disembunyikan secara default. Pembukaan identitas hanya untuk
                        keperluan darurat atau investigasi resmi dan dicatat dalam audit log.
                      </p>
                    </div>
                  </div>
                  {!report.revealInfo && (
                    <button
                      type="button"
                      onClick={() => setRevealOpen(true)}
                      className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                    >
                      Buka Identitas (Otorisasi)
                    </button>
                  )}
                </div>

                {report.revealInfo && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-white p-3 text-xs space-y-1">
                    <p className="font-semibold text-[#0F172A]">
                      Identitas Terbuka: {report.revealInfo.nama} ({report.revealInfo.kelas})
                    </p>
                    <p className="text-slate-600">Email: {report.revealInfo.email}</p>
                    <p className="text-slate-500">
                      Alasan akses: {report.revealInfo.reason} ·{' '}
                      {formatTanggalWaktu(report.revealInfo.createdAt)}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Admin Action Panel */}
          {isAdmin && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    Tindak Lanjut Administrator
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Verifikasi laporan, perbarui status penanganan, atau kirim tanggapan ke siswa.
                  </p>
                </div>
                {report.status === 'Menunggu Verifikasi' && (
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={() => {
                      setSelectedStatus('Diverifikasi');
                      setConfirmStatusOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-700 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Verifikasi Cepat</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                    Status Laporan
                  </label>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value as ReportStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <form onSubmit={handleSendResponseOnly} className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                    Tanggapan untuk Pelapor
                  </label>
                  <textarea
                    rows={3}
                    value={adminResponseInput}
                    onChange={(e) => setAdminResponseInput(e.target.value)}
                    placeholder="Tulis catatan tindak lanjut, jadwal perbaikan, atau tanggapan untuk siswa..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => setRejectOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Tolak Laporan</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => setDeleteAdminOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-[#DC2626] hover:border-red-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus Laporan Tidak Valid</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingAction}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      Kirim Tanggapan Saja
                    </button>
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={() => {
                        if (selectedStatus === 'Ditolak') {
                          setRejectOpen(true);
                        } else {
                          setConfirmStatusOpen(true);
                        }
                      }}
                      className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Simpan Status Baru
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}
        </div>

        {/* Right Timeline */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 sticky top-24">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Timeline Perkembangan Laporan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Riwayat lengkap penanganan dari awal hingga selesai.
            </p>

            <ol className="relative border-l border-slate-200 ml-2.5 space-y-6">
              {history.map((item, idx) => {
                const isLatest = idx === history.length - 1;
                return (
                  <li key={item.historyId} className="ml-5">
                    <span
                      className={`absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full border ${
                        isLatest
                          ? 'bg-[#2563EB] border-[#2563EB]'
                          : 'bg-white border-slate-300'
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">{item.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.note}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                      {item.changedBy} · {formatTanggalWaktu(item.createdAt)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>
      </div>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Tutup pratinjau gambar"
            className="absolute top-4 right-4 rounded-lg bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Foto bukti laporan ukuran penuh"
            className="max-h-[88vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Confirmation Modals */}
      <ConfirmDialog
        open={confirmStatusOpen}
        title="Konfirmasi Perubahan Status"
        description={`Ubah status laporan ${report.ticketNumber} menjadi "${selectedStatus}"? Siswa pelapor akan menerima notifikasi otomatis.`}
        confirmLabel="Simpan Perubahan"
        loading={savingAction}
        onConfirm={() => handleAdminStatusSubmit()}
        onCancel={() => setConfirmStatusOpen(false)}
      />

      <ConfirmDialog
        open={rejectOpen}
        title="Tolak Laporan"
        description={`Berikan alasan penolakan yang jelas untuk laporan ${report.ticketNumber} agar dapat dipahami oleh pelapor.`}
        confirmLabel="Tolak Laporan"
        variant="danger"
        requireReason
        reasonLabel="Alasan Penolakan"
        reasonPlaceholder="Contoh: Laporan duplikat atau lokasi tidak ditemukan di area sekolah..."
        loading={savingAction}
        onConfirm={handleReject}
        onCancel={() => setRejectOpen(false)}
      />

      <ConfirmDialog
        open={deleteAdminOpen}
        title="Hapus Laporan Tidak Valid"
        description={`Laporan ${report.ticketNumber} akan dihapus permanen dan dicatat ke riwayat aktivitas admin.`}
        confirmLabel="Hapus Permanen"
        variant="danger"
        requireReason
        reasonLabel="Alasan Penghapusan"
        reasonPlaceholder="Contoh: Laporan spam / tidak berkaitan dengan fasilitas sekolah..."
        loading={savingAction}
        onConfirm={handleAdminDelete}
        onCancel={() => setDeleteAdminOpen(false)}
      />

      <ConfirmDialog
        open={cancelSiswaOpen}
        title="Batalkan Laporan?"
        description={`Apakah Anda yakin ingin membatalkan laporan ${report.ticketNumber}?`}
        confirmLabel="Ya, Batalkan"
        variant="danger"
        loading={savingAction}
        onConfirm={handleSiswaCancel}
        onCancel={() => setCancelSiswaOpen(false)}
      />

      <ConfirmDialog
        open={revealOpen}
        title="Buka Identitas Pelapor Anonim"
        description="Akses ini diaudit oleh sistem. Masukkan alasan yang sah (misal: investigasi darurat keselamatan siswa)."
        confirmLabel="Buka Identitas"
        variant="warning"
        requireReason
        minReasonLength={10}
        reasonLabel="Alasan Sah (Minimal 10 Karakter)"
        reasonPlaceholder="Jelaskan keperluan resmi untuk melihat identitas pelapor..."
        loading={savingAction}
        onConfirm={handleRevealIdentity}
        onCancel={() => setRevealOpen(false)}
      />
    </div>
  );
}
