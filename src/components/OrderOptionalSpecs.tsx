import { Plus, Sparkles, Trash2 } from 'lucide-react';
import React from 'react';
import type { ServiceLineKey } from '../types';

export interface StandarSegment {
  id: string;
  durasi: string;
  struktur: string;
  nuansa: string;
  link: string;
}

export interface ProSegment {
  id: string;
  label: string;
  bpm: string;
  durasi: string;
  link: string;
  desc: string;
}

interface OrderOptionalSpecsProps {
  serviceLine: ServiceLineKey;
  packageKey: string;
  inputCls: string;
  kotaProvinsi: string;
  setKotaProvinsi: (v: string) => void;
  videoLink: string;
  setVideoLink: (v: string) => void;
  // Tari fields
  koreografer: string;
  setKoreografer: (v: string) => void;
  jenisTari: string;
  setJenisTari: (v: string) => void;
  jenisTariOther: string;
  setJenisTariOther: (v: string) => void;
  budayaDaerah: string;
  setBudayaDaerah: (v: string) => void;
  nuansaDasar: string;
  setNuansaDasar: (v: string) => void;
  nuansaOther: string;
  setNuansaOther: (v: string) => void;
  instrumenTari: string;
  setInstrumenTari: (v: string) => void;
  sorakOption: string;
  setSorakOption: (v: string) => void;
  strukturOptions: string[];
  selectedStruktur: string[];
  setSelectedStruktur: React.Dispatch<React.SetStateAction<string[]>>;
  newStrukturInput: string;
  setNewStrukturInput: (v: string) => void;
  onAddCustomStruktur: () => void;
  standarSegments: StandarSegment[];
  setStandarSegments: React.Dispatch<React.SetStateAction<StandarSegment[]>>;
  proIntroMode: string;
  setProIntroMode: (v: string) => void;
  proSegments: ProSegment[];
  setProSegments: React.Dispatch<React.SetStateAction<ProSegment[]>>;
  customScale: string;
  setCustomScale: (v: string) => void;
  customInstruments: string;
  setCustomInstruments: (v: string) => void;
  customDeliverables: string;
  setCustomDeliverables: (v: string) => void;
  sinopsis: string;
  setSinopsis: (v: string) => void;
  onOpenAiModal: () => void;
  // Non-Tari fields
  nonTariJenis: string;
  setNonTariJenis: (v: string) => void;
  nonTariGenre: string;
  setNonTariGenre: (v: string) => void;
  nonTariNuansa: string;
  setNonTariNuansa: (v: string) => void;
  nonTariTempoKey: string;
  setNonTariTempoKey: (v: string) => void;
  nonTariInstrumen: string;
  setNonTariInstrumen: (v: string) => void;
  nonTariStruktur: string;
  setNonTariStruktur: (v: string) => void;
  nonTariLirik: string;
  setNonTariLirik: (v: string) => void;
  nonTariPlatform: string;
  setNonTariPlatform: (v: string) => void;
  nonTariOutput: string;
  setNonTariOutput: (v: string) => void;
  nonTariCustomCount: string;
  setNonTariCustomCount: (v: string) => void;
  nonTariCustomLicense: string;
  setNonTariCustomLicense: (v: string) => void;
  nonTariCustomDetail: string;
  setNonTariCustomDetail: (v: string) => void;
  // Transkripsi fields
  transJenis: string;
  setTransJenis: (v: string) => void;
  transFormatNotasi: string;
  setTransFormatNotasi: (v: string) => void;
  transInstrumen: string;
  setTransInstrumen: (v: string) => void;
  transFileOutput: string;
  setTransFileOutput: (v: string) => void;
  transBagianWaktu: string;
  setTransBagianWaktu: (v: string) => void;
  transNadaBirama: string;
  setTransNadaBirama: (v: string) => void;
  transTujuan: string;
  setTransTujuan: (v: string) => void;
  transCatatan: string;
  setTransCatatan: (v: string) => void;
  transCustomCount: string;
  setTransCustomCount: (v: string) => void;
  transCustomStandard: string;
  setTransCustomStandard: (v: string) => void;
  transCustomDetail: string;
  setTransCustomDetail: (v: string) => void;
}

