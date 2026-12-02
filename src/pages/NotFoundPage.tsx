import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function NotFoundPage() {
  const { user } = useAuth();
  const homePath = user ? (user.role === 'admin' ? '/admin' : '/siswa') : '/masuk';

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
          <FileQuestion className="h-6 w-6" />
        </div>
        <p className="font-mono text-sm font-semibold text-[#2563EB]">404</p>
        <h1 className="mt-1 text-xl font-bold text-[#0F172A]">Halaman Tidak Ditemukan</h1>
        <p className="mt-2 text-sm text-slate-600">
          Alamat halaman yang Anda tuju tidak tersedia atau telah dipindahkan.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>
    </div>
  );
}
