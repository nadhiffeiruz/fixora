import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { AppShell } from './components/AppShell.tsx';
import { ConnectionLostScreen } from './components/ConnectionLostScreen.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { SiswaDashboard } from './pages/SiswaDashboard.tsx';
import { BuatLaporanPage } from './pages/BuatLaporanPage.tsx';
import { RiwayatLaporanPage } from './pages/RiwayatLaporanPage.tsx';
import { DetailLaporanPage } from './pages/DetailLaporanPage.tsx';
import { ProfilPage } from './pages/ProfilPage.tsx';
import { NotifikasiPage } from './pages/NotifikasiPage.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLaporanPage } from './pages/AdminLaporanPage.tsx';
import { AdminKategoriLokasiPage } from './pages/AdminKategoriLokasiPage.tsx';
import { AdminPenggunaPage } from './pages/AdminPenggunaPage.tsx';
import { AdminAktivitasPage } from './pages/AdminAktivitasPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import type { UserRole } from './types.ts';

function ProtectedShell({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/masuk" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/siswa'} replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function AppRoutes() {
  const { user, loading, health, checkConnection } = useAuth();

  if (loading && !health.checked) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-[#2563EB]" />
        <p className="text-sm font-medium text-slate-600">Menghubungkan ke sistem FIXORA...</p>
      </div>
    );
  }

  if (!health.connected) {
    return <ConnectionLostScreen onRetry={checkConnection} retrying={loading} />;
  }

  const defaultHome = user ? (user.role === 'admin' ? '/admin' : '/siswa') : '/masuk';

  return (
    <Routes>
      <Route path="/" element={<Navigate to={defaultHome} replace />} />
      <Route
        path="/masuk"
        element={user ? <Navigate to={defaultHome} replace /> : <AuthPage defaultMode="login" />}
      />
      <Route
        path="/daftar"
        element={user ? <Navigate to={defaultHome} replace /> : <AuthPage defaultMode="register" />}
      />

      {/* Siswa Routes */}
      <Route
        path="/siswa"
        element={
          <ProtectedShell allowedRoles={['siswa']}>
            <SiswaDashboard />
          </ProtectedShell>
        }
      />
      <Route
        path="/buat-laporan"
        element={
          <ProtectedShell allowedRoles={['siswa']}>
            <BuatLaporanPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/riwayat"
        element={
          <ProtectedShell allowedRoles={['siswa']}>
            <RiwayatLaporanPage />
          </ProtectedShell>
        }
      />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedShell allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/laporan"
        element={
          <ProtectedShell allowedRoles={['admin']}>
            <AdminLaporanPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/kategori-lokasi"
        element={
          <ProtectedShell allowedRoles={['admin']}>
            <AdminKategoriLokasiPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/pengguna"
        element={
          <ProtectedShell allowedRoles={['admin']}>
            <AdminPenggunaPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/aktivitas"
        element={
          <ProtectedShell allowedRoles={['admin']}>
            <AdminAktivitasPage />
          </ProtectedShell>
        }
      />

      {/* Shared Authenticated Routes */}
      <Route
        path="/laporan/:id"
        element={
          <ProtectedShell allowedRoles={['siswa', 'admin']}>
            <DetailLaporanPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/notifikasi"
        element={
          <ProtectedShell allowedRoles={['siswa', 'admin']}>
            <NotifikasiPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/profil"
        element={
          <ProtectedShell allowedRoles={['siswa', 'admin']}>
            <ProfilPage />
          </ProtectedShell>
        }
      />

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
