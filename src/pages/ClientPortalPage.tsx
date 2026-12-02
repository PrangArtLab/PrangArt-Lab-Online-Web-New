import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClientAuthCard } from '../components/ClientAuthCard';
import { DocumentsModal, type DocumentModalKind } from '../components/DocumentsModal';
import { OrderWorkspace } from '../components/OrderWorkspace';
import { TRACKER_MILESTONES, useStudio } from '../context/StudioContext';
import {
  formatDateShortID,
  formatDateTimeID,
  formatRupiah,
  getProjectPaymentAccess,
  normalizeWhatsAppNumber,
  safeExternalUrl,
} from '../lib/format';
import { downloadOrderDataPdf } from '../lib/pdfExport';
import type { Project } from '../types';

type ClientTab = 'projects' | 'order' | 'notifications' | 'settings';

const CLIENT_TAB_KEY = 'pal_client_tab';

export function ClientPortalPage() {
  const {
    bootLoading,
    clientUser,
    adminToken,
    adminProfile,
    authProviderLabel,
    clientProjects,
    clientNotifications,
    clientUnreadCount,
    wsConnected,
    siteContent,
    refreshClientData,
    logoutClient,
    logoutAdmin,
    confirmPayment,
    addClientNote,
    updateClientProfile,
    sendResetPasswordEmail,
    markClientNotificationRead,
    markAllClientNotificationsRead,
    showToast,
  } = useStudio();

  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ClientTab>(() => {
    try {
      const saved = localStorage.getItem(CLIENT_TAB_KEY) as ClientTab | null;
      if (saved && ['projects', 'order', 'notifications', 'settings'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'projects';
  });

  useEffect(() => {
    try {
      localStorage.setItem(CLIENT_TAB_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  const [refreshing, setRefreshing] = useState(false);

  const [docModal, setDocModal] = useState<{ project: Project | null; kind: DocumentModalKind | null }>({
    project: null,
    kind: null,
  });

  // Payment confirmation modal/form state
  const [payModalProject, setPayModalProject] = useState<{
    project: Project;
    stage: 'DP_50' | 'PELUNASAN_50';
  } | null>(null);
  const [senderName, setSenderName] = useState('');
  const [bankMethod, setBankMethod] = useState('Transfer BCA');
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payAmount, setPayAmount] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Project note inputs keyed by projectId
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [noteLoadingId, setNoteLoadingId] = useState<string | null>(null);

  // Account settings state
  const [profileName, setProfileName] = useState('');
  const [profileWa, setProfileWa] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  useEffect(() => {
    if (clientUser) {
      setProfileName(clientUser.name);
      setProfileWa(clientUser.wa);
    }
  }, [clientUser]);

  const summaryCounts = useMemo(() => {
    let awaitingPay = 0;
    let inProduction = 0;
    let completed = 0;
    for (const p of clientProjects) {
      const acc = getProjectPaymentAccess(p);
      if (acc.isFullyPaid) completed += 1;
      else if (acc.isDpVerified || acc.isFinalSubmittedByClient) inProduction += 1;
      else awaitingPay += 1;
    }
    return { total: clientProjects.length, awaitingPay, inProduction, completed };
  }, [clientProjects]);

  if (bootLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
        Memulihkan sesi Dashboard...
      </div>
    );
  }

  // If currently signed in as Studio Admin, provide clean route switcher
  if (adminToken) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 lg:py-24">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_18px_36px_-18px_rgba(15,23,42,0.12)] dark:shadow-none space-y-5 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-900 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              Sesi Admin PrangArt Lab Aktif
            </p>
            <h1 className="text-xl font-display font-bold text-slate-950 dark:text-slate-100">
              Anda masuk sebagai Pengelola
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Akun <strong>{adminProfile?.email}</strong> memiliki akses langsung ke Panel Admin PrangArt Lab untuk mengelola seluruh proyek dan klien.
            </p>
          </div>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Buka Dashboard Admin
            </button>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer transition-colors"
            >
              Keluar &amp; Masuk dengan Akun Klien
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!clientUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <ClientAuthCard
          initialRole="client"
          onSuccess={(resolvedRole) => {
            if (resolvedRole === 'admin') {
              navigate('/admin');
            }
          }}
        />
      </div>
    );
  }

  const handlePartialRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshClientData();
      showToast('Data Diperbarui', 'Status proyek dan notifikasi berhasil disinkronkan.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const openPayConfirm = (project: Project, stage: 'DP_50' | 'PELUNASAN_50') => {
    setPayModalProject({ project, stage });
    setSenderName(clientUser.name || project.clientName);
    setPayAmount(String(stage === 'DP_50' ? project.dpAmount : project.remainingAmount));
    setTransferDate(new Date().toISOString().slice(0, 10));
    setReferenceNote('');
    setProofUrl('');
  };

  const handleSubmitPaymentConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalProject || paySubmitting) return;
    const numericAmount = Number(payAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Nominal Tidak Valid', 'Masukkan nominal transfer yang valid (lebih dari Rp0).', 'error');
      return;
    }
    if (!senderName.trim()) {
      showToast('Nama Pengirim Kosong', 'Masukkan nama pemilik rekening atau pengirim transfer.', 'error');
      return;
    }
    if (proofUrl.trim() && !safeExternalUrl(proofUrl.trim())) {
      showToast('Tautan Bukti Tidak Valid', 'Pastikan tautan bukti transfer diawali https:// atau http://.', 'error');
      return;
    }
    setPaySubmitting(true);
    try {
      await confirmPayment(payModalProject.project.id, {
        stage: payModalProject.stage,
        amount: Math.round(numericAmount),
        senderName: senderName.trim(),
        bankMethod,
        transferDate,
        referenceNote: referenceNote.trim(),
        proofUrl: proofUrl.trim(),
      });
      setPayModalProject(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pembayaran.';
      showToast('Gagal Konfirmasi', msg, 'error');
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleSendNote = async (projectId: string) => {
    if (noteLoadingId === projectId) return;
    const msg = (noteInputs[projectId] || '').trim();
    if (!msg) return;
    setNoteLoadingId(projectId);
    try {
      await addClientNote(projectId, msg);
      setNoteInputs((prev) => ({ ...prev, [projectId]: '' }));
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Gagal mengirim catatan.';
      showToast('Gagal Mengirim', errMsg, 'error');
    } finally {
      setNoteLoadingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileSaving) return;
    const cleanName = (profileName || clientUser.name).trim();
    if (!cleanName) {
      showToast('Nama Tidak Boleh Kosong', 'Masukkan nama lengkap atau nama sanggar Anda.', 'error');
      return;
    }
    if (profileWa.replace(/\D/g, '').length < 8) {
      showToast('WhatsApp Tidak Valid', 'Masukkan minimal 8 digit nomor WhatsApp aktif.', 'error');
      return;
    }
    setProfileSaving(true);
    try {
      await updateClientProfile(cleanName, profileWa.trim());
    } catch (err: unknown) {
      showToast('Gagal Simpan Profil', err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSendResetFromSettings = async () => {
    if (resetSending) return;
    setResetSending(true);
    try {
      await sendResetPasswordEmail(clientUser.email);
    } catch (err: unknown) {
      showToast('Gagal Mengirim', err instanceof Error ? err.message : 'Gagal mengirim email reset sandi.', 'error');
    } finally {
      setResetSending(false);
    }
  };

  const studioBank = siteContent?.settings;
  const studioWa = normalizeWhatsAppNumber(studioBank?.studioWhatsApp);
  const hasStudioBank = Boolean(
    studioBank?.studioBankName?.trim() &&
      studioBank?.studioBankAccount?.trim() &&
      studioBank.studioBankAccount.trim() !== '1234-5678-9012'
  );

  const navItems: { key: ClientTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      key: 'projects',
      label: 'Proyek Saya',
      icon: <FolderKanban className="w-4 h-4 shrink-0" />,
      badge: clientProjects.length,
    },
    {
      key: 'order',
      label: 'Ajukan Pesanan',
      icon: <PlusCircle className="w-4 h-4 shrink-0" />,
    },
    {
      key: 'notifications',
      label: 'Notifikasi',
      icon: <Bell className="w-4 h-4 shrink-0" />,
      badge: clientUnreadCount,
    },
    {
      key: 'settings',
      label: 'Pengaturan Akun',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  const activeTabMeta: Record<ClientTab, { title: string; subtitle: string; crumb: string }> = {
    projects: {
      crumb: 'Proyek Saya',
      title: 'Proyek & Pembayaran',
      subtitle: 'Pantau perkembangan 7 tahap produksi, kirim konfirmasi transfer, dan akses dokumen resmi.',
    },
    order: {
      crumb: 'Ajukan Pesanan',
      title: 'Ajukan Pesanan Baru',
      subtitle: 'Pilih layanan, lihat estimasi biaya, lalu lengkapi data inti proyek Anda.',
    },
    notifications: {
      crumb: 'Notifikasi',
      title: 'Notifikasi Studio',
      subtitle: 'Pembaruan verifikasi pembayaran, perubahan milestone, dan balasan dari Admin PrangArt Lab.',
    },
    settings: {
      crumb: 'Pengaturan Akun',
      title: 'Profil & Keamanan Akun',
      subtitle: 'Kelola nama sanggar, nomor WhatsApp koordinasi, dan keamanan akun Anda.',
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 pb-24">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* CLEAN CLIENT SIDEBAR */}
        <aside className="w-full lg:w-64 shrink-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none p-5 space-y-5 lg:sticky lg:top-24">
          <div className="space-y-1 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-indigo-700 dark:text-indigo-400 font-semibold">Dashboard Klien</span>
              <span className={`font-semibold ${wsConnected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {wsConnected ? 'Aktif' : 'Sinkron'}
              </span>
            </div>
            <p className="text-base font-display font-bold text-slate-950 dark:text-slate-100 truncate">
              {clientUser.name}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{clientUser.email}</p>
          </div>

          <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1.5" aria-label="Menu Ruang Klien">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 text-white shadow-[0_6px_14px_-6px_rgba(79,70,229,0.45)] dark:shadow-none'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                        active
                          ? 'bg-white/20 text-white'
                          : item.key === 'notifications'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handlePartialRefresh()}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Menyegarkan...' : 'Segarkan Data'}</span>
            </button>

            <button
              type="button"
              onClick={() => void logoutClient()}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </aside>

        {/* WORKSPACE VIEWPORT */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Contextual Top Workspace Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/90 dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Dashboard Klien / {activeTabMeta[activeTab].crumb}
              </p>
              <h1 className="text-2xl font-display font-bold text-slate-950 dark:text-slate-100">
                {activeTabMeta[activeTab].title}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {activeTabMeta[activeTab].subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeTab !== 'order' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('order')}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>Ajukan Pesanan Baru</span>
                </button>
              )}
              {activeTab === 'notifications' && clientUnreadCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void markAllClientNotificationsRead().catch((err) =>
                      showToast('Gagal', err instanceof Error ? err.message : 'Gagal memperbarui notifikasi.', 'error')
                    )
                  }
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300/90 dark:border-slate-700 text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:border-indigo-400 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tandai Semua Dibaca</span>
                </button>
              )}
            </div>
          </div>

          {!clientUser.wa?.trim() && activeTab !== 'settings' && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <span>
                Nomor WhatsApp Anda belum dilengkapi agar Admin PrangArt Lab mudah berkoordinasi terkait draf &amp; revisi.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Lengkapi Nomor WhatsApp
              </button>
            </div>
          )}

          {/* TAB 1: PROYEK SAYA */}
          {activeTab === 'projects' && (
            <section className="space-y-6">
              {/* Compact 3-Card KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Total Proyek</span>
                  <div className="text-2xl font-mono font-bold text-slate-950 dark:text-slate-100 mt-1 tabular-nums">
                    {summaryCounts.total}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Proses / Menunggu Bayar</span>
                  <div className="text-2xl font-mono font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                    {summaryCounts.awaitingPay + summaryCounts.inProduction}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Lunas &amp; Selesai</span>
                  <div className="text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    {summaryCounts.completed}
                  </div>
                </div>
              </div>

              {clientProjects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center space-y-4">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Belum ada pengajuan proyek pada akun Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('order')}
                    className="inline-flex px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Buat Pesanan Pertama
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {clientProjects.map((project) => {
                    const access = getProjectPaymentAccess(project);
                    const milestoneIdx = Math.max(
                      0,
                      TRACKER_MILESTONES.indexOf(project.productionStatus)
                    );
                    const masterUrl = safeExternalUrl(project.masterFileUrl);

                    return (
                      <article
                        key={project.id}
                        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none p-6 sm:p-7 space-y-5"
                      >
                        {/* Clean Project Header */}
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
                          <div className="space-y-1">
                            <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                                {project.serviceLineLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{project.packageName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{project.id}</span>
                            </div>
                            <h2 className="text-xl font-display font-bold text-slate-950 dark:text-slate-100">
                              {project.judul}
                            </h2>
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                              Durasi {project.durasi} · Total {formatRupiah(project.totalPrice)} · Diajukan {formatDateTimeID(project.createdAt)}
                              {project.finishingDate ? ` · Finishing ${formatDateShortID(project.finishingDate)}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-col items-start md:items-end gap-1.5 text-xs font-mono font-semibold shrink-0">
                            {access.isFullyPaid ? (
                              <span className="text-emerald-700 dark:text-emerald-400">Lunas 100%</span>
                            ) : access.isDpVerified ? (
                              <span className="text-sky-700 dark:text-sky-400">DP 50% Terverifikasi</span>
                            ) : access.isDpSubmittedByClient || access.isFinalSubmittedByClient ? (
                              <span className="text-indigo-700 dark:text-indigo-400">Menunggu Verifikasi Admin</span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">Menunggu DP 50%</span>
                            )}
                            {studioWa && (
                              <a
                                href={`https://wa.me/${studioWa}?text=${encodeURIComponent(
                                  `Halo PrangArt Lab Studio, saya ingin berkonsultasi mengenai proyek "${project.judul}" (${project.id}).`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-sans text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Konsultasi WA</span>
                              </a>
                            )}
                          </div>
                        </div>

                        {/* 7-Step Milestone Progress */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Tahap Produksi: <strong className="text-indigo-600 dark:text-indigo-400">{project.productionStatus}</strong>
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              Langkah {milestoneIdx + 1} / {TRACKER_MILESTONES.length}
                            </span>
                          </div>
                          <div className="grid grid-cols-7 gap-1.5">
                            {TRACKER_MILESTONES.map((step, idx) => (
                              <div
                                key={step}
                                title={step}
                                className={`h-2 rounded-full transition-colors ${
                                  idx <= milestoneIdx
                                    ? 'bg-indigo-600 dark:bg-indigo-500'
                                    : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Payment Status & Master Delivery */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 p-5 space-y-3.5">
                          {access.isAwaitingDp && (
                            <>
                              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                                <Clock className="w-4 h-4 shrink-0" />
                                <span>Tahap 1: Menunggu Pembayaran DP 50% ({formatRupiah(project.dpAmount)})</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                {hasStudioBank ? (
                                  <>
                                    Transfer DP 50% ke <strong>{studioBank?.studioBankName}</strong> No. Rek{' '}
                                    <strong className="font-mono">{studioBank?.studioBankAccount}</strong> a.n.{' '}
                                    <strong>{studioBank?.studioBankHolder}</strong>, lalu kirim konfirmasi agar Admin segera memverifikasi.
                                  </>
                                ) : (
                                  <>
                                    Hubungi Admin via WhatsApp untuk rincian rekening tujuan, lalu kirim konfirmasi transfer Anda di bawah ini.
                                  </>
                                )}
                              </p>
                              <div className="flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => openPayConfirm(project, 'DP_50')}
                                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Konfirmasi Pembayaran DP 50%</span>
                                </button>
                                {studioWa && (
                                  <a
                                    href={`https://wa.me/${studioWa}?text=${encodeURIComponent(
                                      `Halo PrangArt Lab, saya ingin konfirmasi pembayaran DP 50% untuk proyek "${project.judul}" (${project.id}) sebesar ${formatRupiah(project.dpAmount)}.`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-emerald-500 whitespace-nowrap"
                                  >
                                    Kirim Bukti via WA
                                  </a>
                                )}
                              </div>
                            </>
                          )}

                          {access.isDpSubmittedByClient && (
                            <div className="space-y-2.5">
                              <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                <Clock className="w-4 h-4 shrink-0" />
                                <span>Konfirmasi DP 50% Telah Dikirim — Menunggu Verifikasi Admin</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                Admin PrangArt Lab telah menerima notifikasi konfirmasi transfer Anda dan sedang melakukan pengecekan.
                              </p>
                              {studioWa && (
                                <a
                                  href={`https://wa.me/${studioWa}?text=${encodeURIComponent(
                                    `Halo Admin PrangArt Lab, saya sudah mengirim konfirmasi transfer DP 50% (${formatRupiah(
                                      project.dpAmount
                                    )}) untuk proyek "${project.judul}" (${project.id}) di Ruang Klien. Mohon bantu verifikasi, terima kasih.`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>Kirim Bukti / Ingatkan Verifikasi via WA</span>
                                </a>
                              )}
                            </div>
                          )}

                          {(access.isDpVerified || access.isFinalSubmittedByClient) && (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-400">
                                <ShieldCheck className="w-4 h-4 shrink-0" />
                                <span>
                                  {access.isFinalSubmittedByClient
                                    ? 'Konfirmasi Pelunasan Dikirim — Menunggu Verifikasi Admin'
                                    : `DP 50% Terverifikasi · Sisa Pelunasan: ${formatRupiah(project.remainingAmount)}`}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                Proyek sedang diproduksi sesuai milestone. Setelah karya selesai, konfirmasikan pelunasan sisa 50% untuk membuka Kuitansi Lunas &amp; Master File.
                              </p>
                              <div className="flex flex-wrap items-center gap-2.5">
                                {!access.isFinalSubmittedByClient && (
                                  <button
                                    type="button"
                                    onClick={() => openPayConfirm(project, 'PELUNASAN_50')}
                                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>Konfirmasi Pelunasan 50% ({formatRupiah(project.remainingAmount)})</span>
                                  </button>
                                )}
                                {studioWa && (
                                  <a
                                    href={`https://wa.me/${studioWa}?text=${encodeURIComponent(
                                      access.isFinalSubmittedByClient
                                        ? `Halo Admin PrangArt Lab, saya sudah mengirim konfirmasi pelunasan 50% (${formatRupiah(
                                            project.remainingAmount
                                          )}) untuk proyek "${project.judul}" (${project.id}). Mohon bantu verifikasi agar Master File terbuka.`
                                        : `Halo PrangArt Lab, saya ingin konfirmasi pelunasan 50% sebesar ${formatRupiah(
                                            project.remainingAmount
                                          )} untuk karya "${project.judul}" (${project.id}).`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 inline-flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {access.isFinalSubmittedByClient
                                        ? 'Ingatkan Verifikasi Pelunasan via WA'
                                        : 'Konfirmasi Pelunasan via WA'}
                                    </span>
                                  </a>
                                )}
                              </div>
                            </div>
                          )}

                          {access.isFullyPaid && (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>
                                  Pembayaran Lunas 100% Terverifikasi
                                  {project.finishingDate ? ` · Selesai ${formatDateShortID(project.finishingDate)}` : ''}
                                </span>
                              </div>
                              {project.finishingNotes && (
                                <p className="text-xs text-slate-700 dark:text-slate-300 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
                                  <strong>Catatan Hasil Karya Studio:</strong> {project.finishingNotes}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2.5">
                                {masterUrl ? (
                                  <a
                                    href={masterUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Unduh Master File</span>
                                  </a>
                                ) : (
                                  <span className="text-xs text-slate-500">
                                    Tautan Master File sedang disiapkan oleh Admin PrangArt Lab.
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDocModal({ project, kind: 'receipt_final' })}
                                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Kuitansi Lunas Resmi</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {!access.isFullyPaid && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>Kuitansi Lunas 100% &amp; Master File terbuka otomatis setelah pelunasan diverifikasi Admin.</span>
                            </div>
                          )}
                        </div>

                        {/* Tidy Document & Invoice Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                            Dokumen &amp; Tagihan:
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                void downloadOrderDataPdf(project, studioBank)
                                  .then(() => {
                                    showToast('PDF Diunduh', `Data pemesanan ${project.id} berhasil diunduh.`, 'success');
                                  })
                                  .catch((err: unknown) => {
                                    showToast(
                                      'Gagal Mengunduh PDF',
                                      err instanceof Error ? err.message : 'Terjadi kendala saat membuat PDF.',
                                      'error'
                                    );
                                  });
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Data Pesanan (.pdf)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDocModal({ project, kind: 'order_pdf' })}
                              className="px-3 py-1.5 rounded-lg border border-slate-300/90 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Brief</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDocModal({ project, kind: 'contract' })}
                              className="px-3 py-1.5 rounded-lg border border-slate-300/90 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
                            >
                              SPK
                            </button>
                            <button
                              type="button"
                              onClick={() => setDocModal({ project, kind: 'invoice_dp' })}
                              className="px-3 py-1.5 rounded-lg border border-slate-300/90 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
                            >
                              Invoice DP
                            </button>
                            <button
                              type="button"
                              onClick={() => setDocModal({ project, kind: 'invoice_final' })}
                              className="px-3 py-1.5 rounded-lg border border-slate-300/90 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
                            >
                              Invoice Pelunasan
                            </button>
                            {access.canDownloadDpReceipt && (
                              <button
                                type="button"
                                onClick={() => setDocModal({ project, kind: 'receipt_dp' })}
                                className="px-3 py-1.5 rounded-lg border border-emerald-500/80 text-emerald-700 dark:text-emerald-400 text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Kuitansi DP
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Discussion & Notes */}
                        <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                            <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            <span>Diskusi &amp; Catatan Revisi ({project.notes.length})</span>
                          </div>

                          {project.notes.length > 0 && (
                            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                              {project.notes.map((n) => (
                                <div
                                  key={n.id}
                                  className={`rounded-xl px-4 py-3 text-xs border ${
                                    n.authorRole === 'admin'
                                      ? 'border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30'
                                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <strong className="text-slate-900 dark:text-slate-100">
                                      {n.authorName}
                                    </strong>
                                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                                      {formatDateTimeID(n.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {n.message}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2">
                            <input
                              value={noteInputs[project.id] || ''}
                              onChange={(e) =>
                                setNoteInputs((prev) => ({ ...prev, [project.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSendNote(project.id);
                                }
                              }}
                              placeholder="Tulis catatan revisi, penanda menit, atau pertanyaan untuk Admin..."
                              className="flex-1 min-w-[200px] rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              disabled={noteLoadingId === project.id}
                              onClick={() => void handleSendNote(project.id)}
                              className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Kirim</span>
                            </button>
                            {studioWa && (
                              <a
                                href={`https://wa.me/${studioWa}?text=${encodeURIComponent(
                                  (() => {
                                    const draftNote = (noteInputs[project.id] || '').trim();
                                    const latestClientNote = [...project.notes]
                                      .reverse()
                                      .find((n) => n.authorRole === 'client')?.message;
                                    const summary = draftNote || latestClientNote;
                                    return summary
                                      ? `Halo Admin PrangArt Lab, saya ingin menyampaikan catatan revisi untuk karya "${project.judul}" (${project.id}):\n"${summary}"`
                                      : `Halo Admin PrangArt Lab, saya baru saja menulis catatan revisi untuk karya "${project.judul}" (${project.id}) di Ruang Klien.`;
                                  })()
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3.5 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Kirim Info Revisi via WA</span>
                              </a>
                            )}
                          </div>
                        </div>

                        <details className="text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
                          <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                            Lihat Rincian Pengajuan &amp; Sinopsis yang Dikirim
                          </summary>
                          <div className="mt-3 space-y-2">
                            {project.specs.map((s, idx) => (
                              <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-1 border-b border-slate-100 dark:border-slate-800/70">
                                <span className="text-slate-500">{s.key}</span>
                                <span className="sm:col-span-2 text-slate-900 dark:text-slate-100">{s.val}</span>
                              </div>
                            ))}
                            {project.sinopsis && (
                              <div className="pt-2">
                                <span className="text-slate-500 block mb-1">Sinopsis Karya:</span>
                                <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                  {project.sinopsis}
                                </p>
                              </div>
                            )}
                          </div>
                        </details>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: AJUKAN PESANAN BARU */}
          {activeTab === 'order' && (
            <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-6 sm:p-8">
              <OrderWorkspace
                embedded
                onSubmitted={() => {
                  setActiveTab('projects');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </section>
          )}

          {/* TAB 3: NOTIFIKASI STUDIO */}
          {activeTab === 'notifications' && (
            <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
              {clientNotifications.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 py-10 text-center">
                  Belum ada notifikasi aktivitas studio untuk akun Anda.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {clientNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.read && void markClientNotificationRead(n.id)}
                      className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer ${
                        n.read ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {!n.read && (
                            <span className="font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-400">
                              BARU
                            </span>
                          )}
                          <strong className="text-slate-950 dark:text-slate-100">{n.title}</strong>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">{n.message}</p>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                        {formatDateTimeID(n.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: PENGATURAN AKUN */}
          {activeTab === 'settings' && (
            <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <h2 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                    Profil &amp; Kontak Aktif
                  </h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Terdaftar
                    </label>
                    <input
                      disabled
                      value={clientUser.email}
                      className="w-full rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-950/60 px-4 py-2.5 text-sm text-slate-600 dark:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Nama Lengkap / Sanggar
                    </label>
                    <input
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Nomor WhatsApp
                    </label>
                    <input
                      required
                      value={profileWa}
                      onChange={(e) => setProfileWa(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {profileSaving ? 'Menyimpan...' : 'Simpan Profil'}
                  </button>
                </form>

                <div className="space-y-4">
                  <h2 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                    Keamanan Akun &amp; Sinkronisasi
                  </h2>
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 p-5 space-y-3 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{authProviderLabel}</span>
                    </div>
                    <p className="leading-relaxed">
                      Akun Anda (<strong>{clientUser.email}</strong>) terlindungi verifikasi email aktif dan seluruh proyek tersinkronisasi real-time dengan Cloud Firestore.
                    </p>
                    {authProviderLabel.includes('Kata Sandi') && (
                      <button
                        type="button"
                        disabled={resetSending}
                        onClick={() => void handleSendResetFromSettings()}
                        className="mt-1 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{resetSending ? 'Mengirim...' : 'Kirim Email Ubah Kata Sandi'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* PAYMENT CONFIRMATION MODAL */}
      {payModalProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPaymentConfirm}
            className="w-full max-w-md rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.24)] dark:shadow-2xl"
          >
            <div className="border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                {payModalProject.stage === 'DP_50'
                  ? 'Konfirmasi Pembayaran DP 50%'
                  : 'Konfirmasi Pelunasan 50%'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{payModalProject.project.judul}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Pengirim Rekening *</label>
                <input
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bank / E-Wallet *</label>
                  <input
                    required
                    value={bankMethod}
                    onChange={(e) => setBankMethod(e.target.value)}
                    placeholder="BCA / Mandiri / QRIS"
                    className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tanggal Transfer *</label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nominal Ditransfer (Rp) *</label>
                <input
                  type="number"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tautan Bukti Transfer (Opsional)</label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Catatan Tambahan (Opsional)</label>
                <input
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                  placeholder="Contoh: Berita transfer DP Tari Mahakam"
                  className="w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModalProject(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={paySubmitting}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                {paySubmitting ? 'Mengirim...' : 'Kirim Konfirmasi ke Admin'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DOCUMENT VIEWER MODAL */}
      <DocumentsModal
        project={docModal.project}
        kind={docModal.kind}
        onClose={() => setDocModal({ project: null, kind: null })}
      />
    </div>
  );
}
