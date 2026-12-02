import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { safeExternalUrl } from '../lib/format';
import type { PortfolioItem } from '../types';

interface PortfolioManagerPanelProps {
  externalEditItem?: PortfolioItem | null;
  onClearExternalEdit?: () => void;
  showList?: boolean;
  compact?: boolean;
}

function createEmptyPortfolioDraft(): Omit<PortfolioItem, 'id'> {
  return {
    title: '',
    category: 'Musik Tari',
    culture: '',
    duration: '05:00',
    year: String(new Date().getFullYear()),
    audioDemoUrl: '',
    description: '',
  };
}

export function PortfolioManagerPanel({
  externalEditItem = null,
  onClearExternalEdit,
  showList = true,
  compact = false,
}: PortfolioManagerPanelProps) {
  const { siteContent, saveAdminSiteContent, showToast } = useStudio();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Omit<PortfolioItem, 'id'>>(createEmptyPortfolioDraft);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (externalEditItem) {
      setEditingId(externalEditItem.id);
      setDraft({
        title: externalEditItem.title,
        category: externalEditItem.category,
        culture: externalEditItem.culture,
        duration: externalEditItem.duration,
        year: externalEditItem.year,
        audioDemoUrl: externalEditItem.audioDemoUrl || '',
        description: externalEditItem.description,
      });
    }
  }, [externalEditItem]);

  const portfolioList = siteContent?.portfolio || [];

  const resetForm = () => {
    setEditingId(null);
    setDraft(createEmptyPortfolioDraft());
    onClearExternalEdit?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = draft.title.trim();
    const cleanCulture = draft.culture.trim();
    const cleanDuration = draft.duration.trim();
    const cleanYear = draft.year.trim();
    const cleanDesc = draft.description.trim();
    const cleanAudio = (draft.audioDemoUrl || '').trim();

    if (!cleanTitle || !cleanCulture || !cleanDuration || !cleanYear || !cleanDesc) {
      showToast(
        'Data Portofolio Belum Lengkap',
        'Isi judul karya, budaya/gaya musik, durasi, tahun, dan deskripsi singkat terlebih dahulu.',
        'error'
      );
      return;
    }

    if (cleanAudio && !safeExternalUrl(cleanAudio)) {
      showToast(
        'Tautan Audio Tidak Valid',
        'Gunakan URL tautan yang diawali https:// atau http://.',
        'error'
      );
      return;
    }

    if (!editingId && portfolioList.length >= 100) {
      showToast(
        'Batas Maksimal Tercapai',
        'Daftar portofolio maksimal 100 karya. Hapus karya lama sebelum menambah yang baru.',
        'warning'
      );
      return;
    }

    setSaving(true);
    try {
      const normalized: Omit<PortfolioItem, 'id'> = {
        title: cleanTitle.slice(0, 180),
        category: draft.category,
        culture: cleanCulture.slice(0, 140),
        duration: cleanDuration.slice(0, 40),
        year: cleanYear.slice(0, 20),
        audioDemoUrl: cleanAudio.slice(0, 500),
        description: cleanDesc.slice(0, 1000),
      };

      if (editingId) {
        const exists = portfolioList.some((p) => p.id === editingId);
        const updatedList = exists
          ? portfolioList.map((item) => (item.id === editingId ? { ...normalized, id: editingId } : item))
          : [{ ...normalized, id: editingId }, ...portfolioList];
        await saveAdminSiteContent({ portfolio: updatedList });
      } else {
        const nextItem: PortfolioItem = {
          ...normalized,
          id: `pf-${Date.now()}`,
        };
        await saveAdminSiteContent({ portfolio: [nextItem, ...portfolioList] });
      }
      resetForm();
    } catch (err: unknown) {
      showToast(
        'Gagal Menyimpan Portofolio',
        err instanceof Error ? err.message : 'Terjadi kendala saat menyimpan ke Firebase.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await saveAdminSiteContent({
        portfolio: portfolioList.filter((item) => item.id !== id),
      });
      setConfirmDeleteId(null);
      if (editingId === id) {
        resetForm();
      }
    } catch (err: unknown) {
      showToast(
        'Gagal Menghapus Portofolio',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500 transition-colors';

  return (
    <div
      className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-14px_rgba(15,23,42,0.09)] dark:shadow-none ${
        compact ? 'p-5 space-y-4' : 'p-6 space-y-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="space-y-0.5">
          <p className="text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-400">
            Editor Admin · Portofolio Studio ({portfolioList.length}/100)
          </p>
          <h2 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
            {editingId ? 'Ubah Data Karya Portofolio' : 'Tambah Karya Portofolio Baru'}
          </h2>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-400 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Batalkan Edit</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Judul Karya Portofolio *
            </label>
            <input
              required
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder="Contoh: Tari Jepen Mahakam Lembuswana"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kategori *
              </label>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    category: e.target.value as PortfolioItem['category'],
                  }))
                }
                className={inputCls}
              >
                <option value="Musik Tari">Musik Tari</option>
                <option value="Musik Non-Tari">Musik Non-Tari</option>
                <option value="Transkripsi">Transkripsi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Budaya / Gaya *
              </label>
              <input
                required
                value={draft.culture}
                onChange={(e) => setDraft((p) => ({ ...p, culture: e.target.value }))}
                placeholder="Contoh: Melayu Kutai / Orkestra"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Durasi (MM:SS) *
            </label>
            <input
              required
              value={draft.duration}
              onChange={(e) => setDraft((p) => ({ ...p, duration: e.target.value }))}
              placeholder="05:30"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tahun *
            </label>
            <input
              required
              value={draft.year}
              onChange={(e) => setDraft((p) => ({ ...p, year: e.target.value }))}
              placeholder="2026"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tautan Pratinjau Audio / Video (Opsional)
            </label>
            <input
              type="url"
              value={draft.audioDemoUrl || ''}
              onChange={(e) => setDraft((p) => ({ ...p, audioDemoUrl: e.target.value }))}
              placeholder="https://drive.google.com/... atau https://youtube.com/..."
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Deskripsi Singkat Karya *
          </label>
          <textarea
            required
            rows={2}
            value={draft.description}
            onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
            placeholder="Jelaskan karakter musikal, instrumen utama, dan konteks pertunjukan atau produksi."
            className={inputCls}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>
              {saving
                ? 'Menyimpan ke Firestore...'
                : editingId
                ? 'Simpan Perubahan Portofolio'
                : 'Publikasikan ke Portofolio'}
            </span>
          </button>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Langsung tersinkron ke halaman Portofolio publik, Beranda, dan Dashboard Admin.
          </span>
        </div>
      </form>

      {showList && (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2 border-t border-slate-100 dark:border-slate-800">
          {portfolioList.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Portofolio masih kosong. Gunakan formulir di atas untuk mengisi karya pertama.
            </p>
          ) : (
            portfolioList.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <strong className="text-slate-900 dark:text-slate-100 block truncate">
                    {item.title}
                  </strong>
                  <span className="text-slate-500 font-mono tabular-nums">
                    {item.category} · {item.culture} · {item.duration} · {item.year}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setConfirmDeleteId(null);
                      setDraft({
                        title: item.title,
                        category: item.category,
                        culture: item.culture,
                        duration: item.duration,
                        year: item.year,
                        audioDemoUrl: item.audioDemoUrl || '',
                        description: item.description,
                      });
                    }}
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleRemove(item.id)}
                        className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Yakin Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="text-red-600 dark:text-red-400 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
