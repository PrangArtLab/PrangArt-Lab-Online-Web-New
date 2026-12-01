import { Sparkles, X } from 'lucide-react';
import React from 'react';

export interface AiDramaFields {
  tema: string;
  latar: string;
  inspirasi: string;
  gagasan: string;
  gambaran: string;
  perkembangan: string;
  karakter: string;
  sumberGerak: string;
  musik: string;
  instrumen: string;
  kostum: string;
  makna: string;
  pesan: string;
}

export interface AiQuotaInfo {
  limit: number;
  used: number;
  remaining: number;
  lastTimestamp: number;
  cooldownMs: number;
}

interface AiSynopsisModalProps {
  open: boolean;
  judul: string;
  aiFields: AiDramaFields;
  onChangeField: (key: keyof AiDramaFields, value: string) => void;
  aiQuotaInfo: AiQuotaInfo | null;
  aiLoading: boolean;
  aiPreview: string;
  onGenerate: () => void;
  onUsePreview: (text: string) => void;
  onClose: () => void;
}

const inputCls =
  'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:hover:border-slate-700 dark:focus:border-indigo-500 transition-colors';

export function AiSynopsisModal({
  open,
  judul,
  aiFields,
  onChangeField,
  aiQuotaInfo,
  aiLoading,
  aiPreview,
  onGenerate,
  onUsePreview,
  onClose,
}: AiSynopsisModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-synopsis-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.28)] dark:shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50/80 dark:bg-slate-950/50 border-b border-slate-200/80 dark:border-slate-800">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Asisten Sinopsis AI</span>
              {aiQuotaInfo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-600 dark:text-slate-400">
                    Kuota {aiQuotaInfo.used}/{aiQuotaInfo.limit} hari ini
                  </span>
                </>
              )}
            </div>
            <h3
              id="ai-synopsis-modal-title"
              className="text-base font-display font-bold text-slate-950 dark:text-slate-100 truncate"
            >
              Susun Sinopsis Karya Tari
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup asisten AI"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Judul Karya Acuan:</span>
            <strong className="text-slate-950 dark:text-slate-100">
              {judul.trim() || 'Belum diisi — isi Judul Karya pada Data Inti terlebih dahulu'}
            </strong>
          </div>

          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
            Isi poin yang Anda ketahui saja (tidak harus semua). AI akan merangkai draf sinopsis siap pakai yang dapat Anda sunting kembali.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tema Karya
              </label>
              <input
                value={aiFields.tema}
                onChange={(e) => onChangeField('tema', e.target.value)}
                placeholder="Contoh: Keharmonisan alam & ritual adat"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Karakter Gerakan
              </label>
              <input
                value={aiFields.karakter}
                onChange={(e) => onChangeField('karakter', e.target.value)}
                placeholder="Contoh: Lembut, tegas, dinamis"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gambaran Musik Pengiring
              </label>
              <input
                value={aiFields.musik}
                onChange={(e) => onChangeField('musik', e.target.value)}
                placeholder="Contoh: Mengalun khidmat lalu memuncak"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Alat Musik / Instrumen
              </label>
              <input
                value={aiFields.instrumen}
                onChange={(e) => onChangeField('instrumen', e.target.value)}
                placeholder="Contoh: Sape, gendang, gong, suling"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Latar Belakang &amp; Sumber Inspirasi
              </label>
              <textarea
                rows={2}
                value={aiFields.latar}
                onChange={(e) => onChangeField('latar', e.target.value)}
                placeholder="Ceritakan singkat latar belakang penciptaan..."
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Alur Penyajian (Awal – Tengah – Akhir)
              </label>
              <textarea
                rows={2}
                value={aiFields.perkembangan}
                onChange={(e) => onChangeField('perkembangan', e.target.value)}
                placeholder="Gambaran alur dari pembuka hingga klimaks..."
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Makna, Filosofi &amp; Pesan Karya
              </label>
              <textarea
                rows={2}
                value={aiFields.makna}
                onChange={(e) => onChangeField('makna', e.target.value)}
                placeholder="Pesan atau nilai budaya yang ingin disampaikan kepada penonton..."
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={onGenerate}
            className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{aiLoading ? 'Menyusun Draf Sinopsis...' : 'Susun Draf Sinopsis Sekarang'}</span>
          </button>

          {aiPreview && (
            <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Hasil Draf Sinopsis AI
                </span>
                <button
                  type="button"
                  onClick={() => onUsePreview(aiPreview)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Gunakan ke Kolom Sinopsis
                </button>
              </div>
              <textarea
                rows={5}
                readOnly
                value={aiPreview}
                className={inputCls}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
