import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, GraduationCap, ShieldAlert, ArrowRight } from 'lucide-react';
import { Logo } from '../components/Logo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiError } from '../lib/api.ts';

type AuthMode = 'login' | 'register' | 'bootstrap';

export function AuthPage({ defaultMode = 'login' }: { defaultMode?: 'login' | 'register' }) {
  const { health, login, register, bootstrapAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [kelas, setKelas] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [imgError, setImgError] = useState(false);

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const loggedUser = await login(email, password);
        showToast(`Selamat datang kembali, ${loggedUser.nama}`, 'success');
        navigate(loggedUser.role === 'admin' ? '/admin' : '/siswa');
      } else if (mode === 'register') {
        const createdUser = await register(nama, email, password, kelas);
        showToast('Pendaftaran akun siswa berhasil!', 'success');
        navigate(createdUser.role === 'admin' ? '/admin' : '/siswa');
      } else {
        const adminUser = await bootstrapAdmin(nama, email, password, passcode);
        showToast('Akun administrator pertama berhasil diaktivasi.', 'success');
        navigate(adminUser.role === 'admin' ? '/admin' : '/siswa');
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat terhubung ke server. Silakan coba beberapa saat lagi.';
      setErrorMsg(msg);
      showToast('Gagal memproses akun', 'error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid lg:grid-cols-12 items-stretch">
      {/* Left Architectural Visual Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#0F172A] text-white flex-col justify-between overflow-hidden">
        {!imgError ? (
          <img
            src="/src/assets/images/fixora_campus_hero_1795964525975.jpg"
            alt="Lingkungan gedung sekolah modern FIXORA"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#2563EB]/40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/65 to-[#0F172A]/40" />

        <div className="relative z-10 p-10">
          <Logo variant="light" />
        </div>

        <div className="relative z-10 p-10 max-w-lg">
          <p className="text-xs font-semibold tracking-wide text-blue-300 mb-3">
            SISTEM PELAPORAN & FASILITAS SEKOLAH
          </p>
          <h1 className="text-3xl font-bold tracking-tight leading-tight [text-wrap:balance]">
            Laporkan Masalah, Wujudkan Perubahan.
          </h1>
          <p className="mt-4 text-sm text-slate-200 leading-relaxed">
            Platform resmi bagi siswa untuk menyampaikan laporan kerusakan fasilitas, aspirasi,
            dan pengaduan sekolah secara transparan serta terpantau hingga tuntas.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
            <div>
              <p className="text-lg font-bold font-mono tabular-nums">6 Tahap</p>
              <p className="text-xs text-slate-300 mt-0.5">Pelacakan status</p>
            </div>
            <div>
              <p className="text-lg font-bold font-mono tabular-nums">Anonim</p>
              <p className="text-xs text-slate-300 mt-0.5">Privasi terjaga</p>
            </div>
            <div>
              <p className="text-lg font-bold font-mono tabular-nums">Terdata</p>
              <p className="text-xs text-slate-300 mt-0.5">Nomor tiket unik</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
            <p className="mt-2 text-xs text-slate-600">
              Laporkan Masalah, Wujudkan Perubahan.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            {/* Segmented Mode Tabs */}
            <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className={`flex-1 rounded-md py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('register')}
                className={`flex-1 rounded-md py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Daftar Siswa
              </button>
              {!health.hasAdmin && (
                <button
                  type="button"
                  onClick={() => handleModeChange('bootstrap')}
                  className={`flex-1 rounded-md py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === 'bootstrap'
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-[#2563EB] hover:text-[#0F172A]'
                  }`}
                >
                  Setup Admin
                </button>
              )}
            </div>

            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#0F172A]">
                {mode === 'login'
                  ? 'Masuk ke FIXORA'
                  : mode === 'register'
                  ? 'Registrasi Akun Siswa'
                  : 'Aktivasi Administrator Pertama'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {mode === 'login'
                  ? 'Gunakan email dan kata sandi sekolah Anda untuk melanjutkan.'
                  : mode === 'register'
                  ? 'Buat akun siswa untuk mulai mengirim dan memantau laporan fasilitas.'
                  : 'Belum ada admin terdaftar. Daftarkan akun administrator utama sekolah.'}
              </p>
            </div>

            {!health.hasAdmin && mode !== 'bootstrap' && (
              <div className="mb-5 rounded-lg border border-blue-200 bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A] flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#2563EB] mt-0.5" />
                <div>
                  <p className="font-semibold">Sistem belum memiliki Administrator.</p>
                  <p className="mt-0.5 text-slate-700">
                    Pengelola sekolah dapat memilih tab{' '}
                    <button
                      type="button"
                      onClick={() => handleModeChange('bootstrap')}
                      className="font-semibold text-[#2563EB] underline"
                    >
                      Setup Admin
                    </button>{' '}
                    untuk mengaktifkan akun admin pertama.
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode !== 'login' && (
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Contoh: Nadia Putri Pratama"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                    Kelas
                  </label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={40}
                      value={kelas}
                      onChange={(e) => setKelas(e.target.value)}
                      placeholder="Contoh: XI IPA 2"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@sekolah.sch.id"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'bootstrap' ? 8 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'bootstrap' ? 'Minimal 8 karakter' : 'Minimal 6 karakter'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'bootstrap' && health.requiresPasscode && (
                <div>
                  <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
                    Kode Otorisasi Admin
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Masukkan kode otorisasi dari pengelola sistem"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Memproses...'
                    : mode === 'login'
                    ? 'Masuk Sekarang'
                    : mode === 'register'
                    ? 'Daftar sebagai Siswa'
                    : 'Aktifkan Akun Admin'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {mode === 'register' && (
              <p className="mt-4 text-center text-xs text-slate-500">
                Pendaftaran publik hanya untuk akun Siswa. Hak akses Administrator dikelola
                secara terpisah demi keamanan sekolah.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
