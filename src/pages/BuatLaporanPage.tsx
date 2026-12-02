import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Upload,
  X,
  Shield,
  AlertCircle,
  Send,
  ArrowLeft,
  ImagePlus,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useToast } from '../context/ToastContext.tsx';
import type { Category, LocationItem, Report, Urgency } from '../types.ts';

const URGENCIES: Array<{ value: Urgency; label: string; hint: string }> = [
  { value: 'Rendah', label: 'Rendah', hint: 'Tidak mengganggu kegiatan belajar' },
  { value: 'Sedang', label: 'Sedang', hint: 'Perlu perbaikan dalam waktu dekat' },
  { value: 'Tinggi', label: 'Tinggi', hint: 'Mengganggu aktivitas ruang/kelas' },
  { value: 'Darurat', label: 'Darurat', hint: 'Membahayakan keselamatan warga sekolah' },
];

export function BuatLaporanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [roomDetail, setRoomDetail] = useState('');
  const [urgency, setUrgency] = useState<Urgency>('Sedang');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [existingUrls, setExistingUrls] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<Array<{ file: File; preview: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadFormResources() {
      setLoadingInit(true);
      try {
        const [catRes, locRes] = await Promise.all([
          apiFetch<{ items: Category[] }>('/api/categories'),
          apiFetch<{ items: LocationItem[] }>('/api/locations'),
        ]);
        if (!active) return;
        setCategories(catRes.items);
        setLocations(locRes.items);

        if (editId) {
          const repRes = await apiFetch<{ item: Report }>(`/api/reports/${editId}`);
          if (!active) return;
          const r = repRes.item;
          if (r.status !== 'Menunggu Verifikasi') {
            showToast(
              'Laporan tidak dapat diubah',
              'warning',
              'Hanya laporan berstatus Menunggu Verifikasi yang bisa diperbarui.'
            );
            navigate(`/laporan/${editId}`);
            return;
          }
          setTitle(r.title);
          setCategoryId(r.categoryId);
          setLocationId(r.locationId);
          setRoomDetail(r.roomDetail);
          setUrgency(r.urgency);
          setDescription(r.description);
          setIsAnonymous(r.isAnonymous);
          setExistingUrls(r.imageUrls || []);
        } else {
          if (catRes.items.length > 0) setCategoryId(catRes.items[0].categoryId);
          if (locRes.items.length > 0) setLocationId(locRes.items[0].locationId);
        }
      } catch (err) {
        if (active) {
          setFormError(err instanceof Error ? err.message : 'Gagal memuat data formulir.');
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    void loadFormResources();
    return () => {
      active = false;
    };
  }, [editId, navigate, showToast]);

  useEffect(() => {
    return () => {
      pendingFiles.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, [pendingFiles]);

  const totalPhotos = existingUrls.length + pendingFiles.length;

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    if (totalPhotos + files.length > 3) {
      showToast('Batas foto terlampaui', 'warning', 'Maksimal 3 foto bukti per laporan.');
      return;
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxBytes = 5 * 1024 * 1024;
    const accepted: Array<{ file: File; preview: string }> = [];

    for (const file of files) {
      if (!validTypes.includes(file.type)) {
        showToast(
          'Format file ditolak',
          'error',
          `"${file.name}" harus berformat JPG, PNG, atau WEBP.`
        );
        continue;
      }
      if (file.size > maxBytes) {
        showToast(
          'Ukuran file terlalu besar',
          'error',
          `"${file.name}" melebihi batas maksimal 5 MB.`
        );
        continue;
      }
      accepted.push({
        file,
        preview: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) {
      setPendingFiles((prev) => [...prev, ...accepted]);
    }
  };

  const removeExistingUrl = (idx: number) => {
    setExistingUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const removePendingFile = (idx: number) => {
    setPendingFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (title.trim().length < 5) {
      setFormError('Judul laporan minimal 5 karakter.');
      return;
    }
    if (!categoryId || !locationId) {
      setFormError('Kategori dan lokasi kejadian wajib dipilih.');
      return;
    }
    if (roomDetail.trim().length < 2) {
      setFormError('Ruangan atau area sekolah wajib diisi.');
      return;
    }
    if (description.trim().length < 15) {
      setFormError('Deskripsi permasalahan minimal 15 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedUrls: string[] = [];
      if (pendingFiles.length > 0) {
        const fd = new FormData();
        for (const item of pendingFiles) {
          fd.append('photos', item.file);
        }
        const uploadRes = await apiFetch<{ urls: string[] }>('/api/uploads', {
          method: 'POST',
          body: fd,
        });
        uploadedUrls = uploadRes.urls;
      }

      const finalUrls = [...existingUrls, ...uploadedUrls];

      if (editId) {
        await apiFetch(`/api/reports/${editId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
            categoryId,
            locationId,
            roomDetail: roomDetail.trim(),
            description: description.trim(),
            urgency,
            imageUrls: finalUrls,
            isAnonymous,
          }),
        });
        showToast('Laporan berhasil diperbarui', 'success');
        navigate(`/laporan/${editId}`);
      } else {
        const created = await apiFetch<{ reportId: string; ticketNumber: string }>('/api/reports', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            categoryId,
            locationId,
            roomDetail: roomDetail.trim(),
            description: description.trim(),
            urgency,
            imageUrls: finalUrls,
            isAnonymous,
          }),
        });
        showToast(
          'Laporan Berhasil Dikirim',
          'success',
          `Nomor tiket Anda: ${created.ticketNumber}`
        );
        navigate(`/laporan/${created.reportId}`);
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal mengirim laporan.';
      setFormError(msg);
      showToast('Gagal menyimpan laporan', 'error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="max-w-3xl mx-auto rounded-xl border border-slate-200 bg-white p-8 space-y-4">
        <div className="h-6 w-48 rounded bg-slate-100 animate-pulse" />
        <div className="h-10 w-full rounded bg-slate-100 animate-pulse" />
        <div className="h-32 w-full rounded bg-slate-100 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="border-b border-slate-100 pb-5 mb-6">
          <h2 className="text-xl font-bold text-[#0F172A]">
            {editId ? 'Ubah Laporan Menunggu Verifikasi' : 'Buat Laporan Masalah atau Aspirasi'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Lengkapi informasi di bawah ini dengan jelas agar petugas sekolah dapat menindaklanjuti
            secara cepat dan tepat.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Judul Laporan */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Judul Laporan <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lampu utama ruang kelas XI IPA 2 berkedip dan mati"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          {/* 2 & 3. Kategori & Lokasi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Kategori Laporan <span className="text-[#DC2626]">*</span>
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {categories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Lokasi Kejadian <span className="text-[#DC2626]">*</span>
              </label>
              <select
                required
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {locations.map((loc) => (
                  <option key={loc.locationId} value={loc.locationId}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Ruangan / Area Sekolah */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Ruangan atau Area Spesifik <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={roomDetail}
              onChange={(e) => setRoomDetail(e.target.value)}
              placeholder="Contoh: Gedung B Lantai 2, Ruang XI IPA 2"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          {/* 5. Tingkat Urgensi */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-2">
              Tingkat Urgensi <span className="text-[#DC2626]">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {URGENCIES.map((u) => {
                const selected = urgency === u.value;
                return (
                  <button
                    key={u.value}
                    type="button"
                    onClick={() => setUrgency(u.value)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p
                      className={`text-sm font-semibold ${
                        selected ? 'text-[#2563EB]' : 'text-[#0F172A]'
                      }`}
                    >
                      {u.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">{u.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Deskripsi Permasalahan */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Deskripsi Permasalahan <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              required
              rows={4}
              minLength={15}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan kondisi permasalahan secara rinci, sejak kapan terjadi, dan dampaknya terhadap kegiatan sekolah..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {description.length}/2000 karakter (minimal 15 karakter)
            </p>
          </div>

          {/* 7. Upload Foto Bukti */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Unggah Foto Bukti (Opsional, Maksimal 3 Foto)
            </label>
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-[#2563EB]">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      Pilih foto dari perangkat Anda
                    </p>
                    <p className="text-xs text-slate-500">
                      Format JPG, PNG, atau WEBP · Maksimal 5 MB per foto
                    </p>
                  </div>
                </div>
                <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 transition-colors whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Pilih Foto ({totalPhotos}/3)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={totalPhotos >= 3}
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>
              </div>

              {(existingUrls.length > 0 || pendingFiles.length > 0) && (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {existingUrls.map((url, idx) => (
                    <div
                      key={url}
                      className="relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-white"
                    >
                      <img
                        src={url}
                        alt={`Foto bukti ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeExistingUrl(idx)}
                        aria-label="Hapus foto"
                        className="absolute top-1.5 right-1.5 rounded-md bg-[#0F172A]/80 p-1 text-white hover:bg-[#DC2626] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {pendingFiles.map((item, idx) => (
                    <div
                      key={item.preview}
                      className="relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-white"
                    >
                      <img
                        src={item.preview}
                        alt={`Pratinjau foto ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePendingFile(idx)}
                        aria-label="Hapus pratinjau foto"
                        className="absolute top-1.5 right-1.5 rounded-md bg-[#0F172A]/80 p-1 text-white hover:bg-[#DC2626] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 8. Pilihan Laporan Anonim */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
            <input
              id="anon-checkbox"
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
            />
            <label htmlFor="anon-checkbox" className="cursor-pointer flex-1">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <Shield className="h-4 w-4 text-[#2563EB]" />
                Kirim sebagai Laporan Anonim
              </span>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Nama dan kelas Anda akan disembunyikan dari tampilan pengelolaan biasa. Anda tetap
                dapat memantau perkembangan laporan melalui akun pribadi Anda.
              </p>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Mengirim...'
                  : editId
                  ? 'Simpan Perubahan'
                  : 'Kirim Laporan'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
