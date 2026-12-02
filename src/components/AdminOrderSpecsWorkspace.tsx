import {
  ArrowUpRight,
  Check,
  FileSliders,
  FolderKanban,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { formatRupiah, formatSecondsToMMSS } from '../lib/format';
import type { ProjectSpecItem, ServiceCatalog, ServiceLineKey } from '../types';

type AdminSpecTab = 'catalog' | 'projects';

export function AdminOrderSpecsWorkspace() {
  const {
    catalog,
    adminProjects,
    saveAdminCatalog,
    resetAdminCatalog,
    adminUpdateProject,
    showToast,
  } = useStudio();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialProjectParam = searchParams.get('projectId') || '';
  const initialTabParam = searchParams.get('tab') as AdminSpecTab | null;

  const [activeTab, setActiveTab] = useState<AdminSpecTab>(
    initialProjectParam || initialTabParam === 'projects' ? 'projects' : 'catalog'
  );

  // ================= TAB 1: CATALOG EDITOR =================
  const [activeServiceLine, setActiveServiceLine] = useState<ServiceLineKey>('tari');
  const [catalogDraft, setCatalogDraft] = useState<ServiceCatalog | null>(null);
  const [catalogDirty, setCatalogDirty] = useState(false);
  const [catalogSaving, setCatalogSaving] = useState(false);
  const [confirmResetCatalog, setConfirmResetCatalog] = useState(false);

  useEffect(() => {
    if (catalog && !catalogDirty) {
      setCatalogDraft(JSON.parse(JSON.stringify(catalog)) as ServiceCatalog);
    }
  }, [catalog, catalogDirty]);

  const handleCatalogChange = (updater: (prev: ServiceCatalog) => ServiceCatalog) => {
    setCatalogDraft((prev) => {
      if (!prev) return prev;
      return updater(prev);
    });
    setCatalogDirty(true);
  };

  const handleSaveCatalog = async () => {
    if (!catalogDraft || catalogSaving) return;
    setCatalogSaving(true);
    try {
      await saveAdminCatalog(catalogDraft);
      setCatalogDirty(false);
    } catch (err: unknown) {
      showToast(
        'Gagal Simpan Katalog',
        err instanceof Error ? err.message : 'Terjadi kendala saat menyimpan katalog.',
        'error'
      );
    } finally {
      setCatalogSaving(false);
    }
  };

  const handleResetCatalog = async () => {
    if (catalogSaving) return;
    setCatalogSaving(true);
    try {
      await resetAdminCatalog();
      setCatalogDirty(false);
      setConfirmResetCatalog(false);
    } catch (err: unknown) {
      showToast(
        'Gagal Reset Katalog',
        err instanceof Error ? err.message : 'Terjadi kendala saat mereset katalog.',
        'error'
      );
    } finally {
      setCatalogSaving(false);
    }
  };

  // ================= TAB 2: CLIENT PROJECT SPECS EDITOR =================
  const [projectSearch, setProjectSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectParam);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return adminProjects;
    return adminProjects.filter(
      (p) =>
        p.judul.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.clientEmail.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [adminProjects, projectSearch]);

  useEffect(() => {
    if (initialProjectParam) {
      setActiveTab('projects');
      setSelectedProjectId(initialProjectParam);
    }
  }, [initialProjectParam]);

  useEffect(() => {
    if (!selectedProjectId && adminProjects.length > 0) {
      setSelectedProjectId(adminProjects[0].id);
    } else if (
      selectedProjectId &&
      adminProjects.length > 0 &&
      !adminProjects.some((p) => p.id === selectedProjectId)
    ) {
      setSelectedProjectId(adminProjects[0].id);
    }
  }, [adminProjects, selectedProjectId]);

  const selectedProject = useMemo(
    () => adminProjects.find((p) => p.id === selectedProjectId) || null,
    [adminProjects, selectedProjectId]
  );

  const [projJudul, setProjJudul] = useState('');
  const [projDurasi, setProjDurasi] = useState('');
  const [projServiceLine, setProjServiceLine] = useState<ServiceLineKey>('tari');
  const [projPackageKey, setProjPackageKey] = useState('dasar');
  const [projPackageName, setProjPackageName] = useState('');
  const [projHasAddon, setProjHasAddon] = useState(false);
  const [projAddonAmount, setProjAddonAmount] = useState('0');
  const [projSorakOption, setProjSorakOption] = useState('');
  const [projTotalPrice, setProjTotalPrice] = useState('0');
  const [projVideoLink, setProjVideoLink] = useState('');
  const [projSinopsis, setProjSinopsis] = useState('');
  const [projSpecs, setProjSpecs] = useState<ProjectSpecItem[]>([]);
  const [newSpecKey, setNewSpecKey] = useState('');
  const [newSpecVal, setNewSpecVal] = useState('');
  const [projUpdateNote, setProjUpdateNote] = useState('');
  const [projSaving, setProjSaving] = useState(false);

  useEffect(() => {
    if (!selectedProject) return;
    setProjJudul(selectedProject.judul);
    setProjDurasi(selectedProject.durasi);
    setProjServiceLine(selectedProject.serviceLine);
    setProjPackageKey(selectedProject.packageKey);
    setProjPackageName(selectedProject.packageName);
    setProjHasAddon(selectedProject.hasVocalAddon);
    setProjAddonAmount(String(selectedProject.addonAmount || 0));
    setProjSorakOption(selectedProject.sorakOption || '');
    setProjTotalPrice(String(selectedProject.totalPrice || 0));
    setProjVideoLink(selectedProject.videoLink || '');
    setProjSinopsis(selectedProject.sinopsis || '');
    setProjSpecs(
      Array.isArray(selectedProject.specs)
        ? selectedProject.specs.map((s) => ({ key: s.key, val: s.val }))
        : []
    );
    setProjUpdateNote('');
  }, [selectedProject]);

  const computedFinancePreview = useMemo(() => {
    if (!selectedProject) return { total: 0, dp: 0, remaining: 0 };
    const total = Math.max(0, Math.round(Number(projTotalPrice) || 0));
    if (
      selectedProject.paymentStage === 'DP_TERVERIFIKASI' ||
      selectedProject.paymentStage === 'PELUNASAN_KONFIRMASI_KLIEN'
    ) {
      const dp = selectedProject.dpAmount;
      return { total, dp, remaining: Math.max(0, total - dp) };
    }
    if (selectedProject.paymentStage === 'LUNAS') {
      return { total, dp: selectedProject.dpAmount, remaining: 0 };
    }
    const dp = Math.round(total / 2);
    return { total, dp, remaining: Math.max(0, total - dp) };
  }, [selectedProject, projTotalPrice]);

  const handleAddSpecRow = () => {
    const k = newSpecKey.trim();
    const v = newSpecVal.trim();
    if (!k || !v) {
      showToast('Isian Spesifikasi Kosong', 'Masukkan nama spesifikasi dan nilainya terlebih dahulu.', 'warning');
      return;
    }
    if (projSpecs.length >= 35) {
      showToast('Batas Spesifikasi', 'Maksimal 35 baris spesifikasi teknis per proyek.', 'warning');
      return;
    }
    setProjSpecs((prev) => [...prev, { key: k.slice(0, 120), val: v.slice(0, 1000) }]);
    setNewSpecKey('');
    setNewSpecVal('');
  };

  const handleSaveProjectSpecs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || projSaving) return;

    const cleanJudul = projJudul.trim();
    const cleanDurasi = projDurasi.trim();
    const cleanPkgName = projPackageName.trim();
    const parsedTotal = Math.round(Number(projTotalPrice) || 0);

    if (!cleanJudul || !cleanDurasi || !cleanPkgName) {
      showToast('Data Inti Belum Lengkap', 'Judul karya, durasi, dan nama paket wajib diisi.', 'error');
      return;
    }
    if (parsedTotal <= 0) {
      showToast('Nominal Kontrak Tidak Valid', 'Total harga produksi harus lebih besar dari Rp0.', 'error');
      return;
    }

    const svcLabel =
      catalog?.[projServiceLine]?.label ||
      (projServiceLine === 'tari'
        ? 'Musik Iringan Tari'
        : projServiceLine === 'digital'
        ? 'Musik Non-Tari'
        : 'Transkripsi Musik');

    setProjSaving(true);
    try {
      await adminUpdateProject(selectedProject.id, {
        judul: cleanJudul,
        durasi: cleanDurasi,
        serviceLine: projServiceLine,
        serviceLineLabel: svcLabel,
        packageKey: projPackageKey.trim() || 'custom',
        packageName: cleanPkgName,
        hasVocalAddon: projHasAddon,
        addonAmount: projHasAddon ? Math.max(0, Math.round(Number(projAddonAmount) || 0)) : 0,
        sorakOption: projServiceLine === 'tari' ? projSorakOption.trim() || null : null,
        totalPrice: computedFinancePreview.total,
        dpAmount: computedFinancePreview.dp,
        remainingAmount: computedFinancePreview.remaining,
        specs: projSpecs,
        videoLink: projVideoLink.trim(),
        sinopsis: projSinopsis.trim(),
        specUpdateNote: projUpdateNote.trim() || undefined,
      });
      setProjUpdateNote('');
    } catch (err: unknown) {
      showToast(
        'Gagal Menyimpan Spesifikasi',
        err instanceof Error ? err.message : 'Terjadi kendala saat memperbarui proyek.',
        'error'
      );
    } finally {
      setProjSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500 transition-colors';

  const activeCatalogSvc = catalogDraft?.[activeServiceLine] || null;

  return (
    <div className="bg-slate-50 dark:bg-slate-950">
      <section className="border-b border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 bg-[radial-gradient(ellipse_at_top_left,_rgba(79,70,229,0.06),_transparent_55%)] dark:bg-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 lg:py-11 flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              Mode Pengelola · Pengaturan Spesifikasi
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-950 dark:text-slate-100">
              Editor Katalog Paket &amp; Spesifikasi Proyek
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Kelola tarif, batas durasi, fasilitas paket pemesanan, serta sesuaikan spesifikasi teknis pesanan klien yang masuk secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/admin"
              className="h-9 px-3.5 rounded-lg border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Buka Dashboard Admin</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 pb-24 space-y-6">
        {/* Segmented Mode Switcher */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveTab('catalog');
              setSearchParams({});
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
              activeTab === 'catalog'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            <FileSliders className="w-3.5 h-3.5 shrink-0" />
            <span>Katalog Paket, Tarif &amp; Fitur</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('projects');
              setSearchParams(selectedProjectId ? { tab: 'projects', projectId: selectedProjectId } : { tab: 'projects' });
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
              activeTab === 'projects'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5 shrink-0" />
            <span>Spesifikasi Proyek Klien ({adminProjects.length})</span>
          </button>
        </div>

        {/* TAB 1: CATALOG PACKAGES & SPECS EDITOR */}
        {activeTab === 'catalog' && catalogDraft && activeCatalogSvc && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['tari', 'digital', 'transkripsi'] as ServiceLineKey[]).map((key) => {
                  const active = activeServiceLine === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveServiceLine(key)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/85 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:border-indigo-300'
                      }`}
                    >
                      {catalogDraft[key].label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {catalogDirty && (
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Ada perubahan belum disimpan
                  </span>
                )}
                {confirmResetCatalog ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={catalogSaving}
                      onClick={() => void handleResetCatalog()}
                      className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Ya, Reset Standar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetCatalog(false)}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={catalogSaving}
                    onClick={() => setConfirmResetCatalog(true)}
                    className="h-9 px-3.5 rounded-xl border border-slate-300/90 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-slate-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Standar</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={catalogSaving}
                  onClick={() => void handleSaveCatalog()}
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{catalogSaving ? 'Menyimpan...' : 'Simpan Katalog ke Firebase'}</span>
                </button>
              </div>
            </div>

            {/* Service Overview & Add-on */}
            <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Deskripsi Layanan ({activeCatalogSvc.label})
                  </label>
                  <textarea
                    rows={2}
                    value={activeCatalogSvc.overview}
                    onChange={(e) =>
                      handleCatalogChange((prev) => ({
                        ...prev,
                        [activeServiceLine]: {
                          ...prev[activeServiceLine],
                          overview: e.target.value,
                        },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Biaya Add-on Vokal / Session Player (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={activeCatalogSvc.addonPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const safeVal = Number.isFinite(val) && val >= 0 ? Math.round(val) : 0;
                      handleCatalogChange((prev) => ({
                        ...prev,
                        [activeServiceLine]: {
                          ...prev[activeServiceLine],
                          addonPrice: safeVal,
                        },
                      }));
                    }}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            </section>

            {/* Packages Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {Object.entries(activeCatalogSvc.packages).map(([pkgKey, pkg]) => {
                const isCustom = pkgKey === 'custom' || Boolean(pkg.isCustom);
                return (
                  <article
                    key={pkgKey}
                    className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <span className="text-xs font-mono font-bold text-indigo-700 dark:text-indigo-400">
                        Kode Paket: {pkgKey}
                      </span>
                      {pkg.maxSeconds ? (
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          Maks. {formatSecondsToMMSS(pkg.maxSeconds)} menit
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Label Paket
                        </label>
                        <input
                          value={pkg.label}
                          onChange={(e) =>
                            handleCatalogChange((prev) => ({
                              ...prev,
                              [activeServiceLine]: {
                                ...prev[activeServiceLine],
                                packages: {
                                  ...prev[activeServiceLine].packages,
                                  [pkgKey]: { ...pkg, label: e.target.value },
                                },
                              },
                            }))
                          }
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Label Durasi / Keterangan Singkat
                        </label>
                        <input
                          value={pkg.badge || ''}
                          onChange={(e) =>
                            handleCatalogChange((prev) => ({
                              ...prev,
                              [activeServiceLine]: {
                                ...prev[activeServiceLine],
                                packages: {
                                  ...prev[activeServiceLine].packages,
                                  [pkgKey]: { ...pkg, badge: e.target.value },
                                },
                              },
                            }))
                          }
                          placeholder="Contoh: 1 Nuansa · Maks. 07:00"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {activeServiceLine === 'transkripsi' && !isCustom
                            ? 'Tarif per Menit (Rp)'
                            : 'Harga Paket (Rp)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          readOnly={isCustom}
                          value={pkg.price}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const safePrice = Number.isFinite(val) && val >= 0 ? Math.round(val) : 0;
                            handleCatalogChange((prev) => ({
                              ...prev,
                              [activeServiceLine]: {
                                ...prev[activeServiceLine],
                                packages: {
                                  ...prev[activeServiceLine].packages,
                                  [pkgKey]: { ...pkg, price: safePrice },
                                },
                              },
                            }));
                          }}
                          className={`${inputCls} font-mono ${isCustom ? 'opacity-60' : ''}`}
                        />
                      </div>

                      {!isCustom && activeServiceLine !== 'transkripsi' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Batas Durasi Maksimal (Detik)
                          </label>
                          <input
                            type="number"
                            min={60}
                            value={pkg.maxSeconds || 420}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              const safeSec = Number.isFinite(val) && val >= 60 ? Math.round(val) : 60;
                              handleCatalogChange((prev) => ({
                                ...prev,
                                [activeServiceLine]: {
                                  ...prev[activeServiceLine],
                                  packages: {
                                    ...prev[activeServiceLine].packages,
                                    [pkgKey]: { ...pkg, maxSeconds: safeSec },
                                  },
                                },
                              }));
                            }}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      )}

                      {!isCustom && activeServiceLine === 'transkripsi' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Skema Hitung Tarif
                          </label>
                          <select
                            value={pkg.billingUnit || 'per_min_inst'}
                            onChange={(e) =>
                              handleCatalogChange((prev) => ({
                                ...prev,
                                [activeServiceLine]: {
                                  ...prev[activeServiceLine],
                                  packages: {
                                    ...prev[activeServiceLine].packages,
                                    [pkgKey]: {
                                      ...pkg,
                                      billingUnit: e.target.value as 'per_min_inst' | 'per_min_complete',
                                    },
                                  },
                                },
                              }))
                            }
                            className={inputCls}
                          >
                            <option value="per_min_inst">Per Menit × Jumlah Instrumen</option>
                            <option value="per_min_complete">Per Menit Full Ensemble</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Ringkasan Paket
                      </label>
                      <textarea
                        rows={2}
                        value={pkg.summary}
                        onChange={(e) =>
                          handleCatalogChange((prev) => ({
                            ...prev,
                            [activeServiceLine]: {
                              ...prev[activeServiceLine],
                              packages: {
                                ...prev[activeServiceLine].packages,
                                [pkgKey]: { ...pkg, summary: e.target.value },
                              },
                            },
                          }))
                        }
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Daftar Fasilitas / Spesifikasi Bawaan (1 poin per baris)
                      </label>
                      <textarea
                        rows={4}
                        value={pkg.features.join('\n')}
                        onChange={(e) =>
                          handleCatalogChange((prev) => ({
                            ...prev,
                            [activeServiceLine]: {
                              ...prev[activeServiceLine],
                              packages: {
                                ...prev[activeServiceLine].packages,
                                [pkgKey]: {
                                  ...pkg,
                                  features: e.target.value
                                    .split('\n')
                                    .map((line) => line.trim())
                                    .filter(Boolean),
                                },
                              },
                            },
                          }))
                        }
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Alur Kerja Paket
                      </label>
                      <textarea
                        rows={2}
                        value={pkg.workflow}
                        onChange={(e) =>
                          handleCatalogChange((prev) => ({
                            ...prev,
                            [activeServiceLine]: {
                              ...prev[activeServiceLine],
                              packages: {
                                ...prev[activeServiceLine].packages,
                                [pkgKey]: { ...pkg, workflow: e.target.value },
                              },
                            },
                          }))
                        }
                        className={inputCls}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CLIENT PROJECT SPECIFICATIONS EDITOR */}
        {activeTab === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Project Selector Sidebar */}
            <aside className="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Pilih Proyek Pesanan Klien
                </h2>
                <p className="text-xs text-slate-500">
                  Klik salah satu pesanan untuk mengubah spesifikasi teknis, durasi, paket, atau sinopsisnya.
                </p>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder="Cari judul karya atau nama klien..."
                  className={`${inputCls} pl-9`}
                />
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {filteredProjects.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    Belum ada proyek pesanan yang cocok.
                  </p>
                ) : (
                  filteredProjects.map((p) => {
                    const isSelected = p.id === selectedProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setSearchParams({ tab: 'projects', projectId: p.id });
                        }}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40'
                            : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 hover:border-indigo-300'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-950 dark:text-slate-100 truncate">
                          {p.judul}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                          {p.clientName} · {p.serviceLineLabel}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-0.5 tabular-nums">
                          <span>{p.durasi}</span>
                          <span>{formatRupiah(p.totalPrice)}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Main Project Spec Editor */}
            <div className="lg:col-span-8">
              {!selectedProject ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center text-xs text-slate-500">
                  Belum ada pesanan proyek dari klien untuk diedit spesifikasinya.
                </div>
              ) : (
                <form
                  onSubmit={handleSaveProjectSpecs}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div className="space-y-1">
                      <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        {selectedProject.id} · Klien: {selectedProject.clientName} ({selectedProject.clientEmail})
                      </span>
                      <h2 className="text-lg font-display font-bold text-slate-950 dark:text-slate-100">
                        Edit Spesifikasi &amp; Detail Karya
                      </h2>
                    </div>

                    <button
                      type="submit"
                      disabled={projSaving}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{projSaving ? 'Menyimpan...' : 'Simpan Spesifikasi Proyek'}</span>
                    </button>
                  </div>

                  {/* Core Metadata & Pricing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Judul Karya / Proyek *
                      </label>
                      <input
                        required
                        value={projJudul}
                        onChange={(e) => setProjJudul(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Durasi (MM:SS) *
                      </label>
                      <input
                        required
                        value={projDurasi}
                        onChange={(e) => setProjDurasi(e.target.value)}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Lini Layanan
                      </label>
                      <select
                        value={projServiceLine}
                        onChange={(e) => setProjServiceLine(e.target.value as ServiceLineKey)}
                        className={inputCls}
                      >
                        <option value="tari">Musik Iringan Tari</option>
                        <option value="digital">Musik Non-Tari</option>
                        <option value="transkripsi">Transkripsi Musik</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nama Paket / Keterangan Paket *
                      </label>
                      <input
                        required
                        value={projPackageName}
                        onChange={(e) => setProjPackageName(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Total Biaya Kontrak (Rp) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={projTotalPrice}
                        onChange={(e) => setProjTotalPrice(e.target.value)}
                        className={`${inputCls} font-mono font-bold`}
                      />
                      <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                        DP: {formatRupiah(computedFinancePreview.dp)} · Sisa: {formatRupiah(computedFinancePreview.remaining)}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Tautan Video / Referensi Materi
                      </label>
                      <input
                        type="url"
                        value={projVideoLink}
                        onChange={(e) => setProjVideoLink(e.target.value)}
                        placeholder="https://..."
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 cursor-pointer">
                      <div>
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                          Tambahan Vokal / Session Player
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Tandai bila termasuk sesi rekaman vokal/pemain
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={projHasAddon}
                        onChange={(e) => setProjHasAddon(e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                    </label>

                    {projServiceLine === 'tari' ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Opsi Sorak (Khusus Musik Tari)
                        </label>
                        <input
                          value={projSorakOption}
                          onChange={(e) => setProjSorakOption(e.target.value)}
                          placeholder="Tidak Perlu Sorak / Laki-laki / Campuran"
                          className={inputCls}
                        />
                      </div>
                    ) : (
                      projHasAddon && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Nominal Add-on Vokal/Player (Rp)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={projAddonAmount}
                            onChange={(e) => setProjAddonAmount(e.target.value)}
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      )
                    )}
                  </div>

                  {projServiceLine === 'tari' && projHasAddon && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nominal Add-on Vokal/Player (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={projAddonAmount}
                        onChange={(e) => setProjAddonAmount(e.target.value)}
                        className={`${inputCls} font-mono max-w-xs`}
                      />
                    </div>
                  )}

                  {/* Technical Spec Rows */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                        Rincian Spesifikasi Teknis ({projSpecs.length}/35)
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {projSpecs.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                          <input
                            value={row.key}
                            onChange={(e) =>
                              setProjSpecs((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item))
                              )
                            }
                            placeholder="Nama parameter"
                            className={`${inputCls} sm:col-span-4 font-semibold`}
                          />
                          <input
                            value={row.val}
                            onChange={(e) =>
                              setProjSpecs((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, val: e.target.value } : item))
                              )
                            }
                            placeholder="Nilai spesifikasi"
                            className={`${inputCls} sm:col-span-7`}
                          />
                          <button
                            type="button"
                            onClick={() => setProjSpecs((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Hapus baris spesifikasi"
                            className="sm:col-span-1 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Add New Spec Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800">
                      <input
                        value={newSpecKey}
                        onChange={(e) => setNewSpecKey(e.target.value)}
                        placeholder="Parameter baru (cth: Tempo Target)"
                        className={`${inputCls} sm:col-span-4`}
                      />
                      <input
                        value={newSpecVal}
                        onChange={(e) => setNewSpecVal(e.target.value)}
                        placeholder="Nilai baru (cth: 112 BPM Dinamis)"
                        className={`${inputCls} sm:col-span-6`}
                      />
                      <button
                        type="button"
                        onClick={handleAddSpecRow}
                        className="sm:col-span-2 h-10 px-3 rounded-xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah</span>
                      </button>
                    </div>
                  </div>

                  {/* Synopsis & Notification Note */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Sinopsis / Catatan Konsep Garapan
                      </label>
                      <textarea
                        rows={4}
                        value={projSinopsis}
                        onChange={(e) => setProjSinopsis(e.target.value)}
                        placeholder="Sinopsis atau arahan musikal proyek..."
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Ringkasan Pembaruan untuk Notifikasi Klien (Opsional)
                      </label>
                      <input
                        value={projUpdateNote}
                        onChange={(e) => setProjUpdateNote(e.target.value)}
                        placeholder="Contoh: Penyesuaian durasi akhir dan tambahan instrumen gamelan."
                        className={inputCls}
                      />
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
