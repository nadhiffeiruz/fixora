import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Tag, MapPin, X, AlertTriangle } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import { useToast } from '../context/ToastContext.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import type { Category, LocationItem } from '../types.ts';

type EntityKind = 'category' | 'location';

export function AdminKategoriLokasiPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<EntityKind>('category');
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete & Reassign modal
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    usageCount: number;
  } | null>(null);
  const [reassignId, setReassignId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, locRes] = await Promise.all([
        apiFetch<{ items: Category[] }>('/api/categories'),
        apiFetch<{ items: LocationItem[] }>('/api/locations'),
      ]);
      setCategories(catRes.items);
      setLocations(locRes.items);
    } catch {
      showToast('Gagal memuat data kategori dan lokasi', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditId(null);
    setFormName('');
    setFormDesc('');
    setModalOpen(true);
  };

  const openEditModal = (id: string, name: string, description: string) => {
    setEditId(id);
    setFormName(name);
    setFormDesc(description);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const endpoint = activeTab === 'category' ? '/api/categories' : '/api/locations';
    try {
      if (editId) {
        await apiFetch(`${endpoint}/${editId}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: formName.trim(), description: formDesc.trim() }),
        });
        showToast(
          activeTab === 'category' ? 'Kategori berhasil diperbarui' : 'Lokasi berhasil diperbarui',
          'success'
        );
      } else {
        await apiFetch(endpoint, {
          method: 'POST',
          body: JSON.stringify({ name: formName.trim(), description: formDesc.trim() }),
        });
        showToast(
          activeTab === 'category' ? 'Kategori baru ditambahkan' : 'Lokasi baru ditambahkan',
          'success'
        );
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(
        'Gagal menyimpan data',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (id: string, name: string, usageCount: number) => {
    const others =
      activeTab === 'category'
        ? categories.filter((c) => c.categoryId !== id)
        : locations.filter((l) => l.locationId !== id);

    if (usageCount > 0 && others.length === 0) {
      showToast(
        'Tidak dapat menghapus item terakhir',
        'warning',
        'Tambahkan item pengganti terlebih dahulu sebelum menghapus item yang masih digunakan.'
      );
      return;
    }

    setDeleteTarget({ id, name, usageCount });
    if (others.length > 0) {
      setReassignId(
        activeTab === 'category'
          ? (others[0] as Category).categoryId
          : (others[0] as LocationItem).locationId
      );
    } else {
      setReassignId('');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const endpoint =
      activeTab === 'category'
        ? `/api/categories/${deleteTarget.id}`
        : `/api/locations/${deleteTarget.id}`;
    try {
      await apiFetch(endpoint, {
        method: 'DELETE',
        body:
          deleteTarget.usageCount > 0
            ? JSON.stringify({ reassignTo: reassignId })
            : undefined,
      });
      showToast(
        activeTab === 'category' ? 'Kategori berhasil dihapus' : 'Lokasi berhasil dihapus',
        'success'
      );
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(
        'Gagal menghapus data',
        'error',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeleting(false);
    }
  };

  const currentItems =
    activeTab === 'category'
      ? categories.map((c) => ({
          id: c.categoryId,
          name: c.name,
          description: c.description,
          usageCount: c.usageCount,
        }))
      : locations.map((l) => ({
          id: l.locationId,
          name: l.name,
          description: l.description,
          usageCount: l.usageCount,
        }));

  const otherChoices =
    deleteTarget && activeTab === 'category'
      ? categories
          .filter((c) => c.categoryId !== deleteTarget.id)
          .map((c) => ({ id: c.categoryId, name: c.name }))
      : deleteTarget
      ? locations
          .filter((l) => l.locationId !== deleteTarget.id)
          .map((l) => ({ id: l.locationId, name: l.name }))
      : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">
            Manajemen Kategori & Lokasi Sekolah
          </h2>
          <p className="text-sm text-slate-600">
            Perubahan di sini langsung tersinkronisasi dengan formulir pelaporan siswa.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors self-start whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{activeTab === 'category' ? 'Tambah Kategori' : 'Tambah Lokasi'}</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('category')}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'category'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-600 hover:text-[#0F172A]'
          }`}
        >
          <Tag className="h-4 w-4" />
          <span>Kategori Laporan ({categories.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('location')}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'location'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-600 hover:text-[#0F172A]'
          }`}
        >
          <MapPin className="h-4 w-4" />
          <span>Lokasi Sekolah ({locations.length})</span>
        </button>
      </div>

      {/* List Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">
                    {activeTab === 'category' ? 'Nama Kategori' : 'Nama Lokasi'}
                  </th>
                  <th className="py-3 px-5">Deskripsi</th>
                  <th className="py-3 px-5 text-right">Laporan Terkait</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {currentItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#0F172A]">{item.name}</td>
                    <td className="py-3.5 px-5 text-xs text-slate-600 max-w-md">
                      {item.description || '-'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {item.usageCount}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item.id, item.name, item.description)}
                          title="Ubah"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDelete(item.id, item.name, item.usageCount)}
                          title="Hapus"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0F172A]">
                {editId
                  ? activeTab === 'category'
                    ? 'Ubah Kategori'
                    : 'Ubah Lokasi'
                  : activeTab === 'category'
                  ? 'Tambah Kategori Baru'
                  : 'Tambah Lokasi Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                  Nama {activeTab === 'category' ? 'Kategori' : 'Lokasi'}{' '}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={
                    activeTab === 'category'
                      ? 'Contoh: Jaringan & WiFi Sekolah'
                      : 'Contoh: Ruang UKS'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Penjelasan singkat untuk membantu siswa memilih..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete with Reassignment when usageCount > 0 */}
      {deleteTarget && deleteTarget.usageCount === 0 && (
        <ConfirmDialog
          open
          title={`Hapus ${activeTab === 'category' ? 'Kategori' : 'Lokasi'}?`}
          description={`Anda yakin ingin menghapus "${deleteTarget.name}"? Item ini belum digunakan oleh laporan mana pun.`}
          confirmLabel="Ya, Hapus"
          variant="danger"
          loading={deleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {deleteTarget && deleteTarget.usageCount > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-[#F59E0B]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Data Masih Digunakan ({deleteTarget.usageCount} Laporan)
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  "{deleteTarget.name}" tidak dapat langsung dihapus karena masih terhubung dengan{' '}
                  {deleteTarget.usageCount} laporan. Pilih pengganti untuk memindahkan laporan
                  tersebut secara aman:
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Pindahkan ke {activeTab === 'category' ? 'Kategori' : 'Lokasi'} Pengganti
              </label>
              <select
                value={reassignId}
                onChange={(e) => setReassignId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                {otherChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Memindahkan...' : 'Pindahkan & Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
