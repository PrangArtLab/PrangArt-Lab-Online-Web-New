import { useNavigate } from 'react-router-dom';
import { AdminOrderSpecsWorkspace } from '../components/AdminOrderSpecsWorkspace';
import { OrderWorkspace } from '../components/OrderWorkspace';
import { useStudio } from '../context/StudioContext';

export function OrderPage() {
  const { bootLoading, adminToken } = useStudio();
  const navigate = useNavigate();

  if (bootLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
        Memuat halaman Pemesanan &amp; Spesifikasi...
      </div>
    );
  }

  if (adminToken) {
    return <AdminOrderSpecsWorkspace />;
  }

  return (
    <OrderWorkspace
      onSubmitted={() => {
        try {
          localStorage.setItem('pal_client_tab', 'projects');
        } catch {
          // ignore
        }
        navigate('/klien');
      }}
    />
  );
}

