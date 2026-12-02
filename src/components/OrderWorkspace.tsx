import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Lock,
  MessageCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import {
  formatDateLongID,
  formatRupiah,
  formatSecondsToMMSS,
  normalizeWhatsAppNumber,
  parseDurationToSeconds,
  safeExternalUrl,
} from '../lib/format';
import { downloadOrderDataPdf } from '../lib/pdfExport';
import type { Project, ProjectSpecItem, ServiceLineKey } from '../types';
import { AiSynopsisModal, type AiDramaFields, type AiQuotaInfo } from './AiSynopsisModal';
import { ClientAuthCard } from './ClientAuthCard';
import { OrderOptionalSpecs, type ProSegment, type StandarSegment } from './OrderOptionalSpecs';

interface OrderWorkspaceProps {
  embedded?: boolean;
  onSubmitted?: () => void;
}

const DEFAULT_STRUKTUR_OPTIONS = [
  'Opening',
  'Orientasi Suasana Cerita',
  'Bagian Tengah',
  'Klimaks',
  'Penutup',
];

const EMPTY_AI_FIELDS: AiDramaFields = {
  tema: '',
  latar: '',
  inspirasi: '',
  gagasan: '',
  gambaran: '',
  perkembangan: '',
  karakter: '',
  sumberGerak: '',
  musik: '',
  instrumen: '',
  kostum: '',
  makna: '',
  pesan: '',
};

const ORDER_DRAFT_KEY = 'pal_order_draft_v2';

interface SavedDraft {
  step?: 1 | 2;
  serviceLine?: ServiceLineKey;
  packageKey?: string;
  customPrice?: string;
  contractAgreed?: boolean;
  sanggar?: string;
  kotaProvinsi?: string;
  wa?: string;
  email?: string;
  koreografer?: string;
  judul?: string;
  jenisTari?: string;
  jenisTariOther?: string;
  budayaDaerah?: string;
  durasi?: string;
  videoLink?: string;
  hasVocalAddon?: boolean;
  nuansaDasar?: string;
  nuansaOther?: string;
  instrumenTari?: string;
  sorakOption?: string;
  selectedStruktur?: string[];
  standarSegments?: StandarSegment[];
  proIntroMode?: string;
  proSegments?: ProSegment[];
  customScale?: string;
  customInstruments?: string;
  customDeliverables?: string;
  nonTariJenis?: string;
  nonTariGenre?: string;
  nonTariNuansa?: string;
  nonTariTempoKey?: string;
  nonTariInstrumen?: string;
  nonTariStruktur?: string;
  nonTariLirik?: string;
  nonTariPlatform?: string;
  nonTariOutput?: string;
  nonTariCustomCount?: string;
  nonTariCustomLicense?: string;
  nonTariCustomDetail?: string;
  transInstrumentCount?: number;
  transJenis?: string;
  transFormatNotasi?: string;
  transInstrumen?: string;
  transFileOutput?: string;
  transBagianWaktu?: string;
  transNadaBirama?: string;
  transTujuan?: string;
  transCatatan?: string;
  transCustomCount?: string;
  transCustomStandard?: string;
  transCustomDetail?: string;
  sinopsis?: string;
}