export function OrderOptionalSpecs(props: OrderOptionalSpecsProps) {
  const {
    serviceLine,
    packageKey,
    inputCls,
    kotaProvinsi,
    setKotaProvinsi,
    videoLink,
    setVideoLink,
  } = props;

  return (
    <div className="space-y-5 pt-4 border-t border-slate-200/80 dark:border-slate-800">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {serviceLine !== 'transkripsi' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Kota, Provinsi
            </label>
            <input
              value={kotaProvinsi}
              onChange={(e) => setKotaProvinsi(e.target.value)}
              placeholder="Contoh: Samarinda, Kalimantan Timur"
              className={inputCls}
            />
          </div>
        )}

        <div className={serviceLine === 'transkripsi' ? 'sm:col-span-2' : ''}>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            {serviceLine === 'transkripsi'
              ? 'Tautan Audio / Video Sumber (Google Drive / YouTube)'
              : 'Tautan Video / Lagu Referensi (Google Drive / YouTube)'}
          </label>
          <input
            type="url"
            value={videoLink}
            onChange={(e) => setVideoLink(e.target.value)}
            placeholder="https://drive.google.com/... atau https://youtube.com/..."
            className={inputCls}
          />
        </div>
      </div>

      {/* MUSIK IRINGAN TARI */}
      {serviceLine === 'tari' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Koreografer
              </label>
              <input
                value={props.koreografer}
                onChange={(e) => props.setKoreografer(e.target.value)}
                placeholder="Nama penata tari"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Jenis Tari
              </label>
              <select
                value={props.jenisTari}
                onChange={(e) => props.setJenisTari(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih jika sudah ditentukan —</option>
                <option value="Tari tradisional">Tari tradisional</option>
                <option value="Tari kreasi">Tari kreasi</option>
                <option value="Tari kontemporer">Tari kontemporer</option>
                <option value="Lain-lain">Lain-lain (Isi manual)</option>
              </select>
              {props.jenisTari === 'Lain-lain' && (
                <input
                  value={props.jenisTariOther}
                  onChange={(e) => props.setJenisTariOther(e.target.value)}
                  placeholder="Tuliskan jenis tari Anda..."
                  className={`${inputCls} mt-2`}
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Latar Belakang Budaya / Daerah
              </label>
              <input
                value={props.budayaDaerah}
                onChange={(e) => props.setBudayaDaerah(e.target.value)}
                placeholder="Contoh: Kutai / Dayak Kenyah"
                className={inputCls}
              />
            </div>
          </div>

          {packageKey === 'dasar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nuansa Musik Utama
                </label>
                <select
                  value={props.nuansaDasar}
                  onChange={(e) => props.setNuansaDasar(e.target.value)}
                  className={inputCls}
                >
                  <option value="">— Pilih nuansa musik —</option>
                  <option value="Sakral / Ritual">Sakral / Ritual</option>
                  <option value="Ceria / Enerjik">Ceria / Enerjik</option>
                  <option value="Dramatis">Dramatis</option>
                  <option value="Misterius">Misterius</option>
                  <option value="Other">Lainnya (Tulis sendiri)</option>
                </select>
                {props.nuansaDasar === 'Other' && (
                  <input
                    value={props.nuansaOther}
                    onChange={(e) => props.setNuansaOther(e.target.value)}
                    placeholder="Sebutkan nuansa musik..."
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Instrumen Dominan
                </label>
                <input
                  value={props.instrumenTari}
                  onChange={(e) => props.setInstrumenTari(e.target.value)}
                  placeholder="Contoh: Gendang, Gong, Sape, Suling..."
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {packageKey === 'standar' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Struktur Tari / Suasana
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {props.strukturOptions.map((item) => (
                    <label
                      key={item}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-xs text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={props.selectedStruktur.includes(item)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            props.setSelectedStruktur((prev) => [...prev, item]);
                          } else {
                            props.setSelectedStruktur((prev) => prev.filter((x) => x !== item));
                          }
                        }}
                        className="accent-indigo-600"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={props.newStrukturInput}
                    onChange={(e) => props.setNewStrukturInput(e.target.value)}
                    placeholder="Tambah nama struktur baru..."
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={props.onAddCustomStruktur}
                    className="px-4 py-2 rounded-xl border border-indigo-600 text-indigo-600 dark:text-indigo-400 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Urutan Nuansa &amp; Durasi per Bagian
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      props.setStandarSegments((prev) => [
                        ...prev,
                        { id: `seg-${Date.now()}`, durasi: '', struktur: '', nuansa: '', link: '' },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Bagian</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {props.standarSegments.map((seg, idx) => (
                    <div
                      key={seg.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                          Bagian {idx + 1}
                        </span>
                        {props.standarSegments.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              props.setStandarSegments((prev) => prev.filter((x) => x.id !== seg.id))
                            }
                            className="text-xs text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          value={seg.durasi}
                          onChange={(e) =>
                            props.setStandarSegments((prev) =>
                              prev.map((x) => (x.id === seg.id ? { ...x, durasi: e.target.value } : x))
                            )
                          }
                          placeholder="Durasi (cth: 00:00 - 01:15)"
                          className={`${inputCls} font-mono`}
                        />
                        <input
                          value={seg.struktur}
                          onChange={(e) =>
                            props.setStandarSegments((prev) =>
                              prev.map((x) => (x.id === seg.id ? { ...x, struktur: e.target.value } : x))
                            )
                          }
                          placeholder="Nama Adegan (cth: Opening)"
                          className={inputCls}
                        />
                        <input
                          value={seg.nuansa}
                          onChange={(e) =>
                            props.setStandarSegments((prev) =>
                              prev.map((x) => (x.id === seg.id ? { ...x, nuansa: e.target.value } : x))
                            )
                          }
                          placeholder="Nuansa & Tempo (cth: Misterius lambat)"
                          className={inputCls}
                        />
                        <input
                          type="url"
                          value={seg.link}
                          onChange={(e) =>
                            props.setStandarSegments((prev) =>
                              prev.map((x) => (x.id === seg.id ? { ...x, link: e.target.value } : x))
                            )
                          }
                          placeholder="Link Referensi"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(packageKey === 'pro' || packageKey === 'custom') && (
            <div className="space-y-5">
              {packageKey === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Skala &amp; Format Garapan
                    </label>
                    <select
                      value={props.customScale}
                      onChange={(e) => props.setCustomScale(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">— Pilih skala garapan —</option>
                      <option value="Tari Tunggal / Duet / Trio">Tari Tunggal / Duet / Trio</option>
                      <option value="Tari Kelompok / Massal">Tari Kelompok / Massal</option>
                      <option value="Sendratari / Teater Tari">Sendratari / Teater Tari</option>
                      <option value="Musik Parade / Karnaval Budaya">Musik Parade / Karnaval Budaya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Kebutuhan Instrumen Khusus
                    </label>
                    <input
                      value={props.customInstruments}
                      onChange={(e) => props.setCustomInstruments(e.target.value)}
                      placeholder="Contoh: Full Gambus + Perkusi + String"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Keterangan Awal Masuknya Musik &amp; Tari
                </label>
                {packageKey === 'pro' ? (
                  <select
                    value={props.proIntroMode}
                    onChange={(e) => props.setProIntroMode(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">— Pilih pola masuk musik & tari —</option>
                    <option value="Diawali musik pembuka terlebih dahulu, kemudian penari masuk">
                      Diawali musik pembuka terlebih dahulu, kemudian penari masuk
                    </option>
                    <option value="Hanya diberi kode/isyarat musik, lalu penari langsung masuk ke gerakan">
                      Hanya diberi kode/isyarat musik, lalu penari langsung masuk ke gerakan
                    </option>
                    <option value="Musik dan gerakan tari masuk bersamaan sejak detik pertama">
                      Musik dan gerakan tari masuk bersamaan sejak detik pertama
                    </option>
                  </select>
                ) : (
                  <input
                    value={props.proIntroMode}
                    onChange={(e) => props.setProIntroMode(e.target.value)}
                    placeholder="Jelaskan kode/intro awal masuk tari..."
                    className={inputCls}
                  />
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Rincian Video Google Drive, Tempo (BPM) &amp; Durasi per Bagian
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      props.setProSegments((prev) => [
                        ...prev,
                        {
                          id: `pro-${Date.now()}`,
                          label: `Bagian ${prev.length + 1}`,
                          bpm: '',
                          durasi: '',
                          link: '',
                          desc: '',
                        },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Bagian</span>
                  </button>
                </div>

                {props.proSegments.map((seg, idx) => (
                  <div
                    key={seg.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        Segmen {idx + 1}
                      </span>
                      {props.proSegments.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            props.setProSegments((prev) => prev.filter((x) => x.id !== seg.id))
                          }
                          className="text-xs text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        value={seg.label}
                        onChange={(e) =>
                          props.setProSegments((prev) =>
                            prev.map((x) => (x.id === seg.id ? { ...x, label: e.target.value } : x))
                          )
                        }
                        placeholder="Label (Video 1)"
                        className={inputCls}
                      />
                      <input
                        value={seg.bpm}
                        onChange={(e) =>
                          props.setProSegments((prev) =>
                            prev.map((x) => (x.id === seg.id ? { ...x, bpm: e.target.value } : x))
                          )
                        }
                        placeholder="Tempo (120 BPM)"
                        className={`${inputCls} font-mono`}
                      />
                      <input
                        value={seg.durasi}
                        onChange={(e) =>
                          props.setProSegments((prev) =>
                            prev.map((x) => (x.id === seg.id ? { ...x, durasi: e.target.value } : x))
                          )
                        }
                        placeholder="00:00 - 01:15"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <input
                      type="url"
                      value={seg.link}
                      onChange={(e) =>
                        props.setProSegments((prev) =>
                          prev.map((x) => (x.id === seg.id ? { ...x, link: e.target.value } : x))
                        )
                      }
                      placeholder="Tautan Video Google Drive Bagian Ini"
                      className={inputCls}
                    />
                    <textarea
                      rows={2}
                      value={seg.desc}
                      onChange={(e) =>
                        props.setProSegments((prev) =>
                          prev.map((x) => (x.id === seg.id ? { ...x, desc: e.target.value } : x))
                        )
                      }
                      placeholder="Urutan nuansa musik & keterangan masuknya penari..."
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>

              {packageKey === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Kebutuhan Output File &amp; Teknis Tambahan
                  </label>
                  <input
                    value={props.customDeliverables}
                    onChange={(e) => props.setCustomDeliverables(e.target.value)}
                    placeholder="Contoh: Master WAV + MP3 + Stems per instrumen + Click track"
                    className={inputCls}
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tambahan Sorak (Khusus Musik Tari)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['Tidak Perlu Sorak', 'Ya, Tambahkan Sorak'].map((opt) => (
                <label
                  key={opt}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <input
                    type="radio"
                    name="sorak"
                    checked={props.sorakOption === opt}
                    onChange={() => props.setSorakOption(opt)}
                    className="accent-indigo-600"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Sinopsis Tari + On-Demand AI Modal Trigger */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200/80 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sinopsis Karya Tari (Opsional)
              </label>
              <button
                type="button"
                onClick={props.onOpenAiModal}
                className="px-3.5 py-2 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-indigo-50/75 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Bantu Susun Sinopsis dengan AI</span>
              </button>
            </div>
            <textarea
              rows={4}
              value={props.sinopsis}
              onChange={(e) => props.setSinopsis(e.target.value)}
              placeholder="Ketik sinopsis karya tari jika sudah ada, atau gunakan tombol Asisten AI di atas..."
              className={inputCls}
            />
          </div>
        </div>
      )}

      {/* MUSIK NON-TARI */}
      {serviceLine === 'digital' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Jenis Kebutuhan Produksi
              </label>
              <select
                value={props.nonTariJenis}
                onChange={(e) => props.setNonTariJenis(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih kebutuhan produksi —</option>
                <option value="Aransemen Lagu Orisinal">Aransemen Lagu Orisinal</option>
                <option value="Aransemen Ulang / Cover / Remix">Aransemen Ulang / Cover / Remix</option>
                <option value="Scoring Film / Video / Konten">Scoring Film / Video / Konten</option>
                <option value="Jingle Brand / Iklan">Jingle Brand / Iklan</option>
                <option value="Mars / Himne Instansi">Mars / Himne Instansi</option>
                <option value="Backsound Podcast / Game">Backsound Podcast / Game</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Genre / Gaya Musik
              </label>
              <input
                value={props.nonTariGenre}
                onChange={(e) => props.setNonTariGenre(e.target.value)}
                placeholder="Contoh: Pop Akustik, Sinematik Orkestra, Folk"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Nuansa / Mood Utama
              </label>
              <input
                value={props.nonTariNuansa}
                onChange={(e) => props.setNonTariNuansa(e.target.value)}
                placeholder="Contoh: Hangat, Megah, Melankolis"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tempo (BPM) &amp; Nada Dasar
              </label>
              <input
                value={props.nonTariTempoKey}
                onChange={(e) => props.setNonTariTempoKey(e.target.value)}
                placeholder="Contoh: 95 BPM, C Mayor"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Susunan Instrumen
            </label>
            <input
              value={props.nonTariInstrumen}
              onChange={(e) => props.setNonTariInstrumen(e.target.value)}
              placeholder="Contoh: Piano, Gitar Akustik, Bass, Drum, String Section"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Struktur Lagu / Alur Dinamika
            </label>
            <textarea
              rows={3}
              value={props.nonTariStruktur}
              onChange={(e) => props.setNonTariStruktur(e.target.value)}
              placeholder="Contoh: Intro lembut -> Verse -> Chorus megah -> Bridge -> Outro"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Lirik / Naskah Voice Over
            </label>
            <textarea
              rows={2}
              value={props.nonTariLirik}
              onChange={(e) => props.setNonTariLirik(e.target.value)}
              placeholder="Tempel lirik atau naskah narasi jika ada"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Penggunaan / Platform
              </label>
              <input
                value={props.nonTariPlatform}
                onChange={(e) => props.setNonTariPlatform(e.target.value)}
                placeholder="Contoh: Spotify, YouTube, Film Pendek"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Format File Output
              </label>
              <select
                value={props.nonTariOutput}
                onChange={(e) => props.setNonTariOutput(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih format file —</option>
                <option value="Master WAV (24-bit) + MP3 (320kbps)">Master WAV (24-bit) + MP3 (320kbps)</option>
                <option value="Master WAV + MP3 + Minus One / Karaoke">Master WAV + MP3 + Minus One / Karaoke</option>
                <option value="Full Package + Stems / Multitrack Terpisah">Full Package + Stems / Multitrack Terpisah</option>
              </select>
            </div>
          </div>

          {packageKey === 'custom' && (
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={props.nonTariCustomCount}
                  onChange={(e) => props.setNonTariCustomCount(e.target.value)}
                  placeholder="Jumlah Trek / Lagu"
                  className={inputCls}
                />
                <select
                  value={props.nonTariCustomLicense}
                  onChange={(e) => props.setNonTariCustomLicense(e.target.value)}
                  className={inputCls}
                >
                  <option value="">— Pilih jenis lisensi —</option>
                  <option value="Lisensi Standar (Kredit PrangArt Lab)">Lisensi Standar (Kredit PrangArt Lab)</option>
                  <option value="Lisensi Komersial / Iklan Nasional">Lisensi Komersial / Iklan Nasional</option>
                  <option value="Full Buyout / Hak Cipta Eksklusif Klien">Full Buyout / Hak Cipta Eksklusif Klien</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={props.nonTariCustomDetail}
                onChange={(e) => props.setNonTariCustomDetail(e.target.value)}
                placeholder="Rincian teknis kustom (live recording, loudness, sinkronisasi timecode)"
                className={inputCls}
              />
            </div>
          )}
        </div>
      )}

      {/* TRANSKRIPSI PARTITUR */}
      {serviceLine === 'transkripsi' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Jenis Transkripsi
              </label>
              <select
                value={props.transJenis}
                onChange={(e) => props.setTransJenis(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih jenis transkripsi —</option>
                <option value="Melodi Utama + Simbol Akor">Melodi Utama + Simbol Akor</option>
                <option value="Vokal + Iringan Piano/Gitar">Vokal + Iringan Piano/Gitar</option>
                <option value="Instrumen Solo (Piano / Biola / Gitar / Suling)">
                  Instrumen Solo (Piano / Biola / Gitar / Suling)
                </option>
                <option value="Ensambel / Full Band / Orkestra">Ensambel / Full Band / Orkestra</option>
                <option value="Musik Tradisional / Etnomusikologi">Musik Tradisional / Etnomusikologi</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Format Notasi
              </label>
              <select
                value={props.transFormatNotasi}
                onChange={(e) => props.setTransFormatNotasi(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih format notasi —</option>
                <option value="Not Balok (Staff Notation)">Not Balok (Staff Notation)</option>
                <option value="Not Angka">Not Angka</option>
                <option value="Not Balok + Not Angka (Gabungan)">Not Balok + Not Angka (Gabungan)</option>
                <option value="Not Balok + Tablatur (TAB)">Not Balok + Tablatur (TAB)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Daftar Instrumen yang Ditranskripsi
            </label>
            <input
              value={props.transInstrumen}
              onChange={(e) => props.setTransInstrumen(e.target.value)}
              placeholder="Contoh: Vokal Soprano, Piano, Biola, Kendang"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Format File Hasil
              </label>
              <select
                value={props.transFileOutput}
                onChange={(e) => props.setTransFileOutput(e.target.value)}
                className={inputCls}
              >
                <option value="">— Pilih format output —</option>
                <option value="PDF Siap Cetak">PDF Siap Cetak</option>
                <option value="PDF + Audio Simulasi MIDI / MP3">PDF + Audio Simulasi MIDI / MP3</option>
                <option value="PDF + MIDI + File Proyek (Sibelius / MuseScore / MusicXML)">
                  PDF + MIDI + File Proyek (Sibelius / MuseScore / MusicXML)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Bagian Audio Ditranskripsi
              </label>
              <input
                value={props.transBagianWaktu}
                onChange={(e) => props.setTransBagianWaktu(e.target.value)}
                placeholder="Contoh: Full dari awal hingga akhir"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Nada Dasar &amp; Birama
              </label>
              <input
                value={props.transNadaBirama}
                onChange={(e) => props.setTransNadaBirama(e.target.value)}
                placeholder="Contoh: G Mayor, 4/4"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tujuan Penggunaan Partitur
              </label>
              <input
                value={props.transTujuan}
                onChange={(e) => props.setTransTujuan(e.target.value)}
                placeholder="Contoh: Skripsi/Tesis, Lomba, Dokumentasi"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Catatan Teknis
            </label>
            <textarea
              rows={2}
              value={props.transCatatan}
              onChange={(e) => props.setTransCatatan(e.target.value)}
              placeholder="Contoh: Sertakan lirik di bawah notasi vokal"
              className={inputCls}
            />
          </div>

          {packageKey === 'custom' && (
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={props.transCustomCount}
                  onChange={(e) => props.setTransCustomCount(e.target.value)}
                  placeholder="Jumlah Repertoar / Karya"
                  className={inputCls}
                />
                <select
                  value={props.transCustomStandard}
                  onChange={(e) => props.setTransCustomStandard(e.target.value)}
                  className={inputCls}
                >
                  <option value="">— Pilih standar penulisan —</option>
                  <option value="Partitur Pertunjukan / Orkestrasi">Partitur Pertunjukan / Orkestrasi</option>
                  <option value="Transkripsi Deskriptif Etnomusikologi (Skripsi/Tesis)">
                    Transkripsi Deskriptif Etnomusikologi (Skripsi/Tesis)
                  </option>
                  <option value="Transkripsi Preskriptif / Bahan Ajar">
                    Transkripsi Preskriptif / Bahan Ajar
                  </option>
                </select>
              </div>
              <textarea
                rows={2}
                value={props.transCustomDetail}
                onChange={(e) => props.setTransCustomDetail(e.target.value)}
                placeholder="Jelaskan kebutuhan sistem laras tradisi atau simbol khusus"
                className={inputCls}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
