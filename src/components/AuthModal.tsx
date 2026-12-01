import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStudio, type AuthRole } from '../context/StudioContext';
import { ClientAuthCard } from './ClientAuthCard';

export function AuthModal() {
  const { authModalState, closeAuthModal, consumeAuthSuccessCallback } = useStudio();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!authModalState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalState.open, closeAuthModal]);

  if (!authModalState.open) return null;

  const handleSuccess = (resolvedRole: AuthRole) => {
    closeAuthModal();
    const handledCustom = consumeAuthSuccessCallback(resolvedRole);
    if (handledCustom) {
      if (resolvedRole === 'admin' && location.pathname !== '/admin') {
        navigate('/admin');
      }
      return;
    }

    if (resolvedRole === 'admin') {
      navigate('/admin');
      return;
    }

    // Redirect clients straight to Client Dashboard unless they initiated login while filling an order
    if (location.pathname !== '/pemesanan') {
      navigate('/klien');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={closeAuthModal}
      role="dialog"
      aria-modal="true"
      aria-label="Portal Masuk dan Daftar Akun"
    >
      <div
        className="relative w-full max-w-md my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Tutup jendela masuk"
          className="absolute top-3.5 right-3.5 z-10 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <ClientAuthCard
          initialRole={authModalState.role}
          compactTitle={authModalState.title}
          onSuccess={handleSuccess}
        />
      </div>
    </div>
  );
}