function readSavedDraft(): SavedDraft {
  try {
    const raw = localStorage.getItem(ORDER_DRAFT_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedDraft;
  } catch {
    return {};
  }
}

export function OrderWorkspace({ embedded = false, onSubmitted }: OrderWorkspaceProps) {
  const {
    catalog,
    siteContent,
    clientUser,
    clientToken,
    orderPreset,
    setOrderPreset,
    getFreshToken,
    submitOrder,
    showToast,
  } = useStudio();

  const initialDraft = useMemo(() => readSavedDraft(), []);
  const hasDraftWork = Boolean(initialDraft.judul?.trim());
  const isClientAuthenticated = Boolean(clientUser && clientToken);

  const [step, setStep] = useState<1 | 2>(
    initialDraft.step === 2 && hasDraftWork && Boolean(clientUser && clientToken) ? 2 : 1
  );
  const [showOptionalSpecs, setShowOptionalSpecs] = useState(false);

  const [serviceLine, setServiceLine] = useState<ServiceLineKey>(
    hasDraftWork && initialDraft.serviceLine
      ? initialDraft.serviceLine
      : orderPreset.serviceLine || initialDraft.serviceLine || 'tari'
  );
  const [packageKey, setPackageKey] = useState<string>(
    hasDraftWork && initialDraft.packageKey
      ? initialDraft.packageKey
      : orderPreset.packageKey || initialDraft.packageKey || 'dasar'
  );
  const [customPrice, setCustomPrice] = useState<string>(initialDraft.customPrice || '');
  const [contractAgreed, setContractAgreed] = useState<boolean>(Boolean(initialDraft.contractAgreed));
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPurpose, setAuthPurpose] = useState<'submit' | 'ai'>('submit');
  const [submitting, setSubmitting] = useState(false);
  const [submittedProject, setSubmittedProject] = useState<Project | null>(null);

  // Core Identity & Project Fields
  const [sanggar, setSanggar] = useState(initialDraft.sanggar || '');
  const [kotaProvinsi, setKotaProvinsi] = useState(initialDraft.kotaProvinsi || '');
  const [wa, setWa] = useState(initialDraft.wa || '');
  const [email, setEmail] = useState(initialDraft.email || '');
  const [judul, setJudul] = useState(initialDraft.judul || '');
  const [durasi, setDurasi] = useState(initialDraft.durasi || '');
  const [videoLink, setVideoLink] = useState(initialDraft.videoLink || '');
  const [hasVocalAddon, setHasVocalAddon] = useState<boolean>(Boolean(initialDraft.hasVocalAddon));

  // Optional Tari Specs
  const [koreografer, setKoreografer] = useState(initialDraft.koreografer || '');
  const [jenisTari, setJenisTari] = useState(initialDraft.jenisTari || '');
  const [jenisTariOther, setJenisTariOther] = useState(initialDraft.jenisTariOther || '');
  const [budayaDaerah, setBudayaDaerah] = useState(initialDraft.budayaDaerah || '');
  const [nuansaDasar, setNuansaDasar] = useState(initialDraft.nuansaDasar || '');
  const [nuansaOther, setNuansaOther] = useState(initialDraft.nuansaOther || '');
  const [instrumenTari, setInstrumenTari] = useState(initialDraft.instrumenTari || '');
  const [sorakOption, setSorakOption] = useState(initialDraft.sorakOption || 'Tidak Perlu Sorak');
  const [strukturOptions, setStrukturOptions] = useState<string[]>(DEFAULT_STRUKTUR_OPTIONS);
  const [selectedStruktur, setSelectedStruktur] = useState<string[]>(
    initialDraft.selectedStruktur || []
  );
  const [newStrukturInput, setNewStrukturInput] = useState('');
  const [standarSegments, setStandarSegments] = useState<StandarSegment[]>(
    initialDraft.standarSegments || [{ id: 'seg-1', durasi: '', struktur: '', nuansa: '', link: '' }]
  );
  const [proIntroMode, setProIntroMode] = useState(initialDraft.proIntroMode || '');
  const [proSegments, setProSegments] = useState<ProSegment[]>(
    initialDraft.proSegments || [
      { id: 'pro-1', label: 'Bagian 1', bpm: '', durasi: '', link: '', desc: '' },
    ]
  );
  const [customScale, setCustomScale] = useState(initialDraft.customScale || '');
  const [customInstruments, setCustomInstruments] = useState(initialDraft.customInstruments || '');
  const [customDeliverables, setCustomDeliverables] = useState(initialDraft.customDeliverables || '');

  // Optional Non-Tari Specs
  const [nonTariJenis, setNonTariJenis] = useState(initialDraft.nonTariJenis || '');
  const [nonTariGenre, setNonTariGenre] = useState(initialDraft.nonTariGenre || '');
  const [nonTariNuansa, setNonTariNuansa] = useState(initialDraft.nonTariNuansa || '');
  const [nonTariTempoKey, setNonTariTempoKey] = useState(initialDraft.nonTariTempoKey || '');
  const [nonTariInstrumen, setNonTariInstrumen] = useState(initialDraft.nonTariInstrumen || '');
  const [nonTariStruktur, setNonTariStruktur] = useState(initialDraft.nonTariStruktur || '');
  const [nonTariLirik, setNonTariLirik] = useState(initialDraft.nonTariLirik || '');
  const [nonTariPlatform, setNonTariPlatform] = useState(initialDraft.nonTariPlatform || '');
  const [nonTariOutput, setNonTariOutput] = useState(initialDraft.nonTariOutput || '');
  const [nonTariCustomCount, setNonTariCustomCount] = useState(initialDraft.nonTariCustomCount || '');
  const [nonTariCustomLicense, setNonTariCustomLicense] = useState(
    initialDraft.nonTariCustomLicense || ''
  );
  const [nonTariCustomDetail, setNonTariCustomDetail] = useState(initialDraft.nonTariCustomDetail || '');

  // Transkripsi Calculator + Optional Specs
  const [transInstrumentCount, setTransInstrumentCount] = useState<number>(
    initialDraft.transInstrumentCount || 1
  );
  const [transJenis, setTransJenis] = useState(initialDraft.transJenis || '');
  const [transFormatNotasi, setTransFormatNotasi] = useState(initialDraft.transFormatNotasi || '');
  const [transInstrumen, setTransInstrumen] = useState(initialDraft.transInstrumen || '');
  const [transFileOutput, setTransFileOutput] = useState(initialDraft.transFileOutput || '');
  const [transBagianWaktu, setTransBagianWaktu] = useState(initialDraft.transBagianWaktu || '');
  const [transNadaBirama, setTransNadaBirama] = useState(initialDraft.transNadaBirama || '');
  const [transTujuan, setTransTujuan] = useState(initialDraft.transTujuan || '');
  const [transCatatan, setTransCatatan] = useState(initialDraft.transCatatan || '');
  const [transCustomCount, setTransCustomCount] = useState(initialDraft.transCustomCount || '');
  const [transCustomStandard, setTransCustomStandard] = useState(
    initialDraft.transCustomStandard || ''
  );
  const [transCustomDetail, setTransCustomDetail] = useState(initialDraft.transCustomDetail || '');

  // Optional Synopsis & On-Demand AI Modal State
  const [sinopsis, setSinopsis] = useState(initialDraft.sinopsis || '');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPreview, setAiPreview] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQuotaInfo, setAiQuotaInfo] = useState<AiQuotaInfo | null>(null);
  const [aiFields, setAiFields] = useState<AiDramaFields>({ ...EMPTY_AI_FIELDS });

  // Sync preset when navigated from HomePage CTA (if no active draft title yet)
  useEffect(() => {
    if (!hasDraftWork) {
      setServiceLine(orderPreset.serviceLine);
      setPackageKey(orderPreset.packageKey);
    }
  }, [hasDraftWork, orderPreset]);

  // Autofill client identity from logged-in user
  useEffect(() => {
    if (clientUser) {
      setSanggar((prev) => prev || clientUser.name);
      setWa((prev) => prev || clientUser.wa);
      setEmail((prev) => prev || clientUser.email);
    }
  }, [clientUser]);

  // Auto-persist order draft state into localStorage
  useEffect(() => {
    const draft: SavedDraft = {
      step,
      serviceLine,
      packageKey,
      customPrice,
      contractAgreed,
      sanggar,
      kotaProvinsi,
      wa,
      email,
      koreografer,
      judul,
      jenisTari,
      jenisTariOther,
      budayaDaerah,
      durasi,
      videoLink,
      hasVocalAddon,
      nuansaDasar,
      nuansaOther,
      instrumenTari,
      sorakOption,
      selectedStruktur,
      standarSegments,
      proIntroMode,
      proSegments,
      customScale,
      customInstruments,
      customDeliverables,
      nonTariJenis,
      nonTariGenre,
      nonTariNuansa,
      nonTariTempoKey,
      nonTariInstrumen,
      nonTariStruktur,
      nonTariLirik,
      nonTariPlatform,
      nonTariOutput,
      nonTariCustomCount,
      nonTariCustomLicense,
      nonTariCustomDetail,
      transInstrumentCount,
      transJenis,
      transFormatNotasi,
      transInstrumen,
      transFileOutput,
      transBagianWaktu,
      transNadaBirama,
      transTujuan,
      transCatatan,
      transCustomCount,
      transCustomStandard,
      transCustomDetail,
      sinopsis,
    };
    try {
      localStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }, [
    step,
    serviceLine,
    packageKey,
    customPrice,
    contractAgreed,
    sanggar,
    kotaProvinsi,
    wa,
    email,
    koreografer,
    judul,
    jenisTari,
    jenisTariOther,
    budayaDaerah,
    durasi,
    videoLink,
    hasVocalAddon,
    nuansaDasar,
    nuansaOther,
    instrumenTari,
    sorakOption,
    selectedStruktur,
    standarSegments,
    proIntroMode,
    proSegments,
    customScale,
    customInstruments,
    customDeliverables,
    nonTariJenis,
    nonTariGenre,
    nonTariNuansa,
    nonTariTempoKey,
    nonTariInstrumen,
    nonTariStruktur,
    nonTariLirik,
    nonTariPlatform,
    nonTariOutput,
    nonTariCustomCount,
    nonTariCustomLicense,
    nonTariCustomDetail,
    transInstrumentCount,
    transJenis,
    transFormatNotasi,
    transInstrumen,
    transFileOutput,
    transBagianWaktu,
    transNadaBirama,
    transTujuan,
    transCatatan,
    transCustomCount,
    transCustomStandard,
    transCustomDetail,
    sinopsis,
  ]);

  // Fetch AI quota when client is signed in & AI modal opened
  useEffect(() => {
    let cancelled = false;
    if (clientToken && aiModalOpen) {
      void getFreshToken().then((fresh) => {
        if (!fresh || cancelled) return;
        fetch('/api/ai/quota', {
          credentials: 'same-origin',
          headers: {
            Authorization: `Bearer ${fresh}`,
            'X-Requested-With': 'XMLHttpRequest',
          },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!cancelled && data && typeof data.remaining === 'number') {
              setAiQuotaInfo(data);
            }
          })
          .catch(() => {});
      });
    }
    return () => {
      cancelled = true;
    };
  }, [clientToken, aiModalOpen, getFreshToken]);

  const activeSvc = catalog?.[serviceLine];
  const activePkg =
    activeSvc?.packages?.[packageKey] ||
    (activeSvc ? Object.values(activeSvc.packages)[0] : undefined);

  const handleResetDraft = () => {
    try {
      localStorage.removeItem(ORDER_DRAFT_KEY);
    } catch {
      // ignore
    }
    setStep(1);
    setShowOptionalSpecs(false);
    setJudul('');
    setDurasi('');
    setVideoLink('');
    setSinopsis('');
    setCustomPrice('');
    setContractAgreed(false);
    setHasVocalAddon(false);
    setKoreografer('');
    setJenisTari('');
    setJenisTariOther('');
    setBudayaDaerah('');
    setKotaProvinsi('');
    setNuansaDasar('');
    setNuansaOther('');
    setInstrumenTari('');
    setSorakOption('Tidak Perlu Sorak');
    setSelectedStruktur([]);
    setStandarSegments([{ id: 'seg-1', durasi: '', struktur: '', nuansa: '', link: '' }]);
    setProIntroMode('');
    setProSegments([{ id: 'pro-1', label: 'Bagian 1', bpm: '', durasi: '', link: '', desc: '' }]);
    setCustomScale('');
    setCustomInstruments('');
    setCustomDeliverables('');
    setNonTariJenis('');
    setNonTariGenre('');
    setNonTariNuansa('');
    setNonTariTempoKey('');
    setNonTariInstrumen('');
    setNonTariStruktur('');
    setNonTariLirik('');
    setNonTariPlatform('');
    setNonTariOutput('');
    setNonTariCustomCount('');
    setNonTariCustomLicense('');
    setNonTariCustomDetail('');
    setTransInstrumentCount(1);
    setTransJenis('');
    setTransFormatNotasi('');
    setTransInstrumen('');
    setTransFileOutput('');
    setTransBagianWaktu('');
    setTransNadaBirama('');
    setTransTujuan('');
    setTransCatatan('');
    setTransCustomCount('');
    setTransCustomStandard('');
    setTransCustomDetail('');
    setAiPreview('');
    setAiFields({ ...EMPTY_AI_FIELDS });
    showToast('Draf Direset', 'Isian formulir pemesanan telah dikosongkan.', 'info');
  };

  const handleSelectServiceLine = (nextSvc: ServiceLineKey) => {
    setServiceLine(nextSvc);
    const nextPkg = catalog?.[nextSvc]?.packages?.[packageKey] ? packageKey : 'dasar';
    setPackageKey(nextPkg);
    setOrderPreset({ serviceLine: nextSvc, packageKey: nextPkg });
    setCustomPrice('');
    if (nextSvc === 'transkripsi') {
      setHasVocalAddon(false);
    }
  };

  const handleSelectPackage = (nextPkg: string) => {
    setPackageKey(nextPkg);
    setOrderPreset({ serviceLine, packageKey: nextPkg });
    setCustomPrice('');
  };

  const handleGoToStep2 = () => {
    setStep(2);
    if (!isClientAuthenticated) {
      showToast(
        'Login Akun Klien Diperlukan',
        'Silakan masuk atau daftar akun klien terlebih dahulu sebelum mengisi formulir pemesanan.',
        'info'
      );
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToStep1 = () => {
    setStep(1);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const durationSeconds = useMemo(() => parseDurationToSeconds(durasi), [durasi]);
  const durationFormatInvalid = Boolean(durasi.trim()) && durationSeconds === null;
  const billableMinutes = useMemo(() => {
    if (durationSeconds === null || durationSeconds <= 0) return 1;
    return Math.max(1, Math.ceil(durationSeconds / 60));
  }, [durationSeconds]);

  const durationOverLimit = useMemo(() => {
    if (serviceLine === 'transkripsi') return false;
    if (!activePkg || packageKey === 'custom' || activePkg.isCustom || !activePkg.maxSeconds) {
      return false;
    }
    return durationSeconds !== null && durationSeconds > activePkg.maxSeconds;
  }, [serviceLine, activePkg, packageKey, durationSeconds]);

  const pricing = useMemo(() => {
    if (!activeSvc || !activePkg) {
      return {
        isCustomPkg: false,
        basePrice: 0,
        addonAmount: 0,
        totalPrice: 0,
        breakdownNote: '',
      };
    }

    const isCustomPkg = packageKey === 'custom' || Boolean(activePkg.isCustom);
    const rawCustom = Number(customPrice);
    const parsedCustom =
      customPrice && Number.isFinite(rawCustom) && rawCustom > 0 ? Math.round(rawCustom) : 0;

    let basePrice = 0;
    let breakdownNote = '';

    if (isCustomPkg) {
      basePrice = parsedCustom;
    } else if (parsedCustom > 0) {
      basePrice = parsedCustom;
      breakdownNote = 'Harga kesepakatan khusus';
    } else if (serviceLine === 'transkripsi') {
      const rawRate = Number(activePkg.price || 0);
      const rate = Number.isFinite(rawRate) && rawRate > 0 ? Math.round(rawRate) : 0;
      if (packageKey === 'komplet' || activePkg.billingUnit === 'per_min_complete') {
        basePrice = rate * billableMinutes;
        breakdownNote = `${formatRupiah(rate)} × ${billableMinutes} mnt (min. 1 mnt, full ensemble)`;
      } else {
        const inst = Math.max(1, transInstrumentCount);
        basePrice = rate * billableMinutes * inst;
        breakdownNote = `${formatRupiah(rate)} × ${billableMinutes} mnt × ${inst} instrumen`;
      }
    } else {
      const rawPkgPrice = Number(activePkg.price || 0);
      basePrice = Number.isFinite(rawPkgPrice) && rawPkgPrice > 0 ? Math.round(rawPkgPrice) : 0;
    }

    const rawAddon = Number(activeSvc.addonPrice || 250000);
    const addonPrice = Number.isFinite(rawAddon) && rawAddon >= 0 ? Math.round(rawAddon) : 250000;
    const addonAmount = serviceLine !== 'transkripsi' && hasVocalAddon ? addonPrice : 0;
    const totalPrice = basePrice + addonAmount;

    return {
      isCustomPkg,
      basePrice,
      addonAmount,
      totalPrice,
      breakdownNote,
    };
  }, [
    activeSvc,
    activePkg,
    packageKey,
    customPrice,
    serviceLine,
    billableMinutes,
    transInstrumentCount,
    hasVocalAddon,
  ]);

  const optionalFilledCount = useMemo(() => {
    let count = 0;
    if (videoLink.trim()) count += 1;
    if (serviceLine !== 'transkripsi' && kotaProvinsi.trim()) count += 1;

    if (serviceLine === 'tari') {
      if (koreografer.trim()) count += 1;
      if (jenisTari.trim()) count += 1;
      if (budayaDaerah.trim()) count += 1;
      if (sinopsis.trim()) count += 1;
      if (sorakOption !== 'Tidak Perlu Sorak') count += 1;
      if (packageKey === 'dasar') {
        if (nuansaDasar.trim()) count += 1;
        if (instrumenTari.trim()) count += 1;
      } else if (packageKey === 'standar') {
        if (selectedStruktur.length > 0) count += 1;
        if (standarSegments.some((s) => s.durasi.trim() || s.struktur.trim() || s.nuansa.trim() || s.link.trim())) {
          count += 1;
        }
      } else {
        if (proIntroMode.trim()) count += 1;
        if (proSegments.some((s) => s.bpm.trim() || s.durasi.trim() || s.desc.trim() || s.link.trim())) {
          count += 1;
        }
        if (packageKey === 'custom') {
          if (customScale.trim()) count += 1;
          if (customInstruments.trim()) count += 1;
          if (customDeliverables.trim()) count += 1;
        }
      }
    } else if (serviceLine === 'digital') {
      [
        nonTariJenis,
        nonTariGenre,
        nonTariNuansa,
        nonTariTempoKey,
        nonTariInstrumen,
        nonTariStruktur,
        nonTariLirik,
        nonTariPlatform,
        nonTariOutput,
      ].forEach((val) => {
        if (val.trim()) count += 1;
      });
      if (packageKey === 'custom') {
        [nonTariCustomCount, nonTariCustomLicense, nonTariCustomDetail].forEach((val) => {
          if (val.trim()) count += 1;
        });
      }
    } else {
      [
        transJenis,
        transFormatNotasi,
        transInstrumen,
        transFileOutput,
        transBagianWaktu,
        transNadaBirama,
        transTujuan,
        transCatatan,
      ].forEach((val) => {
        if (val.trim()) count += 1;
      });
      if (packageKey === 'custom') {
        [transCustomCount, transCustomStandard, transCustomDetail].forEach((val) => {
          if (val.trim()) count += 1;
        });
      }
    }
    return count;
  }, [
    videoLink,
    serviceLine,
    kotaProvinsi,
    koreografer,
    jenisTari,
    budayaDaerah,
    sinopsis,
    sorakOption,
    packageKey,
    nuansaDasar,
    instrumenTari,
    selectedStruktur.length,
    standarSegments,
    proIntroMode,
    proSegments,
    customScale,
    customInstruments,
    customDeliverables,
    nonTariJenis,
    nonTariGenre,
    nonTariNuansa,
    nonTariTempoKey,
    nonTariInstrumen,
    nonTariStruktur,
    nonTariLirik,
    nonTariPlatform,
    nonTariOutput,
    nonTariCustomCount,
    nonTariCustomLicense,
    nonTariCustomDetail,
    transJenis,
    transFormatNotasi,
    transInstrumen,
    transFileOutput,
    transBagianWaktu,
    transNadaBirama,
    transTujuan,
    transCatatan,
    transCustomCount,
    transCustomStandard,
    transCustomDetail,
  ]);

  const handleAddCustomStruktur = () => {
    const val = newStrukturInput.trim();
    if (!val) {
      showToast('Isi Struktur', 'Ketik nama suasana atau struktur tari terlebih dahulu.', 'warning');
      return;
    }
    if (!strukturOptions.includes(val)) {
      setStrukturOptions((prev) => [...prev, val]);
    }
    if (!selectedStruktur.includes(val)) {
      setSelectedStruktur((prev) => [...prev, val]);
    }
    setNewStrukturInput('');
  };

  const handleGenerateAISynopsis = async () => {
    const freshToken = await getFreshToken();
    if (!freshToken) {
      showToast(
        'Masuk Diperlukan',
        'Silakan masuk dengan email Google terlebih dahulu untuk menggunakan Asisten AI.',
        'warning'
      );
      setAuthPurpose('ai');
      setAuthModalOpen(true);
      return;
    }
    if (!judul.trim()) {
      showToast('Judul Kosong', 'Isi Judul Karya / Proyek pada Data Inti terlebih dahulu.', 'warning');
      return;
    }

    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/synopsis', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${freshToken}`,
        },
        body: JSON.stringify({
          judul: judul.trim(),
          koreografer: koreografer.trim(),
          asal: budayaDaerah.trim() || kotaProvinsi.trim(),
          jenis: jenisTari === 'Lain-lain' ? jenisTariOther.trim() || 'Lain-lain' : jenisTari,
          ...aiFields,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menyusun sinopsis AI.');
      }
      setAiPreview(data.synopsis);
      if (data.quota) setAiQuotaInfo(data.quota);
      showToast('Sinopsis AI Siap', 'Tinjau hasil sinopsis lalu klik Gunakan ke Kolom Sinopsis.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghasilkan sinopsis.';
      showToast('Gagal Generate AI', msg, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const buildOrderPayload = (): Record<string, unknown> | null => {
    if (!activeSvc || !activePkg) return null;

    if (!sanggar.trim()) {
      showToast(
        'Nama Pemesan Kosong',
        'Isi Nama Pemesan / Sanggar / Instansi pada Data Inti terlebih dahulu.',
        'error'
      );
      return null;
    }

    const waDigits = wa.replace(/\D/g, '');
    if (waDigits.length < 8) {
      showToast(
        'Nomor WhatsApp Tidak Valid',
        'Masukkan minimal 8 digit nomor WhatsApp aktif agar Admin dapat menghubungi Anda.',
        'error'
      );
      return null;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast(
        'Email Kontak Tidak Valid',
        'Masukkan alamat email aktif yang valid agar Admin dapat menghubungi Anda.',
        'error'
      );
      return null;
    }

    if (!judul.trim()) {
      showToast(
        'Judul Karya Kosong',
        'Isi Judul Karya / Proyek pada Data Inti terlebih dahulu.',
        'error'
      );
      return null;
    }

    if (durationSeconds === null || durationSeconds <= 0) {
      showToast(
        'Format Durasi Belum Sesuai',
        'Gunakan format MM:SS (contoh: 05:30) dengan detik antara 00 sampai 59.',
        'error'
      );
      return null;
    }

    if (durationOverLimit && activePkg.maxSeconds) {
      showToast(
        'Durasi Melebihi Batas Paket',
        `Batas maksimal paket ini adalah ${formatSecondsToMMSS(activePkg.maxSeconds)} menit. Ubah ke paket lebih tinggi atau Paket Custom.`,
        'error'
      );
      return null;
    }

    if (pricing.isCustomPkg && (!Number.isFinite(pricing.basePrice) || pricing.basePrice <= 0)) {
      showToast(
        'Harga Kesepakatan Kosong',
        'Untuk Paket Custom, wajib mengisi nominal Harga Kesepakatan (Rp) sesuai hasil diskusi.',
        'error'
      );
      return null;
    }

    if (!Number.isFinite(pricing.totalPrice) || pricing.totalPrice <= 0) {
      showToast(
        'Total Biaya Tidak Valid',
        'Pastikan nominal paket atau harga kesepakatan lebih dari Rp0 sebelum mengirim.',
        'error'
      );
      return null;
    }

    const requiresContract = serviceLine === 'tari' || serviceLine === 'digital';
    if (requiresContract && !contractAgreed) {
      showToast(
        'Persetujuan Diperlukan',
        'Harap centang persetujuan Perjanjian Produksi Musik PrangArt Lab.',
        'warning'
      );
      return null;
    }

    if (videoLink.trim() && !safeExternalUrl(videoLink.trim())) {
      showToast(
        'Tautan Tidak Valid',
        'Tautan referensi utama harus diawali https:// atau http://.',
        'error'
      );
      return null;
    }

    if (serviceLine === 'tari' && packageKey === 'standar') {
      const badSeg = standarSegments.find((s) => s.link.trim() && !safeExternalUrl(s.link.trim()));
      if (badSeg) {
        showToast(
          'Tautan Segmen Tidak Valid',
          'Pastikan link referensi pada rincian adegan diawali https:// atau http://.',
          'error'
        );
        return null;
      }
    }

    if (serviceLine === 'tari' && (packageKey === 'pro' || packageKey === 'custom')) {
      const badPro = proSegments.find((s) => s.link.trim() && !safeExternalUrl(s.link.trim()));
      if (badPro) {
        showToast(
          'Tautan Video Tidak Valid',
          'Pastikan tautan Google Drive per bagian diawali https:// atau http://.',
          'error'
        );
        return null;
      }
    }

    const specs: ProjectSpecItem[] = [];
    const pushSpec = (key: string, val?: string) => {
      if (val && val.trim()) specs.push({ key, val: val.trim() });
    };

    if (requiresContract) {
      specs.push({ key: 'Persetujuan Kontrak PrangArt Lab', val: 'Disetujui Klien' });
    }
    pushSpec('Pemesan / Sanggar / Instansi', sanggar);
    pushSpec('Kota, Provinsi', kotaProvinsi);
    pushSpec('Nomor WhatsApp Aktif', wa);
    pushSpec('Email', email);

    if (serviceLine === 'tari') {
      pushSpec('Nama Koreografer', koreografer);
      pushSpec('Jenis Tari', jenisTari === 'Lain-lain' ? jenisTariOther || 'Lain-lain' : jenisTari);
      pushSpec('Latar Belakang Budaya / Daerah', budayaDaerah);

      if (packageKey === 'dasar') {
        pushSpec('Nuansa Musik', nuansaDasar === 'Other' ? nuansaOther : nuansaDasar);
        pushSpec('Instrumen Dominan', instrumenTari);
      } else if (packageKey === 'standar') {
        if (selectedStruktur.length > 0) {
          pushSpec('Struktur Tari / Suasana', selectedStruktur.join(', '));
        }
        const filledSegments = standarSegments.filter(
          (s) => s.durasi.trim() || s.struktur.trim() || s.nuansa.trim() || s.link.trim()
        );
        if (filledSegments.length > 0) {
          const segText = filledSegments
            .map(
              (s, i) =>
                `Bagian ${i + 1} [${s.durasi || '-'}] ${s.struktur || '-'} → ${s.nuansa || '-'}${
                  s.link ? ` (Link: ${s.link})` : ''
                }`
            )
            .join(' | ');
          pushSpec('Urutan Nuansa & Durasi', segText);
        }
      } else if (packageKey === 'pro') {
        pushSpec('Awal Masuk Musik & Tari', proIntroMode);
        const filledPro = proSegments.filter(
          (s) => s.bpm.trim() || s.durasi.trim() || s.desc.trim() || s.link.trim()
        );
        if (filledPro.length > 0) {
          const proText = filledPro
            .map(
              (s) =>
                `${s.label || 'Bagian'} (${s.bpm || '-'}, ${s.durasi || '-'}): ${s.desc || '-'}${
                  s.link ? ` [GDrive: ${s.link}]` : ''
                }`
            )
            .join(' | ');
          pushSpec('Rincian Video, Tempo & Nuansa (Pro)', proText);
        }
      } else {
        pushSpec('Skala & Format Garapan', customScale);
        pushSpec('Kebutuhan Instrumen Khusus', customInstruments);
        pushSpec('Awal Masuk Musik & Tari', proIntroMode);
        const filledPro = proSegments.filter(
          (s) => s.bpm.trim() || s.durasi.trim() || s.desc.trim() || s.link.trim()
        );
        if (filledPro.length > 0) {
          const proText = filledPro
            .map(
              (s) =>
                `${s.label || 'Babak'} (${s.bpm || '-'}, ${s.durasi || '-'}): ${s.desc || '-'}${
                  s.link ? ` [GDrive: ${s.link}]` : ''
                }`
            )
            .join(' | ');
          pushSpec('Rincian Babak & Durasi (Custom)', proText);
        }
        pushSpec('Output File & Teknis Tambahan', customDeliverables);
      }

      if (sorakOption && sorakOption !== 'Tidak Perlu Sorak') {
        pushSpec('Tambahan Sorak', sorakOption);
      }
    } else if (serviceLine === 'digital') {
      pushSpec('Jenis Kebutuhan Produksi', nonTariJenis);
      pushSpec('Genre / Gaya Musik', nonTariGenre);
      pushSpec('Nuansa / Mood Utama', nonTariNuansa);
      pushSpec('Tempo (BPM) & Nada Dasar', nonTariTempoKey);
      pushSpec('Susunan Instrumen', nonTariInstrumen);
      pushSpec('Struktur Lagu / Alur Dinamika', nonTariStruktur);
      pushSpec('Lirik / Naskah Voice Over', nonTariLirik);
      pushSpec('Target Platform Rilis', nonTariPlatform);
      pushSpec('Format File Output', nonTariOutput);
      if (packageKey === 'custom') {
        pushSpec('Jumlah Trek / Lagu (Custom)', nonTariCustomCount);
        pushSpec('Lisensi / Hak Pakai (Custom)', nonTariCustomLicense);
        pushSpec('Detail Khusus Paket Custom', nonTariCustomDetail);
      }
    } else {
      pushSpec('Menit Terhitung (Min. 1 Menit)', `${billableMinutes} Menit`);
      if (packageKey !== 'komplet' && packageKey !== 'custom') {
        pushSpec('Jumlah Instrumen', `${transInstrumentCount} Instrumen`);
      }
      if (pricing.breakdownNote) {
        pushSpec('Rincian Kalkulasi Tarif', pricing.breakdownNote);
      }
      pushSpec('Jenis Transkripsi', transJenis);
      pushSpec('Format Notasi', transFormatNotasi);
      pushSpec('Daftar Instrumen', transInstrumen);
      pushSpec('Format File Hasil', transFileOutput);
      pushSpec('Bagian Audio Ditranskripsi', transBagianWaktu);
      pushSpec('Nada Dasar & Birama', transNadaBirama);
      pushSpec('Tujuan Penggunaan Partitur', transTujuan);
      pushSpec('Catatan Teknis Khusus', transCatatan);
      if (packageKey === 'custom') {
        pushSpec('Jumlah Repertoar (Custom)', transCustomCount);
        pushSpec('Standar Penulisan / Analisis', transCustomStandard);
        pushSpec('Detail Khusus Transkripsi', transCustomDetail);
      }
    }

    if (pricing.addonAmount > 0) {
      specs.push({
        key: 'Tambahan Vokal / Session Player',
        val: `+ ${formatRupiah(pricing.addonAmount)}`,
      });
    }

    const resolvedPackageName = pricing.breakdownNote
      ? `${activePkg.label} (${pricing.breakdownNote})`
      : pricing.isCustomPkg || Number(customPrice) > 0
      ? `${activePkg.label} (Kesepakatan)`
      : activePkg.label;

    return {
      serviceLine,
      packageKey,
      packageName: resolvedPackageName,
      clientName: sanggar.trim(),
      contactEmail: cleanEmail,
      clientWa: wa.trim(),
      judul: judul.trim(),
      durasi: durasi.trim(),
      contractAgreed: requiresContract ? contractAgreed : true,
      hasVocalAddon: pricing.addonAmount > 0,
      addonAmount: pricing.addonAmount,
      sorakOption: serviceLine === 'tari' ? sorakOption : null,
      totalPrice: pricing.totalPrice,
      specs,
      videoLink: videoLink.trim(),
      sinopsis: serviceLine === 'tari' ? sinopsis.trim() : '',
    };
  };

  const executeOrderSubmit = async (payload: Record<string, unknown>) => {
    setSubmitting(true);
    try {
      const created = await submitOrder(payload);
      try {
        localStorage.removeItem(ORDER_DRAFT_KEY);
      } catch {
        // ignore
      }
      setStep(1);
      setShowOptionalSpecs(false);
      setJudul('');
      setDurasi('');
      setVideoLink('');
      setSinopsis('');
      setCustomPrice('');
      setContractAgreed(false);
      setSubmittedProject(created);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim pengajuan.';
      showToast('Gagal Mengirim', msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const payload = buildOrderPayload();
    if (!payload) return;

    if (!clientToken) {
      setAuthPurpose('submit');
      setAuthModalOpen(true);
      showToast(
        'Masuk untuk Melanjutkan',
        'Masuk dengan email Google Anda agar pengajuan langsung terhubung dengan Admin.',
        'info'
      );
      return;
    }

    await executeOrderSubmit(payload);
  };

  if (submittedProject) {
    const studioWa = normalizeWhatsAppNumber(siteContent?.settings?.studioWhatsApp);
    const studioBank = siteContent?.settings?.studioBankAccount
      ? `${siteContent.settings.studioBankName} ${siteContent.settings.studioBankAccount} a.n. ${siteContent.settings.studioBankHolder || 'PrangArt Lab Studio'}`
      : 'Konfirmasi melalui Admin PrangArt Lab';
    const orderWaMessage = [
      `Halo PrangArt Lab Studio, saya baru saja mengirim pesanan produksi musik:`,
      `• ID Pesanan: ${submittedProject.id}`,
      `• Klien / Sanggar: ${submittedProject.clientName}`,
      `• Judul Karya: *${submittedProject.judul}*`,
      `• Layanan: ${submittedProject.serviceLineLabel} · ${submittedProject.packageName}`,
      `• Durasi: ${submittedProject.durasi}`,
      `• Total Kontrak: ${formatRupiah(submittedProject.totalPrice)}`,
      `• DP 50% (Tahap I): *${formatRupiah(submittedProject.dpAmount)}*`,
      `• WhatsApp Pemesan: ${submittedProject.clientWa}`,
      '',
      'Mohon informasi verifikasi & arahan langkah selanjutnya. Terima kasih!',
    ].join('\n');
    const waOrderUrl = studioWa
      ? `https://wa.me/${studioWa}?text=${encodeURIComponent(orderWaMessage)}`
      : null;

    return (
      <div
        className={
          embedded
            ? 'space-y-6'
            : 'max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 pb-24 space-y-6'
        }
      >
        <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-14px_rgba(15,23,42,0.09)] dark:shadow-none p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Pesanan Tersimpan · ID {submittedProject.id}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-950 dark:text-slate-100">
                Pengajuan &ldquo;{submittedProject.judul}&rdquo; Berhasil Dikirim
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Pesanan Anda telah tercatat di sistem PrangArt Lab dan masuk antrean laporan ringkas email (Gmail) serta arsip Google Workspace studio. Segera kirim konfirmasi lewat WhatsApp gratis di bawah ini atau pantau di Ruang Klien.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-1">
              <span className="text-slate-500 block">Layanan &amp; Paket</span>
              <strong className="text-slate-950 dark:text-slate-100 block">
                {submittedProject.serviceLineLabel}
              </strong>
              <span className="text-slate-600 dark:text-slate-400 block">
                {submittedProject.packageName} · {submittedProject.durasi}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-1">
              <span className="text-slate-500 block">Total Nilai Produksi</span>
              <strong className="font-mono text-base text-slate-950 dark:text-slate-100 tabular-nums block">
                {formatRupiah(submittedProject.totalPrice)}
              </strong>
              <span className="text-slate-600 dark:text-slate-400 block">Pelunasan 50% saat karya siap</span>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-1">
              <span className="text-slate-500 block">DP 50% (Tahap I)</span>
              <strong className="font-mono text-base text-indigo-700 dark:text-indigo-400 tabular-nums block">
                {formatRupiah(submittedProject.dpAmount)}
              </strong>
              <span className="text-slate-600 dark:text-slate-400 block">{submittedProject.dpStatus}</span>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-1">
              <span className="text-slate-500 block">Rekening Resmi Studio</span>
              <strong className="text-slate-950 dark:text-slate-100 block leading-snug">{studioBank}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Konfirmasi Cepat via WhatsApp Gratis (Click-to-Chat)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {waOrderUrl
                    ? `Pesan ringkas berisi ID ${submittedProject.id}, paket, dan nominal DP sudah terisi otomatis — tanpa biaya tambahan.`
                    : 'Nomor WhatsApp resmi studio belum diisi oleh Admin. Salin rincian pesan di bawah atau langsung lanjutkan ke Ruang Klien.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {waOrderUrl && (
                <a
                  href={waOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Kirim Konfirmasi Pesanan ke WhatsApp Studio</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(orderWaMessage).catch(() => {});
                  showToast('Teks Pesanan Disalin', 'Ringkasan pesanan siap ditempel di WhatsApp.', 'success');
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>Salin Ringkasan Pesanan</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void downloadOrderDataPdf(submittedProject, siteContent?.settings)
                    .then(() => {
                      showToast('PDF Diunduh', `Data pemesanan ${submittedProject.id} berhasil diunduh.`, 'success');
                    })
                    .catch((err: unknown) => {
                      showToast(
                        'Gagal Mengunduh PDF',
                        err instanceof Error ? err.message : 'Terjadi kendala saat membuat PDF.',
                        'error'
                      );
                    });
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Unduh Data Pesanan (.pdf)</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSubmittedProject(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
            >
              Ajukan Pesanan Lain
            </button>

            <button
              type="button"
              onClick={() => {
                setSubmittedProject(null);
                onSubmitted?.();
              }}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Masuk ke Ruang Klien</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!catalog || !activeSvc || !activePkg) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat katalog layanan studio...
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:hover:border-slate-700 dark:focus:border-indigo-500 transition-colors';

  return (
    <div
      className={
        embedded
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 pb-24 space-y-8'
      }
    >
      {/* Header & Compact Two-Step Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
            Pemesanan Produksi &amp; Kalkulator Estimasi
          </p>
          <h1
            className={`${
              embedded ? 'text-2xl' : 'text-3xl'
            } font-display font-bold text-slate-950 dark:text-slate-100 text-balance`}
          >
            {step === 1
              ? '01. Pilih Layanan & Cek Estimasi'
              : isClientAuthenticated
              ? '02. Isi Data Utama Pesanan'
              : '02. Masuk Akun Klien Terlebih Dahulu'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {step === 1
              ? 'Tentukan jenis layanan, paket, serta estimasi biaya terlebih dahulu. Untuk mengisi formulir pesanan, klien wajib masuk akun terlebih dahulu.'
              : isClientAuthenticated
              ? 'Lengkapi data inti yang wajib diisi. Rincian teknis & sinopsis bersifat opsional dan dapat menyusul di Ruang Klien.'
              : 'Pengisian formulir data pesanan dan persetujuan kontrak produksi hanya tersedia setelah Anda masuk sebagai klien terdaftar.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDraft}
          className="h-9 px-3.5 rounded-lg border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Kosongkan Draf</span>
        </button>
      </div>

      {/* Clean Segmented Two-Step Progress Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 max-w-xl">
        <button
          type="button"
          onClick={handleBackToStep1}
          className={`px-4 py-2.5 rounded-lg text-xs font-semibold text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
            step === 1
              ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
          }`}
        >
          <span className="truncate">01. Layanan &amp; Estimasi</span>
          {step === 2 && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
        </button>

        <button
          type="button"
          onClick={handleGoToStep2}
          className={`px-4 py-2.5 rounded-lg text-xs font-semibold text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
            step === 2
              ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
          }`}
        >
          <span className="truncate inline-flex items-center gap-1.5">
            {!isClientAuthenticated && <Lock className="w-3 h-3 shrink-0 opacity-75" />}
            <span>02. Formulir Data Pesanan</span>
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* MAIN LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-6">
          {step === 1 ? (
            /* ================= STAGE 1: SERVICE, PACKAGE & CALCULATOR ================= */
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-14px_rgba(15,23,42,0.09)] dark:shadow-none p-6 sm:p-8 space-y-6">
                <div className="space-y-1">
                  <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                    Langkah 01 · Pilih Layanan
                  </span>
                  <h2 className="text-lg font-display font-bold text-slate-950 dark:text-slate-100">
                    Apa jenis produksi musik yang Anda butuhkan?
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['tari', 'digital', 'transkripsi'] as ServiceLineKey[]).map((key) => {
                    const svc = catalog[key];
                    const active = serviceLine === key;
                    const subMap: Record<ServiceLineKey, string> = {
                      tari: 'Komposisi & aransemen iringan pertunjukan tari',
                      digital: 'Produksi lagu, jingle, mars & scoring video',
                      transkripsi: 'Penulisan ulang audio menjadi not balok & angka',
                    };
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelectServiceLine(key)}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 ring-1 ring-indigo-600/20 dark:ring-0 shadow-[0_6px_16px_-10px_rgba(79,70,229,0.35)] dark:shadow-none'
                            : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:bg-white dark:hover:bg-slate-950'
                        }`}
                      >
                        <span className="text-sm font-bold block">{svc.label}</span>
                        <span className="text-xs opacity-85 block mt-1 leading-snug">{subMap[key]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
                  <div className="space-y-1">
                    <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                      Pilih Paket {activeSvc.label}
                    </span>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {activeSvc.overview}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {Object.entries(activeSvc.packages).map(([k, pkg]) => {
                      const selected = packageKey === k;
                      const isCustom = k === 'custom' || Boolean(pkg.isCustom);
                      let priceText = formatRupiah(pkg.price);
                      if (isCustom) {
                        priceText =
                          selected && Number(customPrice) > 0
                            ? formatRupiah(customPrice)
                            : 'Sesuai Kesepakatan';
                      } else if (serviceLine === 'transkripsi') {
                        priceText =
                          k === 'komplet' || pkg.billingUnit === 'per_min_complete'
                            ? `${formatRupiah(pkg.price)} / mnt`
                            : `${formatRupiah(pkg.price)} / mnt / instrumen`;
                      }

                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSelectPackage(k)}
                          className={`p-5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/75 dark:bg-indigo-950/40 ring-1 ring-indigo-600/20 dark:ring-0 shadow-[0_8px_20px_-12px_rgba(79,70,229,0.35)] dark:shadow-none'
                              : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-indigo-400 hover:shadow-[0_6px_16px_-10px_rgba(15,23,42,0.12)] dark:hover:shadow-none'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-950 dark:text-slate-100">
                                {pkg.label}
                              </span>
                              {pkg.badge && (
                                <span className="text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                                  {pkg.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-lg font-mono font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                              {priceText}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {pkg.summary}
                            </p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                            {selected ? 'Terpilih' : 'Klik untuk memilih'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Package Feature Details */}
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-950 dark:text-slate-100">
                      Fasilitas {activePkg.label}
                    </h3>
                    {activePkg.badge && (
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                        {activePkg.badge}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1.5">
                    {activePkg.features.map((feat, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-slate-100">Alur: </strong>
                    {activePkg.workflow}
                  </div>
                </div>

                {/* Cost Calculator Controls */}
                <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
                  <h3 className="text-sm font-bold text-slate-950 dark:text-slate-100">
                    Kalkulator &amp; Tambahan Layanan
                  </h3>

                  {serviceLine === 'transkripsi' && packageKey !== 'custom' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="calc-durasi"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                          Perkiraan Durasi Audio (MM:SS)
                        </label>
                        <input
                          id="calc-durasi"
                          value={durasi}
                          onChange={(e) => setDurasi(e.target.value)}
                          placeholder="Contoh: 03:45 (min. 1 menit)"
                          className={`${inputCls} font-mono`}
                        />
                        {durationFormatInvalid && (
                          <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                            Format MM:SS (contoh: 03:45). Detik antara 00–59.
                          </p>
                        )}
                      </div>

                      {packageKey !== 'komplet' && (
                        <div>
                          <label
                            htmlFor="calc-instruments"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                          >
                            Jumlah Instrumen / Jalur Suara
                          </label>
                          <input
                            id="calc-instruments"
                            type="number"
                            min={1}
                            max={30}
                            value={transInstrumentCount}
                            onChange={(e) =>
                              setTransInstrumentCount(Math.max(1, Number(e.target.value || 1)))
                            }
                            className={`${inputCls} font-mono font-bold`}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {serviceLine !== 'transkripsi' && (
                    <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
                      <div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block">
                          Tambahan Vokal / Session Player (Opsional)
                        </span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          + {formatRupiah(activeSvc.addonPrice)}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={hasVocalAddon}
                        onChange={(e) => setHasVocalAddon(e.target.checked)}
                        className="w-5 h-5 accent-indigo-600"
                      />
                    </label>
                  )}

                  <div>
                    <label
                      htmlFor="custom-price"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      {pricing.isCustomPkg
                        ? 'Nominal Harga Kesepakatan Paket Custom (Rp) *'
                        : 'Harga Kesepakatan Khusus (Rp) — Opsional jika ada penyesuaian hasil diskusi'}
                    </label>
                    <input
                      id="custom-price"
                      type="number"
                      min={0}
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder={
                        pricing.isCustomPkg
                          ? 'Isi nominal kesepakatan (contoh: 2500000)'
                          : 'Kosongkan jika mengikuti tarif standar paket'
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              </section>

              <button
                type="button"
                onClick={handleGoToStep2}
                className="w-full py-4 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-[0_10px_24px_-8px_rgba(79,70,229,0.5)] dark:shadow-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-all"
              >
                {!isClientAuthenticated && <Lock className="w-4 h-4 shrink-0" />}
                <span>
                  {isClientAuthenticated
                    ? 'Lanjutkan ke Pengisian Data Pesanan'
                    : 'Login Akun Klien untuk Isi Formulir Pesanan'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          ) : !isClientAuthenticated ? (
            /* ================= MANDATORY LOGIN GATE BEFORE STEP 2 ================= */
            <div className="space-y-6">
              <div className="rounded-2xl border border-amber-200/90 dark:border-amber-900/70 bg-amber-50/75 dark:bg-amber-950/30 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 max-w-xl">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300">
                      Perintah Masuk Diperlukan
                    </p>
                    <h2 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                      Silakan Login Akun Klien Terlebih Dahulu
                    </h2>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      Pilihan paket dan estimasi biaya pada kalkulator sudah tersimpan. Masuk atau buat akun klien di bawah ini untuk membuka formulir pengisian pesanan, kontrak produksi, dan pemantauan Ruang Klien.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleBackToStep1}
                  className="px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Kembali ke Kalkulator</span>
                </button>
              </div>

              <ClientAuthCard
                initialRole="client"
                compactTitle="Masuk / Daftar Akun Klien"
                onSuccess={(resolvedRole) => {
                  if (resolvedRole === 'admin') {
                    showToast(
                      'Sesi Pengelola Aktif',
                      'Akun Admin diarahkan ke Workspace Editor Spesifikasi.',
                      'info'
                    );
                    return;
                  }
                  showToast(
                    'Formulir Pesanan Terbuka',
                    'Anda berhasil masuk. Silakan lengkapi data pesanan Anda.',
                    'success'
                  );
                }}
              />
            </div>
          ) : (
            /* ================= STAGE 2: FOCUSED ORDER FORM ================= */
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Selected Service Banner with Back Button */}
              <div className="rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/30 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                    Pilihan Layanan Aktif
                  </span>
                  <div className="text-sm font-bold text-slate-950 dark:text-slate-100">
                    {activeSvc.label} · {activePkg.label}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleBackToStep1}
                  className="px-3.5 py-2 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Ubah Layanan / Paket</span>
                </button>
              </div>

              {/* CORE REQUIRED DATA SECTION */}
              <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-14px_rgba(15,23,42,0.09)] dark:shadow-none p-6 sm:p-8 space-y-6">
                <div className="space-y-1">
                  <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                    Data Inti (Wajib Diisi)
                  </span>
                  <h2 className="text-lg font-display font-bold text-slate-950 dark:text-slate-100">
                    Identitas Kontak &amp; Informasi Dasar Karya
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {serviceLine === 'tari'
                        ? 'Nama Sanggar / Instansi / Individu *'
                        : serviceLine === 'digital'
                        ? 'Nama Pemesan / Brand / Instansi *'
                        : 'Nama Pemesan / Institusi *'}
                    </label>
                    <input
                      required
                      value={sanggar}
                      onChange={(e) => setSanggar(e.target.value)}
                      placeholder="Contoh: Sanggar Seni Mahakam"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Nomor WhatsApp Aktif *
                    </label>
                    <input
                      type="tel"
                      required
                      value={wa}
                      onChange={(e) => setWa(e.target.value)}
                      placeholder="081234567890"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Aktif *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@contoh.com"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Judul Karya / Proyek *
                    </label>
                    <input
                      required
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      placeholder="Judul karya atau repertoar"
                      className={inputCls}
                    />
                  </div>

                  <div className={pricing.isCustomPkg ? '' : 'sm:col-span-2'}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Estimasi Durasi (MM:SS) *
                    </label>
                    <input
                      required
                      value={durasi}
                      onChange={(e) => setDurasi(e.target.value)}
                      placeholder="Contoh: 05:30"
                      className={`${inputCls} font-mono`}
                    />
                    {durationFormatInvalid ? (
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1.5">
                        Gunakan format MM:SS (contoh: 05:30 atau 00:45). Detik harus antara 00–59.
                      </p>
                    ) : serviceLine === 'transkripsi' ? (
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        Durasi di bawah 01:00 tetap dihitung minimal 1 menit penuh.
                      </p>
                    ) : null}
                    {durationOverLimit && activePkg.maxSeconds && (
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1.5">
                        Batas maksimal {activePkg.label} adalah {formatSecondsToMMSS(activePkg.maxSeconds)} menit. Ubah paket pada Tahap 01 atau pilih Paket Custom.
                      </p>
                    )}
                  </div>

                  {pricing.isCustomPkg && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Nominal Harga Kesepakatan (Rp) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                        placeholder="Contoh: 2500000"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  )}
                </div>

                {(serviceLine === 'tari' || serviceLine === 'digital') && (
                  <div className="rounded-xl border border-indigo-200/90 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        Tinjau ketentuan resmi <strong>Perjanjian Produksi Musik PrangArt Lab</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setContractModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>Baca Perjanjian Produksi</span>
                      </button>
                    </div>

                    <label className="flex items-start gap-3 pt-2 border-t border-indigo-200/70 dark:border-indigo-900 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={contractAgreed}
                        onChange={(e) => setContractAgreed(e.target.checked)}
                        className="w-4 h-4 mt-0.5 accent-indigo-600"
                      />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Saya menyetujui bahwa proses produksi musik mengikuti kontrak kerja sama resmi PrangArt Lab. *
                      </span>
                    </label>
                  </div>
                )}
              </section>

              {/* COLLAPSIBLE OPTIONAL TECHNICAL DETAILS */}
              <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_28px_-14px_rgba(15,23,42,0.09)] dark:shadow-none p-6 sm:p-8 space-y-4">
                <button
                  type="button"
                  onClick={() => setShowOptionalSpecs((prev) => !prev)}
                  aria-expanded={showOptionalSpecs}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                        Detail Teknis &amp; Kreatif (Opsional)
                      </span>
                      {optionalFilledCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                            {optionalFilledCount} isian terisi
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base font-display font-bold text-slate-950 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors">
                      {showOptionalSpecs
                        ? 'Sembunyikan Rincian Teknis Opsional'
                        : 'Tambahkan Catatan Musik, Tautan Referensi atau Sinopsis'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Opsional — isi sekarang jika sudah siap, atau lengkapi nanti bersama Admin di Ruang Klien.
                    </p>
                  </div>

                  <span className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <span>{showOptionalSpecs ? 'Tutup' : 'Isi Rincian'}</span>
                    {showOptionalSpecs ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                  </span>
                </button>

                {showOptionalSpecs && (
                  <OrderOptionalSpecs
                    serviceLine={serviceLine}
                    packageKey={packageKey}
                    inputCls={inputCls}
                    kotaProvinsi={kotaProvinsi}
                    setKotaProvinsi={setKotaProvinsi}
                    videoLink={videoLink}
                    setVideoLink={setVideoLink}
                    koreografer={koreografer}
                    setKoreografer={setKoreografer}
                    jenisTari={jenisTari}
                    setJenisTari={setJenisTari}
                    jenisTariOther={jenisTariOther}
                    setJenisTariOther={setJenisTariOther}
                    budayaDaerah={budayaDaerah}
                    setBudayaDaerah={setBudayaDaerah}
                    nuansaDasar={nuansaDasar}
                    setNuansaDasar={setNuansaDasar}
                    nuansaOther={nuansaOther}
                    setNuansaOther={setNuansaOther}
                    instrumenTari={instrumenTari}
                    setInstrumenTari={setInstrumenTari}
                    sorakOption={sorakOption}
                    setSorakOption={setSorakOption}
                    strukturOptions={strukturOptions}
                    selectedStruktur={selectedStruktur}
                    setSelectedStruktur={setSelectedStruktur}
                    newStrukturInput={newStrukturInput}
                    setNewStrukturInput={setNewStrukturInput}
                    onAddCustomStruktur={handleAddCustomStruktur}
                    standarSegments={standarSegments}
                    setStandarSegments={setStandarSegments}
                    proIntroMode={proIntroMode}
                    setProIntroMode={setProIntroMode}
                    proSegments={proSegments}
                    setProSegments={setProSegments}
                    customScale={customScale}
                    setCustomScale={setCustomScale}
                    customInstruments={customInstruments}
                    setCustomInstruments={setCustomInstruments}
                    customDeliverables={customDeliverables}
                    setCustomDeliverables={setCustomDeliverables}
                    sinopsis={sinopsis}
                    setSinopsis={setSinopsis}
                    onOpenAiModal={() => setAiModalOpen(true)}
                    nonTariJenis={nonTariJenis}
                    setNonTariJenis={setNonTariJenis}
                    nonTariGenre={nonTariGenre}
                    setNonTariGenre={setNonTariGenre}
                    nonTariNuansa={nonTariNuansa}
                    setNonTariNuansa={setNonTariNuansa}
                    nonTariTempoKey={nonTariTempoKey}
                    setNonTariTempoKey={setNonTariTempoKey}
                    nonTariInstrumen={nonTariInstrumen}
                    setNonTariInstrumen={setNonTariInstrumen}
                    nonTariStruktur={nonTariStruktur}
                    setNonTariStruktur={setNonTariStruktur}
                    nonTariLirik={nonTariLirik}
                    setNonTariLirik={setNonTariLirik}
                    nonTariPlatform={nonTariPlatform}
                    setNonTariPlatform={setNonTariPlatform}
                    nonTariOutput={nonTariOutput}
                    setNonTariOutput={setNonTariOutput}
                    nonTariCustomCount={nonTariCustomCount}
                    setNonTariCustomCount={setNonTariCustomCount}
                    nonTariCustomLicense={nonTariCustomLicense}
                    setNonTariCustomLicense={setNonTariCustomLicense}
                    nonTariCustomDetail={nonTariCustomDetail}
                    setNonTariCustomDetail={setNonTariCustomDetail}
                    transJenis={transJenis}
                    setTransJenis={setTransJenis}
                    transFormatNotasi={transFormatNotasi}
                    setTransFormatNotasi={setTransFormatNotasi}
                    transInstrumen={transInstrumen}
                    setTransInstrumen={setTransInstrumen}
                    transFileOutput={transFileOutput}
                    setTransFileOutput={setTransFileOutput}
                    transBagianWaktu={transBagianWaktu}
                    setTransBagianWaktu={setTransBagianWaktu}
                    transNadaBirama={transNadaBirama}
                    setTransNadaBirama={setTransNadaBirama}
                    transTujuan={transTujuan}
                    setTransTujuan={setTransTujuan}
                    transCatatan={transCatatan}
                    setTransCatatan={setTransCatatan}
                    transCustomCount={transCustomCount}
                    setTransCustomCount={setTransCustomCount}
                    transCustomStandard={transCustomStandard}
                    setTransCustomStandard={setTransCustomStandard}
                    transCustomDetail={transCustomDetail}
                    setTransCustomDetail={setTransCustomDetail}
                  />
                )}
              </section>

              {/* STUDIO RULES SUMMARY & FINAL SUBMIT */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 p-5 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
                <strong className="block text-slate-900 dark:text-slate-100">
                  Ketentuan Singkat Produksi
                </strong>
                <p>1. Pengerjaan dimulai setelah DP 50% dikonfirmasi klien dan diverifikasi Admin.</p>
                <p>2. Revisi mengikuti kualifikasi paket; Master File &amp; Kuitansi Lunas terbuka setelah pelunasan 100%.</p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-[0_10px_24px_-8px_rgba(79,70,229,0.5)] dark:shadow-none disabled:opacity-60 text-white text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
              >
                {submitting ? 'Mengirim Pengajuan ke Studio...' : 'Kirim Pengajuan Pesanan'}
              </button>
            </form>
          )}
        </div>

        {/* RIGHT STICKY COST SUMMARY */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_18px_36px_-18px_rgba(15,23,42,0.12)] dark:shadow-none p-6 space-y-5">
            <div className="border-b border-slate-200/80 dark:border-slate-800 pb-3 flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                Ringkasan Estimasi Biaya
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                Tahap 0{step}/02
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-400">Layanan</span>
                <span className="font-semibold text-right text-slate-950 dark:text-slate-100">
                  {activeSvc.label}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-400">{activePkg.label}</span>
                <span className="font-mono font-semibold text-slate-950 dark:text-slate-100 tabular-nums">
                  {pricing.isCustomPkg && pricing.basePrice === 0
                    ? 'Isi nominal'
                    : formatRupiah(pricing.basePrice)}
                </span>
              </div>
              {pricing.breakdownNote && (
                <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                  {pricing.breakdownNote}
                </div>
              )}
              {pricing.addonAmount > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-600 dark:text-slate-400">Tambahan Vokal / Player</span>
                  <span className="font-mono font-semibold text-slate-950 dark:text-slate-100 tabular-nums">
                    + {formatRupiah(pricing.addonAmount)}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/75 dark:bg-indigo-950/30 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Total Estimasi
                </span>
                <span className="text-2xl font-mono font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                  {pricing.isCustomPkg && pricing.totalPrice === 0
                    ? 'Menunggu'
                    : formatRupiah(pricing.totalPrice)}
                </span>
              </div>
              {pricing.totalPrice > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-indigo-200/70 dark:border-indigo-900/50">
                  <span>DP Awal 50%</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                    {formatRupiah(Math.round(pricing.totalPrice / 2))}
                  </span>
                </div>
              )}
            </div>

            {step === 1 ? (
              <button
                type="button"
                onClick={handleGoToStep2}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                {!isClientAuthenticated && <Lock className="w-3.5 h-3.5 shrink-0" />}
                <span>{isClientAuthenticated ? 'Lanjut ke Data Pesanan' : 'Masuk & Isi Formulir'}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBackToStep1}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Kembali Pilih Layanan</span>
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* ON-DEMAND AI SYNOPSIS MODAL POPUP */}
      <AiSynopsisModal
        open={aiModalOpen}
        judul={judul}
        aiFields={aiFields}
        onChangeField={(key, value) => setAiFields((prev) => ({ ...prev, [key]: value }))}
        aiQuotaInfo={aiQuotaInfo}
        aiLoading={aiLoading}
        aiPreview={aiPreview}
        onGenerate={() => void handleGenerateAISynopsis()}
        onUsePreview={(text) => {
          setSinopsis(text);
          setAiModalOpen(false);
          showToast('Sinopsis Ditempel', 'Hasil AI dimasukkan ke kolom Sinopsis Karya.');
        }}
        onClose={() => setAiModalOpen(false)}
      />

      {/* CONTRACT READER MODAL */}
      {contractModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_24px_48px_-16px_rgba(15,23,42,0.24)] dark:shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                Perjanjian Kerja Sama Produksi Musik
              </h3>
              <button
                type="button"
                onClick={() => setContractModalOpen(false)}
                aria-label="Tutup perjanjian"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <p>
                Tanggal berlaku: <strong>{formatDateLongID()}</strong> — antara{' '}
                <strong>PrangArt Lab</strong> (Pihak Pertama) dan{' '}
                <strong>{sanggar || '[Nama Pemesan]'}</strong> (Pihak Kedua).
              </p>
              <p>
                <strong>Pasal 1 (Objek):</strong> Produksi {activeSvc.label} ({activePkg.label}) untuk karya berjudul{' '}
                <strong>{judul || '[Judul Karya]'}</strong> dengan durasi{' '}
                <strong>{durasi || '[Durasi]'}</strong>.
              </p>
              <p>
                <strong>Pasal 2 (Biaya &amp; Tahap Bayar):</strong> Total nilai produksi sebesar{' '}
                <strong>{formatRupiah(pricing.totalPrice)}</strong>. Pembayaran DP 50% (
                <strong>{formatRupiah(Math.round(pricing.totalPrice / 2))}</strong>) wajib dikonfirmasi melalui Ruang Klien sebelum pengerjaan dimulai, dan pelunasan 50% sebelum penyerahan Master File &amp; Bukti Lunas.
              </p>
              <p>
                <strong>Pasal 3 (Revisi &amp; Hak Karya):</strong> Hak revisi sesuai batas paket pada konsep awal. Pencantuman kredit produksi: &ldquo;Music by PrangArt Lab&rdquo;.
              </p>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setContractAgreed(true);
                  setContractModalOpen(false);
                  showToast('Disetujui', 'Persetujuan Perjanjian Produksi telah dicentang.');
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Saya Setuju &amp; Tutup</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INLINE AUTH MODAL WHEN GUEST SUBMITS ORDER OR USES AI */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Tutup dialog masuk"
              className="absolute top-4 right-4 z-10 p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <ClientAuthCard
              initialRole="client"
              compactTitle={
                authPurpose === 'ai'
                  ? 'Masuk untuk Asisten Sinopsis AI'
                  : 'Masuk untuk Mengirim Pesanan'
              }
              onSuccess={(resolvedRole) => {
                setAuthModalOpen(false);
                if (resolvedRole === 'admin') {
                  showToast('Akun Pengelola Terdeteksi', 'Gunakan akun klien untuk mengirim pesanan pribadi atau kelola dari Panel Admin.', 'info');
                  return;
                }
                if (authPurpose === 'submit') {
                  const payload = buildOrderPayload();
                  if (payload) {
                    void executeOrderSubmit(payload);
                  }
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
