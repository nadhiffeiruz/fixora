import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  ClipboardList,
  Bell,
  UserCircle,
  LogOut,
  Menu,
  X,
  FolderKanban,
  Users,
  History,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { formatWaktuRelatif } from '../lib/format.ts';
import type { NotificationItem } from '../types.ts';
import { Logo } from './Logo.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>(
        '/api/notifications'
      );
      setNotifications(data.items);
      setUnreadCount(data.unreadCount);
    } catch {
      // Ignore silent polling errors
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (!user) return null;

  const isAdmin = user.role === 'admin';

  const navItems: NavItem[] = isAdmin
    ? [
        { to: '/admin', label: 'Dashboard Admin', icon: LayoutDashboard },
        { to: '/admin/laporan', label: 'Manajemen Laporan', icon: ClipboardList },
        { to: '/admin/kategori-lokasi', label: 'Kategori & Lokasi', icon: FolderKanban },
        { to: '/admin/pengguna', label: 'Data Siswa', icon: Users },
        { to: '/admin/aktivitas', label: 'Riwayat Aktivitas', icon: History },
        { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
        { to: '/profil', label: 'Profil Akun', icon: UserCircle },
      ]
    : [
        { to: '/siswa', label: 'Dashboard Saya', icon: LayoutDashboard },
        { to: '/buat-laporan', label: 'Buat Laporan', icon: FilePlus2 },
        { to: '/riwayat', label: 'Riwayat Laporan', icon: ClipboardList },
        { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
        { to: '/profil', label: 'Profil Akun', icon: UserCircle },
      ];

  const pageTitleMap: Array<{ prefix: string; title: string }> = [
    { prefix: '/admin/laporan', title: 'Manajemen Laporan' },
    { prefix: '/admin/kategori-lokasi', title: 'Kategori & Lokasi Sekolah' },
    { prefix: '/admin/pengguna', title: 'Manajemen Data Siswa' },
    { prefix: '/admin/aktivitas', title: 'Riwayat Aktivitas Admin' },
    { prefix: '/admin', title: 'Dashboard Administrator' },
    { prefix: '/buat-laporan', title: 'Formulir Laporan Baru' },
    { prefix: '/riwayat', title: 'Riwayat Laporan Saya' },
    { prefix: '/laporan/', title: 'Detail & Pelacakan Laporan' },
    { prefix: '/notifikasi', title: 'Pusat Notifikasi' },
    { prefix: '/profil', title: 'Profil Akun' },
    { prefix: '/siswa', title: 'Dashboard Siswa' },
  ];

  const currentTitle =
    pageTitleMap.find((p) => location.pathname.startsWith(p.prefix))?.title || 'FIXORA';

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      showToast('Gagal menandai notifikasi', 'error');
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await apiFetch(`/api/notifications/${item.notificationId}/read`, { method: 'PATCH' });
        setNotifications((prev) =>
          prev.map((n) =>
            n.notificationId === item.notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    setNotifOpen(false);
    if (item.reportId) {
      navigate(`/laporan/${item.reportId}`);
    } else {
      navigate('/notifikasi');
    }
  };

  const handleLogout = () => {
    logout();
    showToast('Anda telah keluar dari sistem FIXORA.', 'info');
    navigate('/masuk');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F172A] text-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <Link to={isAdmin ? '/admin' : '/siswa'} className="focus:outline-none">
          <Logo variant="light" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-slate-800/80">
        <p className="text-xs font-medium text-slate-400">
          {isAdmin ? 'Panel Administrator' : 'Portal Pelaporan Siswa'}
        </p>
        <p className="mt-1 text-sm font-semibold text-white truncate">{user.nama}</p>
        <p className="text-xs text-slate-400 truncate">{user.kelas}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isExactDashboard = item.to === '/admin' || item.to === '/siswa';
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={isExactDashboard}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.to === '/notifikasi' && unreadCount > 0 && (
                <span className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-mono tabular-nums text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-300 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-[#0F172A] truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isAdmin && (
              <Link
                to="/buat-laporan"
                className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Buat Laporan</span>
              </Link>
            )}

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Buka daftar notifikasi"
                className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#0F172A] transition-colors"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-md bg-[#DC2626] px-1 text-[11px] font-semibold font-mono tabular-nums text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-[#0F172A]">Notifikasi</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>Tandai semua dibaca</span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        Belum ada notifikasi saat ini.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((item) => (
                        <button
                          key={item.notificationId}
                          type="button"
                          onClick={() => handleNotificationClick(item)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !item.isRead ? 'bg-[#EFF6FF]/60' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-[#0F172A]">{item.title}</p>
                            {!item.isRead && (
                              <span className="shrink-0 text-[11px] font-semibold text-[#2563EB]">
                                Baru
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{item.message}</p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatWaktuRelatif(item.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center">
                    <Link
                      to="/notifikasi"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Lihat Semua Notifikasi
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/profil"
              className="hidden md:flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 transition-colors"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EFF6FF] text-xs font-bold text-[#2563EB]">
                {user.nama.charAt(0).toUpperCase()}
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-[#0F172A] leading-tight max-w-[130px] truncate">
                  {user.nama}
                </p>
                <p className="text-[11px] text-slate-500 leading-tight">
                  {isAdmin ? 'Admin' : user.kelas}
                </p>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
