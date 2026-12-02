import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { formatTanggalWaktu } from '../lib/format.ts';
import { useToast } from '../context/ToastContext.tsx';
import type { NotificationItem } from '../types.ts';

export function NotifikasiPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>(
        '/api/notifications'
      );
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      showToast('Gagal memuat daftar notifikasi', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkAll = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast('Semua notifikasi ditandai sudah dibaca', 'success');
    } catch {
      showToast('Gagal memperbarui notifikasi', 'error');
    }
  };

  const handleOpen = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await apiFetch(`/api/notifications/${item.notificationId}/read`, { method: 'PATCH' });
        setItems((prev) =>
          prev.map((n) =>
            n.notificationId === item.notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    if (item.reportId) {
      navigate(`/laporan/${item.reportId}`);
    }
  };

  const visibleItems = filter === 'unread' ? items.filter((i) => !i.isRead) : items;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Daftar Notifikasi</h2>
          <p className="text-sm text-slate-600 tabular-nums">
            {unreadCount} notifikasi belum dibaca
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === 'all' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === 'unread' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Belum Dibaca
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] whitespace-nowrap"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Tandai Semua Dibaca</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-lg bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Bell className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[#0F172A]">Tidak Ada Notifikasi</p>
            <p className="mt-1 text-xs text-slate-500">
              {filter === 'unread'
                ? 'Semua notifikasi Anda sudah dibaca.'
                : 'Pembaruan laporan akan muncul secara otomatis di sini.'}
            </p>
          </div>
        ) : (
          visibleItems.map((item) => (
            <div
              key={item.notificationId}
              className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                !item.isRead ? 'bg-[#EFF6FF]/60' : 'hover:bg-slate-50'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                  {!item.isRead && (
                    <span className="rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Baru
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">{item.message}</p>
                <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                  {formatTanggalWaktu(item.createdAt)}
                </p>
              </div>
              {item.reportId && (
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] shrink-0 self-start sm:self-center"
                >
                  <span>Buka Laporan</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
