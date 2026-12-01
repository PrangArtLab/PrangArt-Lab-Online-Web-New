import { CheckCircle2, Eye, EyeOff, KeyRound, LogIn, Mail, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useStudio, type AuthRole } from '../context/StudioContext';
import { StudioBrandLogo } from './StudioBrandMarks';

interface ClientAuthCardProps {
  initialRole?: AuthRole;
  showRoleTabs?: boolean;
  onSuccess?: (resolvedRole: AuthRole) => void;
  compactTitle?: string;
}

type EmailAuthMode = 'login' | 'register' | 'reset';

function GoogleLogoSvg() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function ClientAuthCard({
  initialRole = 'client',
  showRoleTabs = true,
  onSuccess,
  compactTitle,
}: ClientAuthCardProps) {
  const {
    unverifiedAuth,
    loginWithGoogle,
    loginWithEmailPassword,
    registerWithEmailPassword,
    sendResetPasswordEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    cancelUnverifiedSession,
    showToast,
  } = useStudio();

  const [roleTab, setRoleTab] = useState<AuthRole>(initialRole);
  const [emailMode, setEmailMode] = useState<EmailAuthMode>('login');
  const [name, setName] = useState('');
  const [wa, setWa] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    setRoleTab(initialRole);
    if (initialRole === 'admin') {
      setEmailMode('login');
    }
    setErrorMsg('');
    setInfoMsg('');
  }, [initialRole]);

  const switchRole = (nextRole: AuthRole) => {
    setRoleTab(nextRole);
    if (nextRole === 'admin' && emailMode === 'register') {
      setEmailMode('login');
    }
    setErrorMsg('');
    setInfoMsg('');
  };

  const switchEmailMode = (nextMode: EmailAuthMode) => {
    setEmailMode(nextMode);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      const resolved = await loginWithGoogle(roleTab);
      onSuccess?.(resolved);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      setErrorMsg(msg);
      showToast('Gagal Masuk', msg, 'error');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      if (emailMode === 'reset') {
        await sendResetPasswordEmail(email);
        setInfoMsg(`Tautan atur ulang kata sandi telah dikirim ke ${email.trim().toLowerCase()}.`);
        setEmailMode('login');
        return;
      }

      if (emailMode === 'register' && roleTab === 'client') {
        const outcome = await registerWithEmailPassword(name, email, password, wa);
        if (outcome === 'client') {
          onSuccess?.('client');
        }
        return;
      }

      const resolved = await loginWithEmailPassword(email, password, roleTab);
      onSuccess?.(resolved);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Autentikasi gagal diproses.';
      setErrorMsg(msg);
      showToast('Autentikasi Gagal', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const resolved = await refreshVerificationStatus();
      if (resolved) {
        onSuccess?.(resolved);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memeriksa status verifikasi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await resendVerificationEmail();
      setInfoMsg('Email verifikasi baru telah dikirim ke kotak masuk Anda.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim ulang email verifikasi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500 transition-colors';

  // Verification gate for newly registered unverified email/password accounts
  if (unverifiedAuth) {
    return (
      <div className="w-full max-w-md mx-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_18px_36px_-18px_rgba(15,23,42,0.12)] dark:shadow-none space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
              Menunggu Verifikasi Email
            </p>
            <h2 className="text-xl font-display font-bold text-slate-950 dark:text-slate-100">
              Verifikasi alamat email Anda
            </h2>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <p>
            Kami telah mengirimkan tautan aktivasi ke{' '}
            <strong className="text-slate-950 dark:text-slate-100">{unverifiedAuth.email}</strong>.
          </p>
          <p>
            Buka email tersebut (periksa juga folder Spam/Promosi), klik tautan konfirmasi, lalu tekan tombol di bawah ini untuk langsung masuk ke dashboard.
          </p>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {errorMsg}
          </p>
        )}
        {infoMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{infoMsg}</p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleCheckVerified()}
            className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? 'Memeriksa Status...' : 'Saya Sudah Verifikasi'}</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleResendVerification()}
              className="py-2.5 px-3 rounded-xl border border-slate-300/90 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Kirim Ulang</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void cancelUnverifiedSession()}
              className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_18px_36px_-18px_rgba(15,23,42,0.12)] dark:shadow-none space-y-5">
      {/* Top Role Switch: Akun Klien | Admin PrangArt Lab */}
      {showRoleTabs && (
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-950 border border-slate-200/90 dark:border-slate-800"
          role="tablist"
          aria-label="Pilih jenis portal masuk"
        >
          <button
            type="button"
            role="tab"
            aria-selected={roleTab === 'client'}
            onClick={() => switchRole('client')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              roleTab === 'client'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            Akun Klien
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleTab === 'admin'}
            onClick={() => switchRole('admin')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              roleTab === 'admin'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            Admin PrangArt Lab
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 flex items-center justify-center p-1.5 shrink-0">
          <StudioBrandLogo kind="emblem" variant="auto" className="w-8 h-8" />
        </div>
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400 block">
            {roleTab === 'admin' ? 'Panel Admin · Akses Terbatas' : 'Portal Klien · PrangArt Lab'}
          </span>
          <h2 className="text-xl font-display font-bold text-slate-950 dark:text-slate-100 leading-tight">
            {compactTitle && roleTab === 'client'
              ? compactTitle
              : roleTab === 'admin'
              ? 'Masuk Admin PrangArt Lab'
              : emailMode === 'register'
              ? 'Daftar Akun Klien Baru'
              : emailMode === 'reset'
              ? 'Atur Ulang Kata Sandi'
              : 'Masuk ke PrangArt Lab'}
          </h2>
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        {roleTab === 'admin'
          ? 'Masuk menggunakan email resmi pengelola studio untuk mengelola proyek, verifikasi pembayaran, tarif, dan konten situs.'
          : emailMode === 'register'
          ? 'Buat akun baru menggunakan email aktif Anda agar progres karya, kontrak, dan master file tersimpan rapi.'
          : emailMode === 'reset'
          ? 'Masukkan email akun yang terdaftar untuk menerima tautan pemulihan kata sandi berbahasa Indonesia.'
          : 'Pilih metode masuk yang paling nyaman: langsung dengan Akun Google atau menggunakan Email & Kata Sandi.'}
      </p>

      {/* Primary Option 1: Google Sign-In */}
      {emailMode !== 'reset' && (
        <button
          type="button"
          disabled={googleLoading || loading}
          onClick={() => void handleGoogleSignIn()}
          className="w-full py-3 px-4 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800/70 disabled:opacity-60 text-slate-900 dark:text-slate-100 text-sm font-semibold transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none"
        >
          <GoogleLogoSvg />
          <span>
            {googleLoading
              ? 'Menghubungkan ke Google...'
              : roleTab === 'admin'
              ? 'Masuk Admin dengan Google'
              : 'Lanjutkan dengan Akun Google'}
          </span>
        </button>
      )}

      {/* Divider */}
      {emailMode !== 'reset' && (
        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-slate-200/80 dark:border-slate-800" />
          <span className="shrink-0 px-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            atau gunakan email &amp; kata sandi
          </span>
          <div className="flex-grow border-t border-slate-200/80 dark:border-slate-800" />
        </div>
      )}

      {/* Sub-mode Toggle for Client Email Auth */}
      {roleTab === 'client' && emailMode !== 'reset' && (
        <div className="flex items-center justify-between text-xs border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => switchEmailMode('login')}
              className={`font-semibold pb-1 border-b-2 transition-colors cursor-pointer ${
                emailMode === 'login'
                  ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 dark:border-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => switchEmailMode('register')}
              className={`font-semibold pb-1 border-b-2 transition-colors cursor-pointer ${
                emailMode === 'register'
                  ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 dark:border-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Daftar Baru
            </button>
          </div>
          {emailMode === 'login' && (
            <button
              type="button"
              onClick={() => switchEmailMode('reset')}
              className="text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Lupa sandi?
            </button>
          )}
        </div>
      )}

      {/* Email / Password / Register / Reset Form */}
      <form onSubmit={handleEmailSubmit} className="space-y-3.5">
        {roleTab === 'client' && emailMode === 'register' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap / Sanggar *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Sanggar Tari Mahakam"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nomor WhatsApp (Opsional)
              </label>
              <input
                type="tel"
                value={wa}
                onChange={(e) => setWa(e.target.value)}
                placeholder="0812xxxxxxxx"
                className={`${inputCls} font-mono`}
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            {roleTab === 'admin' ? 'Email Pengelola Studio *' : 'Alamat Email *'}
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={roleTab === 'admin' ? 'prangart.lab@gmail.com' : 'nama@email.com'}
            className={inputCls}
          />
        </div>

        {emailMode !== 'reset' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kata Sandi *
              </label>
              {roleTab === 'admin' && (
                <button
                  type="button"
                  onClick={() => switchEmailMode('reset')}
                  className="text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Lupa sandi?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={emailMode === 'register' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400 leading-relaxed" role="alert">
            {errorMsg}
          </p>
        )}
        {infoMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 leading-relaxed">
            {infoMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-[0_8px_18px_-6px_rgba(79,70,229,0.45)] dark:shadow-none disabled:opacity-60 text-white text-sm font-semibold transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {emailMode === 'register' ? (
            <UserPlus className="w-4 h-4" />
          ) : emailMode === 'reset' ? (
            <KeyRound className="w-4 h-4" />
          ) : (
            <LogIn className="w-4 h-4" />
          )}
          <span>
            {loading
              ? 'Memproses...'
              : emailMode === 'register'
              ? 'Daftar & Kirim Verifikasi'
              : emailMode === 'reset'
              ? 'Kirim Email Atur Ulang Sandi'
              : roleTab === 'admin'
              ? 'Masuk ke Panel Admin'
              : 'Masuk dengan Email'}
          </span>
        </button>

        {emailMode === 'reset' && (
          <button
            type="button"
            onClick={() => switchEmailMode('login')}
            className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 cursor-pointer"
          >
            Kembali ke Formulir Masuk
          </button>
        )}
      </form>

      {/* Bottom Help / Guidance */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        {roleTab === 'client' ? (
          emailMode === 'register' ? (
            <>
              <span>Sudah memiliki akun?</span>
              <button
                type="button"
                onClick={() => switchEmailMode('login')}
                className="font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Masuk sekarang
              </button>
            </>
          ) : (
            <>
              <span>Belum punya akun PrangArt Lab?</span>
              <button
                type="button"
                onClick={() => switchEmailMode('register')}
                className="font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Daftar akun
              </button>
            </>
          )
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Terverifikasi otomatis untuk email resmi pengelola studio.</span>
          </div>
        )}
      </div>
    </div>
  );
}
