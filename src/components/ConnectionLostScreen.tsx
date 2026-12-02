import { WifiOff, RefreshCw } from 'lucide-react';
import { Logo } from './Logo.tsx';

interface ConnectionLostScreenProps {
  onRetry: () => void;
  retrying?: boolean;
}

export function ConnectionLostScreen({ onRetry, retrying = false }: ConnectionLostScreenProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]">
          <WifiOff className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#0F172A]">Koneksi Database Terputus</h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Aplikasi FIXORA tidak dapat terhubung ke server atau database sekolah saat ini.
          Pastikan layanan server aktif lalu coba hubungkan kembali.
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? 'Menghubungkan...' : 'Coba Hubungkan Ulang'}</span>
        </button>
      </div>
    </div>
  );
}
