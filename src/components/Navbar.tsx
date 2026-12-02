import { ChevronDown, LayoutDashboard, LogIn, LogOut, Monitor, Moon, ShieldCheck, Sun, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { StudioBrandLogo } from './StudioBrandMarks';

export function Navbar() {
  const { mode, setMode } = useTheme();
  const {
    clientUser,
    adminToken,
    adminProfile,
    clientUnreadCount,
    adminUnreadCount,
    openAuthModal,
    logoutClient,
    logoutAdmin,
  } = useStudio();
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const isAdmin = Boolean(adminToken);
  const isLoggedIn = isAdmin || Boolean(clientUser);
  const dashboardPath = isAdmin ? '/admin' : '/klien';
  const totalUnread = isAdmin ? adminUnreadCount : clientUnreadCount;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors border-b-2 ${
      isActive
        ? 'text-indigo-700 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400'
        : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-950 dark:hover:text-slate-100'
    }`;

  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Mode Terang' },
    { value: 'dark', label: 'Mode Gelap' },
    { value: 'auto', label: 'Ikuti Perangkat' },
  ];

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    if (isAdmin) {
      await logoutAdmin();
    } else {
      await logoutClient();
    }
    navigate('/');
  };

  return (
    <>
      <header className="no-print sticky top-0 z-40 h-16 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-none">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-slate-950 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <StudioBrandLogo kind="emblem" variant="auto" className="w-8 h-8 shrink-0" />
            <span>PrangArt Lab</span>
          </Link>

          {/* Zone 2: Clean Public Links (plus Dashboard when signed in) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navigasi utama">
            <NavLink to="/" end className={navLinkClass}>
              Beranda
            </NavLink>
            <NavLink to="/portofolio" className={navLinkClass}>
              Portofolio
            </NavLink>
            <NavLink to="/pemesanan" className={navLinkClass}>
              {isAdmin ? 'Edit Spesifikasi' : 'Pemesanan'}
            </NavLink>
            {isLoggedIn && (
              <NavLink to={dashboardPath} className={navLinkClass}>
                {isAdmin ? 'Dashboard Admin' : 'Dashboard'}
              </NavLink>
            )}
          </nav>

          {/* Zone 3: Theme + Single Primary Action (Masuk / Account Menu) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative" ref={themeMenuRef}>
              <button
                type="button"
                onClick={() => setThemeMenuOpen((o) => !o)}
                aria-label="Pilih tema tampilan"
                className="h-9 w-9 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors flex items-center justify-center cursor-pointer"
              >
                {mode === 'dark' ? (
                  <Moon className="w-4 h-4" />
                ) : mode === 'light' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Monitor className="w-4 h-4" />
                )}
              </button>
              {themeMenuOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.14)] dark:shadow-lg py-1 z-50">
                  {themeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setMode(opt.value);
                        setThemeMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        mode === opt.value
                          ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isLoggedIn ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  aria-expanded={accountMenuOpen}
                  className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 shadow-[0_1px_2px_rgba(79,70,229,0.28)] dark:shadow-none text-white text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="max-w-[110px] truncate">
                    {isAdmin
                      ? 'Admin PrangArt Lab'
                      : clientUser?.name.split(' ')[0] || 'Akun'}
                  </span>
                  {totalUnread > 0 && (
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white tabular-nums">
                      {totalUnread}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_14px_32px_-8px_rgba(15,23,42,0.16)] dark:shadow-lg py-1.5 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 space-y-0.5">
                      <p className="text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        {isAdmin ? 'Admin PrangArt Lab' : 'Akun Klien'}
                      </p>
                      <p className="text-xs font-semibold text-slate-950 dark:text-slate-100 truncate">
                        {isAdmin ? adminProfile?.name || 'Admin PrangArt Lab' : clientUser?.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isAdmin ? adminProfile?.email : clientUser?.email}
                      </p>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          navigate(dashboardPath);
                        }}
                        className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <LayoutDashboard className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          <span>{isAdmin ? 'Buka Panel Admin' : 'Buka Dashboard Klien'}</span>
                        </span>
                        {totalUnread > 0 && (
                          <span className="font-mono text-[11px] text-indigo-700 dark:text-indigo-400 tabular-nums">
                            {totalUnread}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="w-full text-left px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-950/30 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar Akun</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal({ role: 'client' })}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 shadow-[0_1px_2px_rgba(79,70,229,0.28)] dark:shadow-none text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Compact Mobile Bottom Navigation */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_-10px_rgba(15,23,42,0.12)] dark:shadow-none px-2 flex items-center justify-around"
        aria-label="Navigasi seluler"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              isActive
                ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
                : 'text-slate-600 dark:text-slate-400'
            }`
          }
        >
          Beranda
        </NavLink>
        <NavLink
          to="/portofolio"
          className={({ isActive }) =>
            `px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              isActive
                ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
                : 'text-slate-600 dark:text-slate-400'
            }`
          }
        >
          Portofolio
        </NavLink>
        <NavLink
          to="/pemesanan"
          className={({ isActive }) =>
            `px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              isActive
                ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
                : 'text-slate-600 dark:text-slate-400'
            }`
          }
        >
          {isAdmin ? 'Spesifikasi' : 'Pemesanan'}
        </NavLink>
        {isLoggedIn ? (
          <NavLink
            to={dashboardPath}
            className={({ isActive }) =>
              `px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1 ${
                isActive
                  ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/60'
                  : 'text-slate-600 dark:text-slate-400'
              }`
            }
          >
            <span>Dashboard</span>
            {totalUnread > 0 && (
              <span className="font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                ({totalUnread})
              </span>
            )}
          </NavLink>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal({ role: 'client' })}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-50/90 dark:bg-indigo-950/50 whitespace-nowrap cursor-pointer"
          >
            Masuk
          </button>
        )}
      </nav>
    </>
  );
}
