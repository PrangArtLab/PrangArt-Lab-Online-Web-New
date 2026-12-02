import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDriveUpload,
  Inbox,
  Layers,
  Mail,
  MessageCircle,
  Presentation,
  RefreshCw,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import {
  connectWorkspaceGoogle,
  disconnectWorkspaceGoogle,
  getWorkspaceAccessToken,
  getWorkspaceAccountEmail,
  initWorkspaceAuth,
  invalidateWorkspaceAccessToken,
} from '../firebase';
import {
  formatDateShortID,
  formatDateTimeID,
  formatRupiah,
  normalizeWhatsAppNumber,
  safeExternalUrl,
} from '../lib/format';
import {
  buildMasterRecapPdfBlob,
  buildOrderDataPdfBlob,
  buildStudioDocPdfBlob,
  type StudioPdfDocKind,
} from '../lib/pdfExport';
import {
  WorkspaceUnauthorizedError,
  appendToGoogleDoc,
  batchSyncAllDeadlinesToCalendar,
  buildConsumerOrderReportEmail,
  createConsultationCalendarEvent,
  createProjectConceptSlides,
  createProjectGoogleDoc,
  createStudioPortfolioSlides,
  deleteCalendarEvent,
  ensureProjectDriveSubfolder,
  ensureStudioDriveAndSheet,
  getGmailMessageDetail,
  getGoogleDocPreview,
  getGoogleSlidesPreview,
  listCalendarEvents,
  listGmailMessages,
  listStudioDriveFiles,
  resolveProjectDocs,
  runFullWorkspaceBatchSync,
  sendConsumerOrderReportGmail,
  sendGmailMessage,
  syncStudioDataToSheets,
  uploadPdfToDrive,
  upsertProjectDeadlineEvent,
} from '../lib/workspaceApi';
import type {
  CalendarEventItem,
  DriveFileItem,
  GmailDispatchLog,
  GmailMessageDetail,
  GmailMessageSummary,
  GoogleDocPreview,
  GoogleSlidesPreview,
  Project,
  WhatsAppDispatchLog,
} from '../types';

export type WorkspaceSubSection = 'sheets_drive' | 'docs_slides' | 'calendar' | 'gmail' | 'whatsapp';

type WaTemplateKey = 'dp' | 'pelunasan' | 'progress' | 'share_links' | 'konsultasi' | 'followup';

interface AdminWorkspacePanelProps {
  initialSection?: WorkspaceSubSection;
  preselectedProjectId?: string | null;
}

interface PendingConfirmation {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  isDanger?: boolean;
  onConfirm: () => Promise<void>;
}

const inputCls =
  'w-full rounded-xl border border-slate-300/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 focus:outline-none dark:focus:border-indigo-500';

export function AdminWorkspacePanel({
  initialSection = 'sheets_drive',
  preselectedProjectId = null,
}: AdminWorkspacePanelProps) {
  const {
    catalog,
    adminProjects,
    registeredClients,
    siteContent,
    workspaceConfig,
    saveWorkspaceConfig,
    showToast,
  } = useStudio();

  const [section, setSection] = useState<WorkspaceSubSection>(initialSection);
  const [token, setToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [accountEmail, setAccountEmail] = useState<string | null>(() => getWorkspaceAccountEmail());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getWorkspaceAccessToken());
  const [isConnecting, setIsConnecting] = useState(false);

  // Loading & busy states
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [confirmRunning, setConfirmRunning] = useState(false);

  // Drive & Sheets State
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [selectedArchiveProjectId, setSelectedArchiveProjectId] = useState<string>('');
  const [selectedArchiveDocKind, setSelectedArchiveDocKind] = useState<'order_data' | StudioPdfDocKind>('order_data');

  // Docs & Slides State
  const [docProjectId, setDocProjectId] = useState<string>('');
  const [appendTargetKind, setAppendTargetKind] = useState<'brief' | 'contract'>('brief');
  const [appendHeading, setAppendHeading] = useState('Catatan Progres & Revisi Studio');
  const [appendBody, setAppendBody] = useState('');
  const [docPreview, setDocPreview] = useState<GoogleDocPreview | null>(null);
  const [slidesPreview, setSlidesPreview] = useState<GoogleSlidesPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Calendar State
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [consultProjectId, setConsultProjectId] = useState<string>('');
  const [consultTitle, setConsultTitle] = useState('Konsultasi Aransemen & Konsep Musik');
  const [consultClientName, setConsultClientName] = useState('');
  const [consultClientEmail, setConsultClientEmail] = useState('');
  const [consultClientWa, setConsultClientWa] = useState('');
  const [consultDate, setConsultDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [consultTime, setConsultTime] = useState('14:00');
  const [consultDuration, setConsultDuration] = useState(45);
  const [consultNotes, setConsultNotes] = useState('');
  const [consultInviteClient, setConsultInviteClient] = useState(true);
  const [consultIncludeMeet, setConsultIncludeMeet] = useState(true);

  // Gmail State
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingGmail, setLoadingGmail] = useState(false);
  const [gmailSearch, setGmailSearch] = useState('');
  const [selectedEmailDetail, setSelectedEmailDetail] = useState<GmailMessageDetail | null>(null);
  const [loadingEmailDetail, setLoadingEmailDetail] = useState(false);

  const [emailProjectId, setEmailProjectId] = useState<string>('');
  const [emailTemplate, setEmailTemplate] = useState<'invoice' | 'progress' | 'lunas' | 'konsultasi'>('invoice');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // WhatsApp Studio State
  const [waProjectId, setWaProjectId] = useState<string>('');
  const [waClientKey, setWaClientKey] = useState<string>('');
  const [waTemplate, setWaTemplate] = useState<WaTemplateKey>('progress');
  const [waRecipientName, setWaRecipientName] = useState('');
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [waMessage, setWaMessage] = useState('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, accessToken) => {
        setToken(accessToken);
        setAccountEmail(user.email ? user.email.toLowerCase() : null);
        setNeedsAuth(false);
      },
      () => {
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  const applyProjectToEmail = useCallback(
    (proj: Project, tpl: 'invoice' | 'progress' | 'lunas' | 'konsultasi') => {
      setEmailTo(proj.contactEmail || proj.clientEmail || '');
      if (tpl === 'invoice') {
        const isDpStage = proj.paymentStage === 'MENUNGGU_DP' || proj.paymentStage === 'DP_KONFIRMASI_KLIEN';
        const amount = isDpStage ? proj.dpAmount : proj.remainingAmount;
        setEmailSubject(`[PrangArt Lab] Tagihan ${isDpStage ? 'DP 50%' : 'Pelunasan 50%'} — ${proj.judul} (${proj.id})`);
        setEmailBody(
          [
            `Halo ${proj.clientName},`,
            '',
            `Berikut informasi tagihan resmi untuk proyek karya "${proj.judul}" (ID: ${proj.id}):`,
            `- Layanan: ${proj.serviceLineLabel} · ${proj.packageName} (${proj.durasi})`,
            `- Tahap Tagihan: ${isDpStage ? 'Uang Muka / DP 50%' : 'Pelunasan Akhir 50%'}`,
            `- Nominal Tagihan: ${formatRupiah(amount)}`,
            siteContent?.settings?.studioBankAccount
              ? `- Rekening Resmi: ${siteContent.settings.studioBankName} ${siteContent.settings.studioBankAccount} a.n. ${siteContent.settings.studioBankHolder || 'PrangArt Lab Studio'}`
              : '- Rekening Resmi: Silakan balas email ini atau hubungi WhatsApp studio untuk detail rekening tujuan.',
            '',
            'Setelah melakukan transfer, mohon unggah/konfirmasi pembayaran melalui Ruang Klien PrangArt Lab agar tim dapat segera memverifikasi.',
            '',
            'Salam hangat,',
            'Fikri Yassaar Arrazaq — PrangArt Lab Studio',
          ].join('\n')
        );
      } else if (tpl === 'progress') {
        setEmailSubject(`[PrangArt Lab] Pembaruan Progres Produksi — ${proj.judul} (${proj.id})`);
        setEmailBody(
          [
            `Halo ${proj.clientName},`,
            '',
            `Kami informasikan pembaruan progres produksi untuk karya "${proj.judul}" (${proj.id}):`,
            `- Tahap Saat Ini: ${proj.productionStatus}`,
            `- Target / Tanggal Finishing: ${proj.finishingDate ? formatDateShortID(proj.finishingDate) : 'Menyesuaikan jadwal produksi'}`,
            proj.finishingNotes ? `- Catatan Studio: ${proj.finishingNotes}` : '',
            '',
            'Anda dapat memantau progres dan mengirimkan catatan revisi langsung di Ruang Klien PrangArt Lab.',
            '',
            'Terima kasih,',
            'Admin PrangArt Lab Studio',
          ]
            .filter(Boolean)
            .join('\n')
        );
      } else if (tpl === 'lunas') {
        setEmailSubject(`[PrangArt Lab] Pelunasan Terverifikasi & Master File Siap — ${proj.judul}`);
        setEmailBody(
          [
            `Halo ${proj.clientName},`,
            '',
            `Terima kasih! Pelunasan untuk karya "${proj.judul}" (ID: ${proj.id}) telah terverifikasi Lunas 100%.`,
            proj.masterFileUrl ? `- Tautan Master File: ${proj.masterFileUrl}` : '- Master File dan Kuitansi Resmi kini sudah terbuka di Ruang Klien Anda.',
            '',
            'Silakan masuk ke Ruang Klien PrangArt Lab untuk mengunduh Kuitansi Pelunasan Resmi serta Master File audio/partitur.',
            '',
            'Salam kreatif,',
            'Fikri Yassaar Arrazaq — PrangArt Lab Studio',
          ].join('\n')
        );
      } else {
        setEmailSubject(`[PrangArt Lab] Undangan Sesi Konsultasi Karya — ${proj.judul}`);
        setEmailBody(
          [
            `Halo ${proj.clientName},`,
            '',
            `Kami mengundang Anda untuk mengikuti sesi konsultasi singkat terkait produksi karya "${proj.judul}" (${proj.id}).`,
            `- Jadwal Usulan: ${consultDate} pukul ${consultTime} WITA (${consultDuration} menit)`,
            '',
            'Silakan balas email ini jika jadwal tersebut sudah sesuai atau jika Anda memerlukan penyesuaian waktu.',
            '',
            'Hormat kami,',
            'Admin PrangArt Lab Studio',
          ].join('\n')
        );
      }
    },
    [consultDate, consultDuration, consultTime, siteContent?.settings]
  );

  const applyProjectToWa = useCallback(
    (proj: Project, tpl: WaTemplateKey) => {
      setWaRecipientName(proj.clientName);
      setWaPhoneInput(proj.clientWa || '');
      const bankLine = siteContent?.settings?.studioBankAccount
        ? `${siteContent.settings.studioBankName} ${siteContent.settings.studioBankAccount} a.n. ${siteContent.settings.studioBankHolder || 'PrangArt Lab Studio'}`
        : 'silakan konfirmasi rekening tujuan kepada kami';
      const { briefDoc, contractDoc } = resolveProjectDocs(workspaceConfig, proj.id);
      const linkedSlide = workspaceConfig?.projectSlideIds?.[proj.id];

      if (tpl === 'dp') {
        setWaMessage(
          [
            `Halo ${proj.clientName}, salam kreatif dari PrangArt Lab Studio.`,
            `Berikut rincian DP 50% untuk karya *"${proj.judul}"* (${proj.id}):`,
            `• Paket: ${proj.serviceLineLabel} · ${proj.packageName} (${proj.durasi})`,
            `• Nominal DP 50%: *${formatRupiah(proj.dpAmount)}*`,
            `• Rekening Resmi: ${bankLine}`,
            contractDoc ? `• SPK Kontrak (Google Docs): ${contractDoc.url}` : '',
            '',
            'Setelah transfer, mohon kirim konfirmasi melalui Ruang Klien agar produksi segera kami jalankan. Terima kasih.',
          ]
            .filter(Boolean)
            .join('\n')
        );
      } else if (tpl === 'pelunasan') {
        setWaMessage(
          [
            `Halo ${proj.clientName}, karya *"${proj.judul}"* (${proj.id}) siap memasuki tahap finalisasi & penyerahan master.`,
            `• Sisa Pelunasan 50%: *${formatRupiah(proj.remainingAmount)}*`,
            `• Rekening Resmi: ${bankLine}`,
            '',
            'Setelah pelunasan terverifikasi, akses Master File dan Kuitansi Lunas 100% langsung terbuka di Ruang Klien Anda.',
          ].join('\n')
        );
      } else if (tpl === 'progress') {
        setWaMessage(
          [
            `Halo ${proj.clientName}, berikut update progres produksi karya *"${proj.judul}"* (${proj.id}):`,
            `• Tahap Saat Ini: *${proj.productionStatus}*`,
            `• Target Finishing: ${proj.finishingDate ? formatDateShortID(proj.finishingDate) : 'Menyesuaikan jadwal studio'}`,
            proj.finishingNotes ? `• Catatan Studio: ${proj.finishingNotes}` : '',
            briefDoc ? `• Referensi Brief (Google Docs): ${briefDoc.url}` : '',
            '',
            'Silakan cek detail atau sampaikan catatan revisi melalui Ruang Klien PrangArt Lab maupun balasan WhatsApp ini.',
          ]
            .filter(Boolean)
            .join('\n')
        );
      } else if (tpl === 'share_links') {
        const lines = [
          `Halo ${proj.clientName}, berikut tautan dokumen & materi karya *"${proj.judul}"* (${proj.id}) dari PrangArt Lab Studio:`,
          briefDoc ? `• Naskah Brief Produksi (Google Docs): ${briefDoc.url}` : '',
          contractDoc ? `• Surat Perjanjian / SPK (Google Docs): ${contractDoc.url}` : '',
          linkedSlide ? `• Google Slides Konsep Karya: ${linkedSlide.url}` : '',
          proj.masterFileUrl ? `• Tautan Master File: ${proj.masterFileUrl}` : '',
          !briefDoc && !contractDoc && !linkedSlide && !proj.masterFileUrl
            ? '• Materi produksi sedang kami siapkan dan akan segera kami perbarui di Ruang Klien.'
            : '',
          '',
          'Mohon berkenan meninjau dan beri kabar jika ada penyesuaian. Terima kasih!',
        ].filter(Boolean);
        setWaMessage(lines.join('\n'));
      } else if (tpl === 'konsultasi') {
        setWaMessage(
          [
            `Halo ${proj.clientName}, kami dari Admin PrangArt Lab Studio ingin menjadwalkan sesi konsultasi singkat untuk karya *"${proj.judul}"*.`,
            `Usulan jadwal: *${consultDate} pukul ${consultTime} WITA* (${consultDuration} menit).`,
            '',
            'Apakah waktu tersebut nyaman bagi Anda? Jika perlu penyesuaian jam, silakan kabari lewat chat ini.',
          ].join('\n')
        );
      } else {
        setWaMessage(
          [
            `Halo ${proj.clientName}, terima kasih sudah mempercayakan karya *"${proj.judul}"* kepada PrangArt Lab Studio.`,
            'Ada hal lain terkait konsep musik, tempo, atau revisi yang ingin kita diskusikan hari ini?',
          ].join('\n')
        );
      }
    },
    [consultDate, consultDuration, consultTime, siteContent?.settings, workspaceConfig]
  );

  useEffect(() => {
    if (!preselectedProjectId) return;
    const proj = adminProjects.find((p) => p.id === preselectedProjectId);
    if (!proj) return;
    setSelectedArchiveProjectId(proj.id);
    setDocProjectId(proj.id);
    setConsultProjectId(proj.id);
    setConsultClientName(proj.clientName);
    setConsultClientEmail(proj.contactEmail || proj.clientEmail || '');
    setConsultClientWa(proj.clientWa || '');
    setConsultTitle(`Konsultasi Karya: ${proj.judul}`);
    setEmailProjectId(proj.id);
    applyProjectToEmail(proj, emailTemplate);
    setWaProjectId(proj.id);
    applyProjectToWa(proj, waTemplate);
  }, [preselectedProjectId, adminProjects, applyProjectToEmail, applyProjectToWa, emailTemplate, waTemplate]);

  useEffect(() => {
    if (adminProjects.length > 0) {
      if (!selectedArchiveProjectId) setSelectedArchiveProjectId(adminProjects[0].id);
      if (!docProjectId) setDocProjectId(adminProjects[0].id);
      if (!waProjectId && !waClientKey) {
        setWaProjectId(adminProjects[0].id);
        applyProjectToWa(adminProjects[0], waTemplate);
      }
    }
  }, [adminProjects, selectedArchiveProjectId, docProjectId, waProjectId, waClientKey, applyProjectToWa, waTemplate]);

  const handleWorkspaceError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof WorkspaceUnauthorizedError) {
        invalidateWorkspaceAccessToken();
        setToken(null);
        setNeedsAuth(true);
        showToast('Izin Sesi Berakhir', err.message, 'warning');
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      showToast('Gagal Memproses Workspace', msg, 'error');
    },
    [showToast]
  );

  const handleConnectGoogle = async () => {
    setIsConnecting(true);
    try {
      const res = await connectWorkspaceGoogle();
      setToken(res.accessToken);
      setAccountEmail(res.email);
      setNeedsAuth(false);
      showToast(
        'Google Workspace Terhubung',
        `Terkoneksi dengan akun ${res.email} untuk Drive, Sheets, Docs, Slides, Calendar, dan Gmail.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Workspace.';
      showToast('Koneksi Gagal', msg, 'error');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectWorkspaceGoogle();
    setToken(null);
    setNeedsAuth(true);
    setDriveFiles([]);
    setCalendarEvents([]);
    setGmailMessages([]);
    setSelectedEmailDetail(null);
    setDocPreview(null);
    setSlidesPreview(null);
    showToast('Sesi Workspace Diputus', 'Token akses Workspace di memori telah dibersihkan.', 'info');
  };

  const loadDriveFiles = useCallback(async () => {
    const activeToken = token || getWorkspaceAccessToken();
    if (!activeToken || !workspaceConfig?.driveFolderId) return;
    setLoadingDrive(true);
    try {
      const files = await listStudioDriveFiles(activeToken, workspaceConfig.driveFolderId);
      setDriveFiles(files);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal membaca isi folder Google Drive.');
    } finally {
      setLoadingDrive(false);
    }
  }, [token, workspaceConfig?.driveFolderId, handleWorkspaceError]);

  const loadCalendarEvents = useCallback(async () => {
    const activeToken = token || getWorkspaceAccessToken();
    if (!activeToken) return;
    setLoadingCalendar(true);
    try {
      const events = await listCalendarEvents(activeToken, workspaceConfig?.calendarId || 'primary');
      setCalendarEvents(events);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal memuat jadwal Google Calendar.');
    } finally {
      setLoadingCalendar(false);
    }
  }, [token, workspaceConfig?.calendarId, handleWorkspaceError]);

  const loadGmailInbox = useCallback(
    async (searchOverride?: string) => {
      const activeToken = token || getWorkspaceAccessToken();
      if (!activeToken) return;
      setLoadingGmail(true);
      try {
        const msgs = await listGmailMessages(activeToken, 15, searchOverride ?? gmailSearch);
        setGmailMessages(msgs);
      } catch (err) {
        handleWorkspaceError(err, 'Gagal memuat kotak masuk Gmail.');
      } finally {
        setLoadingGmail(false);
      }
    },
    [token, gmailSearch, handleWorkspaceError]
  );

  useEffect(() => {
    if (!token || needsAuth) return;
    if (section === 'sheets_drive' && workspaceConfig?.driveFolderId) {
      void loadDriveFiles();
    } else if (section === 'calendar') {
      void loadCalendarEvents();
    } else if (section === 'gmail') {
      void loadGmailInbox();
    }
  }, [token, needsAuth, section, workspaceConfig?.driveFolderId, loadDriveFiles, loadCalendarEvents, loadGmailInbox]);

  const projectsWithDeadline = useMemo(
    () => adminProjects.filter((p) => Boolean(p.finishingDate?.trim())),
    [adminProjects]
  );

  const pendingOrderReportProjects = useMemo(
    () =>
      adminProjects.filter((p) => {
        const email = (p.contactEmail || p.clientEmail || '').trim();
        return Boolean(email && email.includes('@')) && !workspaceConfig?.sentOrderReportIds?.[p.id];
      }),
    [adminProjects, workspaceConfig?.sentOrderReportIds]
  );

  const selectedDocProject = useMemo(
    () => adminProjects.find((p) => p.id === docProjectId) || null,
    [adminProjects, docProjectId]
  );

  const { briefDoc: linkedBriefDoc, contractDoc: linkedContractDoc } = useMemo(
    () =>
      selectedDocProject
        ? resolveProjectDocs(workspaceConfig, selectedDocProject.id)
        : { briefDoc: null, contractDoc: null },
    [workspaceConfig, selectedDocProject]
  );

  const appendTargetDoc = useMemo(() => {
    if (appendTargetKind === 'contract') {
      return linkedContractDoc || linkedBriefDoc;
    }
    return linkedBriefDoc || linkedContractDoc;
  }, [appendTargetKind, linkedBriefDoc, linkedContractDoc]);

  const linkedProjectSlide = selectedDocProject
    ? workspaceConfig?.projectSlideIds?.[selectedDocProject.id] || null
    : null;

  const openConfirmation = (cfg: PendingConfirmation) => {
    setPendingConfirm(cfg);
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setConfirmRunning(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } finally {
      setConfirmRunning(false);
    }
  };

  // ================= SHEETS & DRIVE MUTATIONS =================

  const requestEnsureWorkspaceResources = () => {
    openConfirmation({
      title: 'Siapkan Folder Drive & Spreadsheet Otomatis?',
      description:
        'Aksi ini akan membuat folder "PrangArt Lab Studio" di Google Drive dan Spreadsheet master dengan 3 tab (Proyek & Pesanan, Data Klien, Rekap Keuangan) jika belum tersedia.',
      details: [
        'Folder Drive: PrangArt Lab Studio',
        'Spreadsheet: PrangArt Lab — Database & Rekap Studio',
        'ID folder dan spreadsheet akan disimpan khusus pada pengaturan Admin Firestore.',
      ],
      confirmLabel: 'Buat & Hubungkan Sekarang',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('ensure');
        try {
          const nextCfg = await ensureStudioDriveAndSheet(activeToken, workspaceConfig);
          await saveWorkspaceConfig(nextCfg);
          showToast(
            'Drive & Spreadsheet Siap',
            'Folder PrangArt Lab Studio dan Spreadsheet master berhasil dibuat dan ditautkan.',
            'success'
          );
          if (nextCfg.driveFolderId) {
            const files = await listStudioDriveFiles(activeToken, nextCfg.driveFolderId);
            setDriveFiles(files);
          }
        } catch (err) {
          handleWorkspaceError(err, 'Gagal membuat folder Drive dan Spreadsheet.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestSyncToSheets = () => {
    openConfirmation({
      title: 'Sinkronkan Data Studio ke Google Spreadsheet?',
      description:
        'Data pada ketiga tab Spreadsheet master (Proyek & Pesanan, Data Klien, dan Rekap Keuangan) akan diperbarui mengikuti data terbaru dari Firestore tanpa mengubah data di Firestore.',
      details: [
        `Jumlah proyek disinkronkan: ${adminProjects.length} proyek`,
        `Jumlah akun klien disinkronkan: ${registeredClients.length} klien`,
        workspaceConfig?.spreadsheetId
          ? `Target Spreadsheet: ${workspaceConfig.spreadsheetTitle || workspaceConfig.spreadsheetId}`
          : 'Spreadsheet master & folder Drive baru akan dibuat otomatis terlebih dahulu.',
      ],
      confirmLabel: 'Sinkronkan Spreadsheet',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('sync_sheets');
        try {
          const cfg =
            workspaceConfig?.spreadsheetId && workspaceConfig?.driveFolderId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);
          const result = await syncStudioDataToSheets(
            activeToken,
            cfg.spreadsheetId!,
            adminProjects,
            registeredClients,
            cfg
          );
          await saveWorkspaceConfig({
            ...cfg,
            lastSheetsSyncAt: result.syncedAt,
          });
          showToast(
            'Spreadsheet Tersinkron',
            `${result.syncedProjects} proyek dan ${result.syncedClients} klien berhasil ditulis dengan format rapi di Google Sheets.`,
            'success'
          );
          if (cfg.driveFolderId) {
            const files = await listStudioDriveFiles(activeToken, cfg.driveFolderId);
            setDriveFiles(files);
          }
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menyinkronkan data ke Google Spreadsheet.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestFullBatchSync = () => {
    openConfirmation({
      title: 'Jalankan Sinkronisasi Massal Google Workspace?',
      description:
        'Seluruh ekosistem Google Workspace studio akan disinkronkan dalam satu proses terformat rapi.',
      details: [
        '1. Memastikan Folder Google Drive studio & subfolder proyek siap.',
        '2. Membuat Google Docs Brief & SPK terpisah bagi proyek yang belum memilikinya (maks. 12 proyek terbaru per batch).',
        `3. Menyinkronkan & memformat otomatis 3 tab Spreadsheet (${adminProjects.length} proyek, ${registeredClients.length} klien, kolom tautan Brief/SPK/Slides).`,
        `4. Menyinkronkan ${projectsWithDeadline.length} jadwal deadline finishing ke Google Calendar.`,
        '5. Mengarsipkan PDF Buku Rekap Studio terbaru ke Google Drive.',
      ],
      confirmLabel: 'Sinkronkan Semua Sekaligus',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('batch_sync');
        try {
          const res = await runFullWorkspaceBatchSync(activeToken, {
            projects: adminProjects,
            clients: registeredClients,
            settings: siteContent?.settings,
            existingConfig: workspaceConfig,
            createMissingDocs: true,
            createMissingSlides: false,
            archiveMasterRecapPdf: true,
          });
          await saveWorkspaceConfig(res.config);
          showToast(
            'Sinkronisasi Massal Selesai',
            `${res.syncedProjects} proyek & ${res.syncedDeadlines} deadline tersinkron, ${res.createdDocs} Docs baru dibuat.`,
            'success'
          );
          if (res.config.driveFolderId && section === 'sheets_drive') {
            const files = await listStudioDriveFiles(activeToken, res.config.driveFolderId);
            setDriveFiles(files);
          } else if (section === 'calendar') {
            await loadCalendarEvents();
          }
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menjalankan sinkronisasi massal Google Workspace.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestArchiveMasterRecapPdf = () => {
    openConfirmation({
      title: 'Arsipkan Buku Rekap Studio (.pdf) ke Google Drive?',
      description:
        'Sistem akan membuat dokumen PDF Rekapitulasi Studio terbaru dan mengunggahnya (atau memperbarui versi tanggal hari ini) ke folder PrangArt Lab Studio di Google Drive.',
      details: [
        `Cakupan: ${adminProjects.length} proyek dan ${registeredClients.length} klien`,
        `Tujuan Folder: ${workspaceConfig?.driveFolderName || 'PrangArt Lab Studio'}`,
      ],
      confirmLabel: 'Unggah Rekap PDF ke Drive',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('upload_recap');
        try {
          const cfg =
            workspaceConfig?.driveFolderId && workspaceConfig?.spreadsheetId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);
          const { blob, filename } = await buildMasterRecapPdfBlob(
            adminProjects,
            registeredClients,
            siteContent?.settings,
            'Semua Proyek Studio'
          );
          await uploadPdfToDrive(activeToken, cfg.driveFolderId!, filename, blob);
          await saveWorkspaceConfig({
            ...cfg,
            lastDriveArchiveAt: new Date().toISOString(),
          });
          showToast('Tersimpan di Google Drive', `File ${filename} berhasil diarsipkan ke Google Drive.`, 'success');
          const files = await listStudioDriveFiles(activeToken, cfg.driveFolderId!);
          setDriveFiles(files);
        } catch (err) {
          handleWorkspaceError(err, 'Gagal mengunggah PDF rekap ke Google Drive.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestArchiveProjectDoc = () => {
    const project = adminProjects.find((p) => p.id === selectedArchiveProjectId);
    if (!project) {
      showToast('Pilih Proyek', 'Pilih proyek terlebih dahulu sebelum mengarsipkan dokumen.', 'warning');
      return;
    }
    const labelMap: Record<'order_data' | StudioPdfDocKind, string> = {
      order_data: 'Data Pemesanan Lengkap',
      brief: 'Kartu Brief Produksi',
      contract: 'Surat Perjanjian (SPK)',
      invoice_dp: 'Invoice DP 50%',
      invoice_final: 'Invoice Pelunasan 50%',
      receipt_dp: 'Kuitansi Resmi DP 50%',
      receipt_final: 'Kuitansi Pelunasan 100%',
    };
    openConfirmation({
      title: `Arsipkan ${labelMap[selectedArchiveDocKind]} ke Google Drive?`,
      description: `Dokumen PDF resmi proyek "${project.judul}" akan diunggah ke folder Google Drive PrangArt Lab Studio (menimpa file bernama sama jika sudah ada).`,
      details: [
        `Proyek: ${project.judul} (${project.id})`,
        `Klien: ${project.clientName}`,
        `Jenis Dokumen: ${labelMap[selectedArchiveDocKind]}`,
      ],
      confirmLabel: 'Unggah ke Google Drive',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('upload_doc');
        try {
          const cfg =
            workspaceConfig?.driveFolderId && workspaceConfig?.spreadsheetId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);
          const { blob, filename } =
            selectedArchiveDocKind === 'order_data'
              ? await buildOrderDataPdfBlob(project, siteContent?.settings)
              : await buildStudioDocPdfBlob(selectedArchiveDocKind, project, siteContent?.settings);
          await uploadPdfToDrive(activeToken, cfg.driveFolderId!, filename, blob);
          await saveWorkspaceConfig({
            ...cfg,
            lastDriveArchiveAt: new Date().toISOString(),
          });
          showToast('Dokumen Diarsipkan', `${filename} berhasil disimpan ke Google Drive.`, 'success');
          const files = await listStudioDriveFiles(activeToken, cfg.driveFolderId!);
          setDriveFiles(files);
        } catch (err) {
          handleWorkspaceError(err, 'Gagal mengarsipkan dokumen ke Google Drive.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // ================= GOOGLE DOCS & GOOGLE SLIDES MUTATIONS =================

  const requestCreateGoogleDoc = (kindToCreate: 'brief' | 'contract') => {
    if (!selectedDocProject) {
      showToast('Pilih Proyek', 'Pilih proyek terlebih dahulu sebelum membuat Google Docs.', 'warning');
      return;
    }
    const label =
      kindToCreate === 'brief'
        ? 'Naskah Brief Produksi & Sinopsis'
        : 'Surat Perjanjian Kerja (SPK) Terpisah';
    openConfirmation({
      title: `Buat ${label} di Google Docs?`,
      description:
        'Dokumen Google Docs baru akan dibuat di subfolder proyek Drive studio dan disimpan terpisah dari dokumen jenis lainnya.',
      details: [
        `Proyek: ${selectedDocProject.judul} (${selectedDocProject.id})`,
        `Klien: ${selectedDocProject.clientName}`,
        `Slot Simpan: ${kindToCreate === 'brief' ? 'Dokumen Brief Produksi' : 'Dokumen SPK Kontrak'}`,
      ],
      confirmLabel: kindToCreate === 'brief' ? 'Buat Docs Brief' : 'Buat Docs SPK',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction(`create_doc_${kindToCreate}`);
        try {
          const cfg =
            workspaceConfig?.driveFolderId && workspaceConfig?.spreadsheetId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);

          let targetFolderId = cfg.driveFolderId;
          let nextFolders = cfg.projectDriveFolderIds || {};
          if (cfg.driveFolderId) {
            const sub = await ensureProjectDriveSubfolder(
              activeToken,
              cfg.driveFolderId,
              selectedDocProject,
              nextFolders[selectedDocProject.id]
            );
            targetFolderId = sub.id;
            nextFolders = { ...nextFolders, [selectedDocProject.id]: sub };
          }

          const docRef = await createProjectGoogleDoc(activeToken, {
            project: selectedDocProject,
            docKind: kindToCreate,
            settings: siteContent?.settings,
            folderId: targetFolderId,
          });

          const patch: Record<string, unknown> = {
            ...cfg,
            projectDriveFolderIds: nextFolders,
            projectDocIds: {
              ...(workspaceConfig?.projectDocIds || {}),
              [selectedDocProject.id]: docRef,
            },
          };
          if (kindToCreate === 'brief') {
            patch.projectBriefDocs = {
              ...(workspaceConfig?.projectBriefDocs || {}),
              [selectedDocProject.id]: docRef,
            };
          } else {
            patch.projectContractDocs = {
              ...(workspaceConfig?.projectContractDocs || {}),
              [selectedDocProject.id]: docRef,
            };
          }

          await saveWorkspaceConfig(patch);
          setAppendTargetKind(kindToCreate);

          const preview = await getGoogleDocPreview(activeToken, docRef.id);
          setDocPreview(preview);
          setSlidesPreview(null);
          showToast('Google Doc Dibuat', `${docRef.title} berhasil disimpan terpisah.`, 'success');
        } catch (err) {
          handleWorkspaceError(err, 'Gagal membuat dokumen Google Docs.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestAppendToGoogleDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appendTargetDoc) {
      showToast('Dokumen Belum Ada', 'Buat Google Doc Brief atau SPK untuk proyek ini terlebih dahulu.', 'warning');
      return;
    }
    if (!appendHeading.trim() || !appendBody.trim()) {
      showToast('Lengkapi Catatan', 'Judul dan isi catatan yang akan ditambahkan wajib diisi.', 'warning');
      return;
    }
    openConfirmation({
      title: 'Tambahkan Catatan ke Google Docs?',
      description: `Teks baru akan ditambahkan ke bagian akhir dokumen "${appendTargetDoc.title}".`,
      details: [
        `Target Dokumen: ${appendTargetDoc.title}`,
        `Judul Bagian: ${appendHeading.trim()}`,
        `Isi: ${appendBody.trim().slice(0, 140)}${appendBody.trim().length > 140 ? '…' : ''}`,
      ],
      confirmLabel: 'Tambahkan ke Google Doc',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('append_doc');
        try {
          const updatedPreview = await appendToGoogleDoc(
            activeToken,
            appendTargetDoc.id,
            appendHeading,
            appendBody
          );
          setDocPreview(updatedPreview);
          setSlidesPreview(null);
          setAppendBody('');
          showToast('Dokumen Diperbarui', 'Catatan baru berhasil ditambahkan ke Google Docs.', 'success');
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menambahkan catatan ke Google Docs.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handlePreviewGoogleDoc = async (documentId: string) => {
    const activeToken = token || getWorkspaceAccessToken();
    if (!activeToken) {
      setNeedsAuth(true);
      return;
    }
    setLoadingPreview(true);
    try {
      const preview = await getGoogleDocPreview(activeToken, documentId);
      setDocPreview(preview);
      setSlidesPreview(null);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal membaca isi Google Docs.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const requestCreateProjectSlides = () => {
    if (!selectedDocProject) {
      showToast('Pilih Proyek', 'Pilih proyek terlebih dahulu sebelum membuat presentasi Google Slides.', 'warning');
      return;
    }
    openConfirmation({
      title: 'Buat Deck Konsep Karya di Google Slides?',
      description:
        'Presentasi 4 slide berisi konsep karya, parameter produksi, spesifikasi musik, dan linimasa proyek akan dibuat di Google Slides.',
      details: [
        `Proyek: ${selectedDocProject.judul} (${selectedDocProject.id})`,
        `Klien: ${selectedDocProject.clientName}`,
        'Slide: Cover Konsep, Ringkasan Produksi, Spesifikasi & Sinopsis, Linimasa & Penyerahan',
      ],
      confirmLabel: 'Buat Google Slides',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('create_proj_slides');
        try {
          const cfg =
            workspaceConfig?.driveFolderId && workspaceConfig?.spreadsheetId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);

          let targetFolderId = cfg.driveFolderId;
          let nextFolders = cfg.projectDriveFolderIds || {};
          if (cfg.driveFolderId) {
            const sub = await ensureProjectDriveSubfolder(
              activeToken,
              cfg.driveFolderId,
              selectedDocProject,
              nextFolders[selectedDocProject.id]
            );
            targetFolderId = sub.id;
            nextFolders = { ...nextFolders, [selectedDocProject.id]: sub };
          }

          const slideRef = await createProjectConceptSlides(activeToken, {
            project: selectedDocProject,
            settings: siteContent?.settings,
            folderId: targetFolderId,
          });

          await saveWorkspaceConfig({
            ...cfg,
            projectDriveFolderIds: nextFolders,
            projectSlideIds: {
              ...(workspaceConfig?.projectSlideIds || {}),
              [selectedDocProject.id]: slideRef,
            },
          });

          const preview = await getGoogleSlidesPreview(activeToken, slideRef.id);
          setSlidesPreview(preview);
          setDocPreview(null);
          showToast('Google Slides Dibuat', `${slideRef.title} siap dipresentasikan ke klien.`, 'success');
        } catch (err) {
          handleWorkspaceError(err, 'Gagal membuat presentasi Google Slides.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestCreateStudioPortfolioSlides = () => {
    openConfirmation({
      title: 'Buat Deck Profil & Katalog Studio di Google Slides?',
      description:
        'Presentasi 4 slide resmi PrangArt Lab Studio akan dibuat dari katalog tarif, portofolio, testimoni, dan kontak aktif di Firestore.',
      details: [
        `Portofolio terpasang: ${siteContent?.portfolio?.length || 0} karya`,
        `Testimoni terpasang: ${siteContent?.testimonials?.length || 0} testimoni`,
        `Folder Drive: ${workspaceConfig?.driveFolderName || 'PrangArt Lab Studio'}`,
      ],
      confirmLabel: 'Buat Deck Studio',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('create_studio_slides');
        try {
          const cfg =
            workspaceConfig?.driveFolderId && workspaceConfig?.spreadsheetId
              ? workspaceConfig
              : await ensureStudioDriveAndSheet(activeToken, workspaceConfig);

          const slideRef = await createStudioPortfolioSlides(activeToken, {
            catalog,
            siteContent,
            folderId: cfg.driveFolderId,
          });

          await saveWorkspaceConfig({
            ...cfg,
            studioPortfolioDeckId: slideRef.id,
            studioPortfolioDeckUrl: slideRef.url,
            studioPortfolioDeckUpdatedAt: slideRef.updatedAt,
          });

          const preview = await getGoogleSlidesPreview(activeToken, slideRef.id);
          setSlidesPreview(preview);
          setDocPreview(null);
          showToast('Deck Studio Dibuat', 'Presentasi Profil & Katalog PrangArt Lab berhasil dibuat di Google Slides.', 'success');
        } catch (err) {
          handleWorkspaceError(err, 'Gagal membuat deck profil studio di Google Slides.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handlePreviewGoogleSlides = async (presentationId: string) => {
    const activeToken = token || getWorkspaceAccessToken();
    if (!activeToken) {
      setNeedsAuth(true);
      return;
    }
    setLoadingPreview(true);
    try {
      const preview = await getGoogleSlidesPreview(activeToken, presentationId);
      setSlidesPreview(preview);
      setDocPreview(null);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal membaca slide presentasi Google Slides.');
    } finally {
      setLoadingPreview(false);
    }
  };

  // ================= GOOGLE CALENDAR MUTATIONS =================

  const requestSyncProjectDeadline = (project: Project) => {
    const existingEventId = workspaceConfig?.syncedEventIds?.[project.id];
    openConfirmation({
      title: existingEventId
        ? 'Perbarui Jadwal Deadline di Google Calendar?'
        : 'Tambahkan Deadline Produksi ke Google Calendar?',
      description: existingEventId
        ? `Agenda deadline proyek "${project.judul}" di Google Calendar akan diperbarui ke tanggal ${formatDateShortID(
            project.finishingDate
          )}.`
        : `Agenda baru "[Deadline PrangArt Lab] ${project.judul}" akan dibuat di Google Calendar pada ${formatDateShortID(
            project.finishingDate
          )}.`,
      details: [
        `Proyek: ${project.judul} (${project.id})`,
        `Klien: ${project.clientName}`,
        `Tanggal Finishing: ${project.finishingDate || '-'}`,
        `Status Produksi: ${project.productionStatus}`,
      ],
      confirmLabel: existingEventId ? 'Perbarui Agenda' : 'Tambahkan ke Calendar',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction(`cal_${project.id}`);
        try {
          const ev = await upsertProjectDeadlineEvent(
            activeToken,
            project,
            existingEventId,
            workspaceConfig?.calendarId || 'primary'
          );
          await saveWorkspaceConfig({
            syncedEventIds: {
              ...(workspaceConfig?.syncedEventIds || {}),
              [project.id]: ev.id,
            },
          });
          showToast('Deadline Tersinkron', `Agenda deadline "${project.judul}" disimpan ke Google Calendar.`, 'success');
          await loadCalendarEvents();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menyimpan deadline ke Google Calendar.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestBatchSyncDeadlines = () => {
    if (projectsWithDeadline.length === 0) {
      showToast('Tidak Ada Deadline', 'Belum ada proyek dengan Tanggal Finishing.', 'warning');
      return;
    }
    openConfirmation({
      title: 'Sinkronkan Semua Deadline Produksi ke Google Calendar?',
      description: `Sebanyak ${projectsWithDeadline.length} agenda deadline proyek akan dibuat atau diperbarui secara massal di Google Calendar studio.`,
      details: projectsWithDeadline
        .slice(0, 5)
        .map((p) => `• ${p.judul} — ${formatDateShortID(p.finishingDate)} (${p.clientName})`),
      confirmLabel: `Sinkronkan ${projectsWithDeadline.length} Deadline`,
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('cal_batch');
        try {
          const res = await batchSyncAllDeadlinesToCalendar(
            activeToken,
            projectsWithDeadline,
            workspaceConfig?.syncedEventIds || {},
            workspaceConfig?.calendarId || 'primary'
          );
          await saveWorkspaceConfig({ syncedEventIds: res.syncedEventIds });
          showToast('Deadline Tersinkron Massal', `${res.syncedCount} jadwal deadline diperbarui di Google Calendar.`, 'success');
          await loadCalendarEvents();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menyinkronkan semua deadline ke Google Calendar.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestCreateConsultation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultTitle.trim() || !consultClientName.trim() || !consultDate || !consultTime) {
      showToast('Lengkapi Data', 'Judul agenda, nama klien, tanggal, dan jam konsultasi wajib diisi.', 'warning');
      return;
    }
    openConfirmation({
      title: 'Buat Jadwal Konsultasi di Google Calendar?',
      description: 'Agenda sesi konsultasi klien berikut akan ditambahkan ke Google Calendar studio.',
      details: [
        `Judul: [Konsultasi PrangArt Lab] ${consultTitle.trim()}`,
        `Klien: ${consultClientName.trim()}`,
        `Waktu: ${consultDate} pukul ${consultTime} WITA (${consultDuration} menit)`,
        consultIncludeMeet ? 'Link video Google Meet akan dibuat otomatis' : 'Tanpa link Google Meet otomatis',
        consultInviteClient && consultClientEmail
          ? `Undangan Kalender akan dikirim ke: ${consultClientEmail}`
          : 'Tanpa undangan email peserta otomatis',
      ],
      confirmLabel: 'Buat Jadwal Konsultasi',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('create_consult');
        try {
          const ev = await createConsultationCalendarEvent(
            activeToken,
            {
              title: consultTitle.trim(),
              date: consultDate,
              startTime: consultTime,
              durationMinutes: consultDuration,
              clientName: consultClientName.trim(),
              clientEmail: consultClientEmail.trim(),
              clientWa: consultClientWa.trim(),
              notes: consultNotes.trim(),
              inviteClient: consultInviteClient,
              includeGoogleMeet: consultIncludeMeet,
            },
            workspaceConfig?.calendarId || 'primary'
          );
          showToast(
            'Konsultasi Dijadwalkan',
            ev.hangoutLink
              ? 'Sesi konsultasi & link Google Meet berhasil ditambahkan ke Google Calendar.'
              : 'Sesi konsultasi klien berhasil ditambahkan ke Google Calendar.',
            'success'
          );
          setConsultNotes('');
          await loadCalendarEvents();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal membuat jadwal konsultasi di Google Calendar.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestDeleteCalendarEvent = (ev: CalendarEventItem) => {
    openConfirmation({
      title: 'Hapus Agenda dari Google Calendar?',
      description: `Agenda "${ev.summary || '(Tanpa Judul)'}" akan dihapus secara permanen dari Google Calendar Anda.`,
      details: [
        `Judul Agenda: ${ev.summary || '(Tanpa Judul)'}`,
        `Jadwal: ${ev.start.dateTime ? formatDateTimeID(ev.start.dateTime) : ev.start.date || '-'}`,
      ],
      confirmLabel: 'Hapus Agenda',
      isDanger: true,
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction(`del_ev_${ev.id}`);
        try {
          await deleteCalendarEvent(activeToken, ev.id, workspaceConfig?.calendarId || 'primary');
          showToast('Agenda Dihapus', 'Agenda berhasil dihapus dari Google Calendar.', 'info');
          await loadCalendarEvents();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal menghapus agenda Google Calendar.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // ================= GMAIL MUTATIONS =================

  const handleReadEmail = async (msg: GmailMessageSummary) => {
    const activeToken = token || getWorkspaceAccessToken();
    if (!activeToken) {
      setNeedsAuth(true);
      return;
    }
    setLoadingEmailDetail(true);
    try {
      const detail = await getGmailMessageDetail(activeToken, msg.id);
      setSelectedEmailDetail(detail);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal membuka isi email.');
    } finally {
      setLoadingEmailDetail(false);
    }
  };

  const requestSendGmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTo.trim() || !emailSubject.trim() || !emailBody.trim()) {
      showToast('Lengkapi Email', 'Tujuan email, subjek, dan isi pesan wajib diisi.', 'warning');
      return;
    }
    openConfirmation({
      title: 'Kirim Email Melalui Gmail Sekarang?',
      description:
        'Email akan langsung dikirim menggunakan akun Gmail Google Workspace Anda yang sedang terhubung.',
      details: [
        `Kepada: ${emailTo.trim()}`,
        `Subjek: ${emailSubject.trim()}`,
        `Cuplikan: ${emailBody.trim().slice(0, 140)}${emailBody.trim().length > 140 ? '…' : ''}`,
      ],
      confirmLabel: 'Kirim Email Sekarang',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('send_gmail');
        try {
          await sendGmailMessage(activeToken, {
            to: emailTo,
            subject: emailSubject,
            bodyText: emailBody,
          });
          const proj = adminProjects.find((p) => p.id === emailProjectId);
          const logEntry: GmailDispatchLog = {
            id: `gmail-${Date.now()}`,
            projectId: proj?.id || 'manual',
            recipientEmail: emailTo.trim(),
            recipientName: proj?.clientName || emailTo.trim(),
            kind: 'manual',
            subject: emailSubject.trim(),
            sentAt: new Date().toISOString(),
          };
          const prevLogs = Array.isArray(workspaceConfig?.gmailDispatchLogs)
            ? workspaceConfig.gmailDispatchLogs
            : [];
          await saveWorkspaceConfig({
            gmailDispatchLogs: [logEntry, ...prevLogs].slice(0, 30),
          });
          showToast('Email Terkirim', `Email berhasil dikirim ke ${emailTo.trim()} melalui Gmail.`, 'success');
          await loadGmailInbox();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal mengirim email melalui Gmail.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestSendSingleOrderReportGmail = (proj: Project) => {
    const previewEmail = buildConsumerOrderReportEmail(proj, siteContent?.settings, workspaceConfig);
    if (!previewEmail.to || !previewEmail.to.includes('@')) {
      showToast('Email Klien Kosong', 'Pesanan ini belum memiliki alamat email klien yang valid.', 'warning');
      return;
    }
    openConfirmation({
      title: `Kirim Laporan Pesanan ke ${proj.clientName} via Gmail?`,
      description:
        'Laporan ringkas data pesanan, DP 50%, rekening studio, spesifikasi, serta tautan Docs/Slides (jika tersedia) akan dikirim ke email konsumen.',
      details: [
        `Kepada: ${previewEmail.to}`,
        `Subjek: ${previewEmail.subject}`,
        `Karya: ${proj.judul} (${proj.id})`,
      ],
      confirmLabel: 'Kirim Laporan via Gmail',
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction(`gmail_report_${proj.id}`);
        try {
          const { logEntry } = await sendConsumerOrderReportGmail(
            activeToken,
            proj,
            siteContent?.settings,
            workspaceConfig
          );
          const prevSent = workspaceConfig?.sentOrderReportIds || {};
          const prevLogs = Array.isArray(workspaceConfig?.gmailDispatchLogs)
            ? workspaceConfig.gmailDispatchLogs
            : [];
          await saveWorkspaceConfig({
            sentOrderReportIds: { ...prevSent, [proj.id]: logEntry.sentAt },
            gmailDispatchLogs: [logEntry, ...prevLogs].slice(0, 30),
          });
          showToast('Laporan Terkirim', `Laporan pesanan dikirim ke ${logEntry.recipientEmail}.`, 'success');
          await loadGmailInbox();
        } catch (err) {
          handleWorkspaceError(err, 'Gagal mengirim laporan pesanan via Gmail.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestSendBatchOrderReportsGmail = () => {
    const targets = pendingOrderReportProjects.slice(0, 10);
    if (targets.length === 0) return;
    openConfirmation({
      title: `Kirim ${targets.length} Laporan Konsumen via Gmail?`,
      description:
        'Setiap klien di antrean pasca-pengisian data pesanan akan menerima satu email laporan ringkas yang terpersonalisasi dan dicatat agar tidak terkirim ganda.',
      details: targets.map((p) => `• ${p.clientName} (${p.contactEmail || p.clientEmail}) — ${p.judul}`),
      confirmLabel: `Kirim ${targets.length} Email Sekarang`,
      onConfirm: async () => {
        const activeToken = token || getWorkspaceAccessToken();
        if (!activeToken) {
          setNeedsAuth(true);
          return;
        }
        setBusyAction('gmail_batch_reports');
        try {
          const nextSent: Record<string, string> = { ...(workspaceConfig?.sentOrderReportIds || {}) };
          const newLogs: GmailDispatchLog[] = [];
          for (const proj of targets) {
            const { logEntry } = await sendConsumerOrderReportGmail(
              activeToken,
              proj,
              siteContent?.settings,
              workspaceConfig
            );
            nextSent[proj.id] = logEntry.sentAt;
            newLogs.push(logEntry);
          }
          const prevLogs = Array.isArray(workspaceConfig?.gmailDispatchLogs)
            ? workspaceConfig.gmailDispatchLogs
            : [];
          await saveWorkspaceConfig({
            sentOrderReportIds: nextSent,
            gmailDispatchLogs: [...newLogs, ...prevLogs].slice(0, 30),
          });
          showToast(
            'Laporan Massal Terkirim',
            `${newLogs.length} email laporan konsumen berhasil dikirim via Gmail.`,
            'success'
          );
          await loadGmailInbox();
        } catch (err) {
          handleWorkspaceError(err, 'Sebagian atau seluruh laporan gagal dikirim via Gmail.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // ================= WHATSAPP STUDIO ACTIONS =================

  const normalizedClientWa = normalizeWhatsAppNumber(waPhoneInput);
  const waDirectUrl =
    normalizedClientWa && waMessage.trim()
      ? `https://wa.me/${normalizedClientWa}?text=${encodeURIComponent(waMessage.trim())}`
      : '';
  const studioOfficialWa = normalizeWhatsAppNumber(siteContent?.settings?.studioWhatsApp);

  const launchWaAnchor = (url: string) => {
    const safeUrl = safeExternalUrl(url);
    if (!safeUrl) return;
    const anchor = document.createElement('a');
    anchor.href = safeUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  const requestSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedClientWa) {
      showToast('Nomor WhatsApp Tidak Valid', 'Masukkan minimal 8 digit nomor WhatsApp klien yang valid.', 'warning');
      return;
    }
    if (!waMessage.trim()) {
      showToast('Pesan Kosong', 'Isi pesan WhatsApp terlebih dahulu.', 'warning');
      return;
    }

    const templateLabelMap: Record<WaTemplateKey, string> = {
      dp: 'Tagihan DP 50%',
      pelunasan: 'Tagihan Pelunasan 50%',
      progress: 'Update Progres & Finishing',
      share_links: 'Bagikan Link Docs / Slides / Master',
      konsultasi: 'Konfirmasi Jadwal Konsultasi',
      followup: 'Follow-Up Klien',
    };

    openConfirmation({
      title: 'Buka WhatsApp & Catat Riwayat Pengiriman?',
      description:
        'Pesan akan disalin ke clipboard, tautan WhatsApp resmi klien dibuka pada tab baru, dan log pengiriman disimpan ke riwayat Admin Firestore.',
      details: [
        `Penerima: ${waRecipientName.trim() || 'Klien PrangArt Lab'} (+${normalizedClientWa})`,
        `Jenis Pesan: ${templateLabelMap[waTemplate]}`,
        `Cuplikan: ${waMessage.trim().slice(0, 140)}${waMessage.trim().length > 140 ? '…' : ''}`,
      ],
      confirmLabel: 'Buka WhatsApp Sekarang',
      onConfirm: async () => {
        const logEntry: WhatsAppDispatchLog = {
          id: `wa-${Date.now()}`,
          projectId: waProjectId || undefined,
          recipientName: waRecipientName.trim() || 'Klien',
          phone: normalizedClientWa,
          templateLabel: templateLabelMap[waTemplate],
          preview: waMessage.trim().slice(0, 180),
          sentAt: new Date().toISOString(),
        };

        navigator.clipboard?.writeText(waMessage.trim()).catch(() => {});
        launchWaAnchor(waDirectUrl);

        try {
          const prevLogs = Array.isArray(workspaceConfig?.whatsappLogs) ? workspaceConfig.whatsappLogs : [];
          await saveWorkspaceConfig({
            whatsappLogs: [logEntry, ...prevLogs].slice(0, 25),
          });
        } catch (err) {
          console.warn('Warning saving WhatsApp dispatch log:', err);
        }

        showToast(
          'WhatsApp Dibuka',
          `Pesan disiapkan untuk ${logEntry.recipientName} (+${normalizedClientWa}) dan disalin ke clipboard.`,
          'success'
        );
      },
    });
  };

  const jumpToWhatsAppWithShareLink = (title: string, url: string, projectId?: string) => {
    if (projectId) {
      const proj = adminProjects.find((p) => p.id === projectId);
      if (proj) {
        setWaProjectId(proj.id);
        setWaRecipientName(proj.clientName);
        setWaPhoneInput(proj.clientWa || '');
        setWaTemplate('share_links');
        setWaMessage(
          `Halo ${proj.clientName}, berikut tautan ${title} untuk karya *"${proj.judul}"* (${proj.id}) dari PrangArt Lab Studio:\n${url}\n\nSilakan ditinjau ya. Terima kasih!`
        );
      }
    } else {
      setWaTemplate('share_links');
      setWaMessage(`Halo, berikut tautan ${title} resmi dari PrangArt Lab Studio:\n${url}\n\nSilakan ditinjau. Terima kasih!`);
    }
    setSection('whatsapp');
  };

  const renderDriveFileType = (mimeType: string) => {
    if (mimeType.includes('spreadsheet')) return 'Google Sheets';
    if (mimeType.includes('document')) return 'Google Docs';
    if (mimeType.includes('presentation')) return 'Google Slides';
    if (mimeType.includes('pdf')) return 'Dokumen PDF';
    return mimeType;
  };

  const isGoogleAuthRequiredSection = section !== 'whatsapp' && (needsAuth || !token);

  return (
    <section className="space-y-6">
      {/* Connection Summary & Sub-Navigation (Always Visible so WhatsApp Studio works immediately) */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {token && !needsAuth ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Workspace Aktif</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Studio Siap · Hubungkan Akun Google untuk Docs/Slides/Drive</span>
              </span>
            )}
            {token && accountEmail && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{accountEmail}</span>
              </>
            )}
            {workspaceConfig?.lastSheetsSyncAt && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-500 font-mono">
                  Sinkron Sheets: {formatDateTimeID(workspaceConfig.lastSheetsSyncAt)}
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data Firestore tetap utuh; Google Sheets, Drive, Docs, Slides, Calendar, Gmail, dan WhatsApp bekerja terintegrasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {token && !needsAuth && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={requestFullBatchSync}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{busyAction === 'batch_sync' ? 'Menyinkronkan Semua...' : 'Sinkronkan Semua Sekaligus'}</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {(
              [
                { key: 'sheets_drive', label: 'Sheets & Drive', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
                { key: 'docs_slides', label: 'Docs & Slides', icon: <FileText className="w-3.5 h-3.5" /> },
                { key: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
                { key: 'gmail', label: 'Gmail', icon: <Mail className="w-3.5 h-3.5" /> },
                { key: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSection(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  section === tab.key
                    ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {token && !needsAuth && (
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Putuskan Sesi
            </button>
          )}
        </div>
      </div>

      {/* GOOGLE AUTH GATE FOR GOOGLE API TABS */}
      {isGoogleAuthRequiredSection && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none p-8 max-w-3xl space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
              Integrasi Google Workspace · Sesi Aman Memori
            </p>
            <h2 className="text-xl font-display font-bold text-slate-950 dark:text-slate-100">
              Hubungkan Akun Google Studio (Drive, Sheets, Docs, Slides, Calendar &amp; Gmail)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Berikan izin akses sesi untuk membuat naskah Google Docs, deck presentasi Google Slides, menyinkronkan Spreadsheet, mengarsipkan PDF ke Google Drive, mengatur jadwal Google Calendar, dan mengirim email melalui Gmail.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-slate-300 border-t border-b border-slate-100 dark:border-slate-800 py-4">
            <div>
              <strong className="text-slate-900 dark:text-slate-100 block">Google Drive &amp; Sheets</strong>
              <span>Folder arsip PDF resmi &amp; sinkronisasi 3 tab tabel studio.</span>
            </div>
            <div>
              <strong className="text-slate-900 dark:text-slate-100 block">Google Docs &amp; Slides</strong>
              <span>Pembuatan brief, draf SPK, &amp; dek presentasi konsep/portofolio.</span>
            </div>
            <div>
              <strong className="text-slate-900 dark:text-slate-100 block">Calendar &amp; Gmail</strong>
              <span>Agenda deadline, sesi konsultasi, kotak masuk &amp; kirim email.</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => void handleConnectGoogle()}
              className="gsi-material-button inline-flex items-center gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
            >
              <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {isConnecting ? 'Menghubungkan Google Workspace...' : 'Sign in with Google — Hubungkan Workspace'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('whatsapp')}
              className="px-4 py-3 rounded-xl border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Buka WhatsApp Studio Langsung</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Token akses hanya disimpan di memori sesi aktif browser dan tidak pernah ditulis ke penyimpanan lokal. Setiap perubahan data di Drive, Sheets, Docs, Slides, Calendar, atau pengiriman email/WhatsApp selalu meminta konfirmasi Anda.
          </p>
        </div>
      )}

      {/* SECTION 1: GOOGLE SHEETS & GOOGLE DRIVE */}
      {!isGoogleAuthRequiredSection && section === 'sheets_drive' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Master Spreadsheet Card */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                    Google Spreadsheet Master
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Mencatat 3 tab: Proyek &amp; Pesanan, Data Klien, dan Rekap Keuangan.
                  </p>
                </div>
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500">Status Target</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {workspaceConfig?.spreadsheetId ? 'Terhubung & Siap' : 'Belum dibuat otomatis'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500">Cakupan Data Siap Sinkron</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {adminProjects.length} proyek · {registeredClients.length} klien
                  </span>
                </div>
                {workspaceConfig?.spreadsheetUrl && (
                  <div className="pt-1">
                    <a
                      href={safeExternalUrl(workspaceConfig.spreadsheetUrl) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                    >
                      <span>Buka Google Spreadsheet Studio</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                {!workspaceConfig?.spreadsheetId && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={requestEnsureWorkspaceResources}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-500 cursor-pointer disabled:opacity-60"
                  >
                    Siapkan Folder Drive &amp; Spreadsheet
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={requestSyncToSheets}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync_sheets' ? 'animate-spin' : ''}`} />
                  <span>{busyAction === 'sync_sheets' ? 'Menyinkronkan...' : 'Sinkronkan Data ke Spreadsheet'}</span>
                </button>
              </div>
            </div>

            {/* Google Drive Archive Card */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                    Arsip Dokumen Google Drive
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Unggah PDF Kontrak, Invoice, Kuitansi, Data Pemesanan, atau Rekap Studio ke Drive.
                  </p>
                </div>
                <FolderOpen className="w-5 h-5 text-indigo-600 shrink-0" />
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Folder Tujuan</span>
                  {workspaceConfig?.driveFolderUrl ? (
                    <a
                      href={safeExternalUrl(workspaceConfig.driveFolderUrl) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <span>{workspaceConfig.driveFolderName || 'PrangArt Lab Studio'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-600 dark:text-slate-300 font-semibold">Dibuat otomatis saat unggah</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <select
                    value={selectedArchiveProjectId}
                    onChange={(e) => setSelectedArchiveProjectId(e.target.value)}
                    className={inputCls}
                    aria-label="Pilih proyek untuk diarsipkan"
                  >
                    {adminProjects.length === 0 && <option value="">Belum ada proyek</option>}
                    {adminProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.judul} ({p.id})
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedArchiveDocKind}
                    onChange={(e) => setSelectedArchiveDocKind(e.target.value as 'order_data' | StudioPdfDocKind)}
                    className={inputCls}
                    aria-label="Pilih jenis dokumen PDF"
                  >
                    <option value="order_data">Data Pemesanan (.pdf)</option>
                    <option value="contract">SPK Kontrak (.pdf)</option>
                    <option value="invoice_dp">Invoice DP 50% (.pdf)</option>
                    <option value="invoice_final">Invoice Pelunasan (.pdf)</option>
                    <option value="receipt_dp">Kuitansi DP 50% (.pdf)</option>
                    <option value="receipt_final">Kuitansi Lunas 100% (.pdf)</option>
                    <option value="brief">Kartu Brief (.pdf)</option>
                  </select>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busyAction !== null || adminProjects.length === 0}
                    onClick={requestArchiveProjectDoc}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <HardDriveUpload className="w-3.5 h-3.5" />
                    <span>Arsipkan PDF Proyek</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={requestArchiveMasterRecapPdf}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-500 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <HardDriveUpload className="w-3.5 h-3.5" />
                    <span>Arsipkan Buku Rekap (.pdf)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Drive Folder File Listing */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Isi Folder Google Drive PrangArt Lab
                </h3>
                <p className="text-xs text-slate-500">
                  Daftar file Spreadsheet, Google Docs, Google Slides, dan arsip PDF di folder studio.
                </p>
              </div>
              {workspaceConfig?.driveFolderId && (
                <button
                  type="button"
                  disabled={loadingDrive}
                  onClick={() => void loadDriveFiles()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                  <span>Segarkan</span>
                </button>
              )}
            </div>

            {!workspaceConfig?.driveFolderId ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Folder Google Drive studio belum disiapkan. Tekan tombol "Siapkan Folder Drive &amp; Spreadsheet" di atas untuk memulai.
              </div>
            ) : loadingDrive ? (
              <div className="p-8 text-center text-xs text-slate-500">Memuat daftar file Google Drive...</div>
            ) : driveFiles.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada file arsip di folder ini. Unggah Buku Rekap, PDF proyek, Google Docs, atau Google Slides.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Nama File</th>
                      <th className="px-6 py-3 font-semibold">Jenis</th>
                      <th className="px-6 py-3 font-semibold">Diperbarui</th>
                      <th className="px-6 py-3 font-semibold text-right">Tautan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {driveFiles.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-6 py-3 font-semibold text-slate-900 dark:text-slate-100">{f.name}</td>
                        <td className="px-6 py-3 text-slate-500">{renderDriveFileType(f.mimeType)}</td>
                        <td className="px-6 py-3 font-mono text-slate-500 tabular-nums">
                          {f.modifiedTime ? formatDateTimeID(f.modifiedTime) : '-'}
                        </td>
                        <td className="px-6 py-3 text-right">
                          {f.webViewLink && (
                            <a
                              href={safeExternalUrl(f.webViewLink) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <span>Buka</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: GOOGLE DOCS & GOOGLE SLIDES */}
      {!isGoogleAuthRequiredSection && section === 'docs_slides' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Separated Brief & SPK Creators, Appender, and Slides */}
          <div className="lg:col-span-5 space-y-6">
            {/* Project Google Docs Card */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                    Google Docs Brief &amp; SPK Terpisah
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Naskah Brief Produksi dan SPK Kontrak Karya disimpan pada dua dokumen Google Docs terpisah per proyek.
                  </p>
                </div>
                <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Pilih Proyek</label>
                  <select
                    value={docProjectId}
                    onChange={(e) => setDocProjectId(e.target.value)}
                    className={inputCls}
                  >
                    {adminProjects.length === 0 && <option value="">Belum ada proyek</option>}
                    {adminProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.judul} — {p.clientName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Slot 1: Brief Produksi */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      1. Naskah Brief Produksi
                    </span>
                    <span className={`font-mono text-[11px] font-semibold ${linkedBriefDoc ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {linkedBriefDoc ? 'Tersedia' : 'Belum Dibuat'}
                    </span>
                  </div>

                  {linkedBriefDoc ? (
                    <>
                      <div className="text-slate-600 dark:text-slate-400 truncate">{linkedBriefDoc.title}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={loadingPreview}
                          onClick={() => void handlePreviewGoogleDoc(linkedBriefDoc.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
                        >
                          Pratinjau
                        </button>
                        <a
                          href={safeExternalUrl(linkedBriefDoc.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline"
                        >
                          <span>Buka Brief</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(linkedBriefDoc.url).catch(() => {});
                            showToast('Tautan Disalin', 'Link Google Docs Brief disalin ke clipboard.', 'success');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            jumpToWhatsAppWithShareLink('Naskah Brief Produksi (Google Docs)', linkedBriefDoc.url, selectedDocProject?.id)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WA</span>
                        </button>
                      </div>
                    </>
                  ) : null}

                  <button
                    type="button"
                    disabled={busyAction !== null || !selectedDocProject}
                    onClick={() => requestCreateGoogleDoc('brief')}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                      linkedBriefDoc
                        ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-500'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'create_doc_brief'
                        ? 'Membuat Brief...'
                        : linkedBriefDoc
                        ? 'Buat Versi Baru Brief Produksi'
                        : 'Buat Dokumen Brief Produksi'}
                    </span>
                  </button>
                </div>

                {/* Slot 2: SPK Kontrak Karya */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      2. SPK Kontrak Karya Resmi
                    </span>
                    <span className={`font-mono text-[11px] font-semibold ${linkedContractDoc ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {linkedContractDoc ? 'Tersedia' : 'Belum Dibuat'}
                    </span>
                  </div>

                  {linkedContractDoc ? (
                    <>
                      <div className="text-slate-600 dark:text-slate-400 truncate">{linkedContractDoc.title}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={loadingPreview}
                          onClick={() => void handlePreviewGoogleDoc(linkedContractDoc.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
                        >
                          Pratinjau
                        </button>
                        <a
                          href={safeExternalUrl(linkedContractDoc.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline"
                        >
                          <span>Buka SPK</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(linkedContractDoc.url).catch(() => {});
                            showToast('Tautan Disalin', 'Link Google Docs SPK disalin ke clipboard.', 'success');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            jumpToWhatsAppWithShareLink('Surat Perjanjian / SPK (Google Docs)', linkedContractDoc.url, selectedDocProject?.id)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WA</span>
                        </button>
                      </div>
                    </>
                  ) : null}

                  <button
                    type="button"
                    disabled={busyAction !== null || !selectedDocProject}
                    onClick={() => requestCreateGoogleDoc('contract')}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                      linkedContractDoc
                        ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-500'
                        : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900'
                    }`}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'create_doc_contract'
                        ? 'Membuat SPK...'
                        : linkedContractDoc
                        ? 'Buat Versi Baru SPK Kontrak'
                        : 'Buat Dokumen SPK Kontrak'}
                    </span>
                  </button>
                </div>

                {(linkedBriefDoc || linkedContractDoc) && (
                  <form onSubmit={requestAppendToGoogleDoc} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Tambahkan Catatan ke Google Docs
                      </span>
                      {linkedBriefDoc && linkedContractDoc && (
                        <select
                          value={appendTargetKind}
                          onChange={(e) => setAppendTargetKind(e.target.value as 'brief' | 'contract')}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="brief">Target: Brief</option>
                          <option value="contract">Target: SPK</option>
                        </select>
                      )}
                    </div>
                    <input
                      value={appendHeading}
                      onChange={(e) => setAppendHeading(e.target.value)}
                      className={inputCls}
                      placeholder="Judul bagian tambahan..."
                    />
                    <textarea
                      rows={2}
                      value={appendBody}
                      onChange={(e) => setAppendBody(e.target.value)}
                      className={inputCls}
                      placeholder="Tulis catatan revisi atau pembaruan progres untuk ditambahkan..."
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Tambahkan ke Akhir {appendTargetDoc?.kind === 'contract' ? 'SPK' : 'Brief'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Google Slides Creator Card */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                    Google Slides Presentasi Studio
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Buat dek presentasi konsep per proyek maupun dek profil &amp; katalog PrangArt Lab.
                  </p>
                </div>
                <Presentation className="w-5 h-5 text-amber-600 shrink-0" />
              </div>

              <div className="space-y-3 text-xs">
                <button
                  type="button"
                  disabled={busyAction !== null || !selectedDocProject}
                  onClick={requestCreateProjectSlides}
                  className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Presentation className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'create_proj_slides'
                      ? 'Menyusun Deck Proyek...'
                      : `Buat Deck Konsep Karya (${selectedDocProject?.judul.slice(0, 20) || 'Proyek'})`}
                  </span>
                </button>

                {linkedProjectSlide && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {linkedProjectSlide.title}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={loadingPreview}
                        onClick={() => void handlePreviewGoogleSlides(linkedProjectSlide.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold cursor-pointer"
                      >
                        Pratinjau
                      </button>
                      <a
                        href={safeExternalUrl(linkedProjectSlide.url) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 font-semibold inline-flex items-center gap-1 hover:underline"
                      >
                        <span>Buka Slides</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(linkedProjectSlide.url).catch(() => {});
                          showToast('Link Slides Disalin', 'Tautan Google Slides disalin ke clipboard.', 'success');
                        }}
                        className="text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                      >
                        Salin
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          jumpToWhatsAppWithShareLink(
                            'Google Slides Konsep Karya',
                            linkedProjectSlide.url,
                            selectedDocProject?.id
                          )
                        }
                        className="text-emerald-700 dark:text-emerald-400 font-semibold cursor-pointer"
                      >
                        Kirim WA
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={requestCreateStudioPortfolioSlides}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-500 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Presentation className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {busyAction === 'create_studio_slides'
                        ? 'Menyusun Deck Studio...'
                        : 'Buat Deck Profil & Katalog Studio'}
                    </span>
                  </button>

                  {workspaceConfig?.studioPortfolioDeckId && workspaceConfig.studioPortfolioDeckUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        disabled={loadingPreview}
                        onClick={() => void handlePreviewGoogleSlides(workspaceConfig.studioPortfolioDeckId!)}
                        className="text-slate-700 dark:text-slate-300 font-semibold hover:underline cursor-pointer"
                      >
                        Pratinjau Deck Studio Terbaru
                      </button>
                      <div className="flex items-center gap-3">
                        <a
                          href={safeExternalUrl(workspaceConfig.studioPortfolioDeckUrl) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 dark:text-indigo-400 font-semibold inline-flex items-center gap-1 hover:underline"
                        >
                          <span>Buka di Google Slides</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            jumpToWhatsAppWithShareLink(
                              'Presentasi Profil & Katalog Studio',
                              workspaceConfig.studioPortfolioDeckUrl!
                            )
                          }
                          className="text-emerald-700 dark:text-emerald-400 font-semibold cursor-pointer"
                        >
                          Bagikan WA
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Reader / Slide Outline Preview */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Pratinjau Dokumen Google Docs &amp; Slide Presentasi
                </h3>
                <p className="text-xs text-slate-500">
                  Inspeksi isi naskah Google Docs atau susunan slide Google Slides secara langsung.
                </p>
              </div>
              {(docPreview || slidesPreview) && (
                <a
                  href={safeExternalUrl(docPreview?.url || slidesPreview?.url) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline"
                >
                  <span>Buka Editor Penuh</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {loadingPreview ? (
              <div className="p-10 text-center text-xs text-slate-500">Memuat isi dari Google Docs / Slides...</div>
            ) : docPreview ? (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                      GOOGLE DOCS
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-slate-100">{docPreview.title}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePreviewGoogleDoc(docPreview.documentId)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Muat Ulang</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200 leading-relaxed rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5 max-h-[540px] overflow-y-auto">
                  {docPreview.bodyText || '(Dokumen kosong)'}
                </pre>
              </div>
            ) : slidesPreview ? (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                      GOOGLE SLIDES · {slidesPreview.slides.length} SLIDE
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-slate-100">{slidesPreview.title}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePreviewGoogleSlides(slidesPreview.presentationId)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Muat Ulang</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 max-h-[540px] overflow-y-auto">
                  {slidesPreview.slides.map((s) => (
                    <div
                      key={s.objectId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-1.5"
                    >
                      <div className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        Slide {s.index}
                      </div>
                      {s.texts.length === 0 ? (
                        <p className="text-xs text-slate-500">(Slide kosong)</p>
                      ) : (
                        s.texts.map((line, i) => (
                          <div
                            key={i}
                            className={`whitespace-pre-line text-xs ${
                              i === 1
                                ? 'font-display font-bold text-slate-950 dark:text-slate-100 text-sm'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {line}
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-10 text-center space-y-2 text-xs text-slate-500">
                <p>
                  Buat atau pilih Google Doc / Google Slides dari panel kiri untuk meninjau naskah dan slide secara langsung di sini.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: GOOGLE CALENDAR (DEADLINE & CONSULTATIONS) */}
      {!isGoogleAuthRequiredSection && section === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Consultation Scheduler + Deadline Sync */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={requestCreateConsultation}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                  Jadwalkan Sesi Konsultasi Klien
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambahkan jadwal konsultasi ke Google Calendar dan kirim undangan kalender opsional ke klien.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Isi Otomatis dari Proyek (Opsional)
                  </label>
                  <select
                    value={consultProjectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setConsultProjectId(id);
                      const proj = adminProjects.find((p) => p.id === id);
                      if (proj) {
                        setConsultTitle(`Konsultasi Karya: ${proj.judul}`);
                        setConsultClientName(proj.clientName);
                        setConsultClientEmail(proj.contactEmail || proj.clientEmail || '');
                        setConsultClientWa(proj.clientWa || '');
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="">— Pilih proyek atau isi manual —</option>
                    {adminProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.judul} — {p.clientName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Judul Sesi *</label>
                  <input
                    required
                    value={consultTitle}
                    onChange={(e) => setConsultTitle(e.target.value)}
                    className={inputCls}
                    placeholder="Contoh: Review Konsep Musik Tari Kreasi"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Klien *</label>
                    <input
                      required
                      value={consultClientName}
                      onChange={(e) => setConsultClientName(e.target.value)}
                      className={inputCls}
                      placeholder="Nama klien / sanggar"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Klien</label>
                    <input
                      type="email"
                      value={consultClientEmail}
                      onChange={(e) => setConsultClientEmail(e.target.value)}
                      className={inputCls}
                      placeholder="klien@email.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Tanggal *</label>
                    <input
                      type="date"
                      required
                      value={consultDate}
                      onChange={(e) => setConsultDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Jam (WITA) *</label>
                    <input
                      type="time"
                      required
                      value={consultTime}
                      onChange={(e) => setConsultTime(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Durasi</label>
                    <select
                      value={consultDuration}
                      onChange={(e) => setConsultDuration(Number(e.target.value))}
                      className={inputCls}
                    >
                      <option value={30}>30 mnt</option>
                      <option value={45}>45 mnt</option>
                      <option value={60}>60 mnt</option>
                      <option value={90}>90 mnt</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Catatan Agenda</label>
                  <textarea
                    rows={2}
                    value={consultNotes}
                    onChange={(e) => setConsultNotes(e.target.value)}
                    className={inputCls}
                    placeholder="Poin pembahasan tempo, instrumen, atau revisi..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consultInviteClient}
                      onChange={(e) => setConsultInviteClient(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Undang email klien ke event Google Calendar</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consultIncludeMeet}
                      onChange={(e) => setConsultIncludeMeet(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Buat tautan video conference Google Meet otomatis</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Tambahkan Jadwal Konsultasi
                </button>
              </div>
            </form>

            {/* Deadline Produksi Proyek */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Sinkron Deadline Produksi ({projectsWithDeadline.length})
                </h3>
                {projectsWithDeadline.length > 0 && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={requestBatchSyncDeadlines}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {busyAction === 'cal_batch' ? 'Menyinkronkan...' : 'Sinkron Semua'}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Proyek yang sudah memiliki Tanggal Finishing dapat disinkronkan satu per satu atau serentak ke Google Calendar.
              </p>

              {projectsWithDeadline.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Belum ada proyek dengan Tanggal Finishing. Tetapkan Tanggal Finishing di tab Proyek &amp; Bayar.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                  {projectsWithDeadline.map((p) => {
                    const alreadySynced = Boolean(workspaceConfig?.syncedEventIds?.[p.id]);
                    return (
                      <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{p.judul}</div>
                          <div className="text-slate-500 font-mono">
                            {formatDateShortID(p.finishingDate)} · {p.clientName}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => requestSyncProjectDeadline(p)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-indigo-500 text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          {alreadySynced ? 'Perbarui' : 'Kirim ke Calendar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Upcoming Calendar Events */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Agenda Google Calendar Studio
                </h3>
                <p className="text-xs text-slate-500">Menampilkan agenda 30 hari terakhir hingga mendatang.</p>
              </div>
              <button
                type="button"
                disabled={loadingCalendar}
                onClick={() => void loadCalendarEvents()}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCalendar ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>

            {loadingCalendar ? (
              <div className="p-8 text-center text-xs text-slate-500">Memuat jadwal Google Calendar...</div>
            ) : calendarEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada agenda mendatang di kalender utama Anda.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {calendarEvents.map((ev) => (
                  <div key={ev.id} className="px-6 py-4 flex items-start justify-between gap-4 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <div className="space-y-1 min-w-0">
                      <div className="font-semibold text-slate-950 dark:text-slate-100">
                        {ev.summary || '(Tanpa Judul)'}
                      </div>
                      <div className="font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {ev.start.dateTime ? formatDateTimeID(ev.start.dateTime) : `Sepanjang hari · ${ev.start.date || '-'}`}
                      </div>
                      {ev.hangoutLink && (
                        <a
                          href={safeExternalUrl(ev.hangoutLink) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Gabung Google Meet</span>
                        </a>
                      )}
                      {ev.description && (
                        <p className="text-slate-500 whitespace-pre-line line-clamp-3">{ev.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={safeExternalUrl(ev.htmlLink) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400"
                          title="Buka di Google Calendar"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => requestDeleteCalendarEvent(ev)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title="Hapus agenda"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: GMAIL INBOX, CONSUMER REPORTS & CLIENT NOTIFICATIONS */}
      {!isGoogleAuthRequiredSection && section === 'gmail' && (
        <div className="space-y-6">
          {/* Post-Order Consumer Email Report Dispatch Queue */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                  Antrean Laporan Konsumen Pasca-Pengisian Data &amp; Pesanan ({pendingOrderReportProjects.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kirim ringkasan data pesanan, tagihan DP 50%, spesifikasi karya, dan tautan Google Docs/Slides langsung ke email konsumen via Gmail.
                </p>
              </div>
              {pendingOrderReportProjects.length > 0 && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={requestSendBatchOrderReportsGmail}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'gmail_batch_reports'
                      ? 'Mengirim Laporan...'
                      : `Kirim Semua Laporan Baru (${Math.min(pendingOrderReportProjects.length, 10)})`}
                  </span>
                </button>
              )}
            </div>

            {pendingOrderReportProjects.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>Semua pesanan yang memiliki email klien valid telah menerima laporan pesanan via Gmail.</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                  Terkirim: {Object.keys(workspaceConfig?.sentOrderReportIds || {}).length} pesanan
                </span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                {pendingOrderReportProjects.slice(0, 8).map((proj) => (
                  <div key={proj.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-semibold text-slate-950 dark:text-slate-100 truncate">
                        {proj.judul} · <span className="font-mono text-indigo-600 dark:text-indigo-400">{proj.id}</span>
                      </div>
                      <div className="text-slate-500 truncate">
                        {proj.clientName} · {proj.contactEmail || proj.clientEmail} · {formatRupiah(proj.totalPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => requestSendSingleOrderReportGmail(proj)}
                      className="px-3.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-950 text-indigo-700 dark:text-indigo-300 hover:border-indigo-500 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Kirim Laporan Email</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Composer */}
            <form
              onSubmit={requestSendGmail}
              className="lg:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                  Kirim Notifikasi Email Klien
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih proyek untuk mengisi template otomatis, lalu konfirmasi sebelum dikirim melalui Gmail.
                </p>
              </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Proyek</label>
                  <select
                    value={emailProjectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setEmailProjectId(id);
                      const proj = adminProjects.find((p) => p.id === id);
                      if (proj) applyProjectToEmail(proj, emailTemplate);
                    }}
                    className={inputCls}
                  >
                    <option value="">— Pilih proyek —</option>
                    {adminProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.judul} ({p.clientName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Template Pesan</label>
                  <select
                    value={emailTemplate}
                    onChange={(e) => {
                      const nextTpl = e.target.value as 'invoice' | 'progress' | 'lunas' | 'konsultasi';
                      setEmailTemplate(nextTpl);
                      const proj = adminProjects.find((p) => p.id === emailProjectId);
                      if (proj) applyProjectToEmail(proj, nextTpl);
                    }}
                    className={inputCls}
                  >
                    <option value="invoice">Tagihan Invoice</option>
                    <option value="progress">Update Progres</option>
                    <option value="lunas">Lunas &amp; Master Siap</option>
                    <option value="konsultasi">Undangan Konsultasi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Kepada (Email) *</label>
                <input
                  type="email"
                  required
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className={inputCls}
                  placeholder="klien@email.com"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Subjek Email *</label>
                <input
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className={inputCls}
                  placeholder="[PrangArt Lab] Informasi Pesanan..."
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Isi Pesan *</label>
                <textarea
                  required
                  rows={8}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className={inputCls}
                  placeholder="Tulis isi email untuk klien..."
                />
              </div>

              <button
                type="submit"
                disabled={busyAction !== null}
                className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Pratinjau &amp; Kirim via Gmail</span>
              </button>
            </div>
          </form>

          {/* Right: Gmail Inbox Viewer */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                    Kotak Masuk Gmail ({accountEmail || 'Studio'})
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={loadingGmail}
                  onClick={() => void loadGmailInbox()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingGmail ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="search"
                  value={gmailSearch}
                  onChange={(e) => setGmailSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void loadGmailInbox(gmailSearch);
                    }
                  }}
                  placeholder="Cari email pengirim atau subjek (tekan Enter)..."
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => void loadGmailInbox(gmailSearch)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-indigo-500 cursor-pointer shrink-0"
                >
                  Cari
                </button>
              </div>
            </div>

            {selectedEmailDetail && (
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-950 dark:text-slate-100">
                      {selectedEmailDetail.subject}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Dari: {selectedEmailDetail.from} · {selectedEmailDetail.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEmailDetail(null)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label="Tutup pratinjau email"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                  {selectedEmailDetail.bodyText}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const emailMatch = selectedEmailDetail.from.match(/<([^>]+)>/);
                    setEmailTo((emailMatch?.[1] || selectedEmailDetail.from).trim());
                    setEmailSubject(
                      selectedEmailDetail.subject.startsWith('Re:')
                        ? selectedEmailDetail.subject
                        : `Re: ${selectedEmailDetail.subject}`
                    );
                    setEmailBody(`\n\n--- Membalas pesan dari ${selectedEmailDetail.from} ---\n`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Balas di Form Kiri
                </button>
              </div>
            )}

            {loadingGmail ? (
              <div className="p-8 text-center text-xs text-slate-500">Memuat kotak masuk Gmail...</div>
            ) : loadingEmailDetail ? (
              <div className="p-8 text-center text-xs text-slate-500">Membuka isi pesan email...</div>
            ) : gmailMessages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Tidak ada pesan ditemukan di kotak masuk untuk kata kunci ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
                {gmailMessages.map((msg) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => void handleReadEmail(msg)}
                    className="w-full text-left px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`truncate ${
                          msg.unread
                            ? 'font-bold text-slate-950 dark:text-white'
                            : 'font-semibold text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {msg.from}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{msg.date.slice(0, 22)}</span>
                    </div>
                    <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 truncate">
                      {msg.unread ? 'BARU · ' : ''}
                      {msg.subject}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{msg.snippet}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* SECTION 5: WHATSAPP STUDIO COORDINATION HUB */}
      {section === 'whatsapp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: WhatsApp Message Composer */}
          <form
            onSubmit={requestSendWhatsApp}
            className="lg:col-span-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                  Kirim Pesan WhatsApp ke Klien
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih proyek atau klien terdaftar untuk mengisi nomor WhatsApp &amp; template otomatis (termasuk tautan Docs/Slides).
                </p>
              </div>
              <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Dari Proyek</label>
                  <select
                    value={waProjectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setWaProjectId(id);
                      setWaClientKey('');
                      const proj = adminProjects.find((p) => p.id === id);
                      if (proj) applyProjectToWa(proj, waTemplate);
                    }}
                    className={inputCls}
                  >
                    <option value="">— Pilih proyek —</option>
                    {adminProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.judul} ({p.clientName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Atau Klien Terdaftar
                  </label>
                  <select
                    value={waClientKey}
                    onChange={(e) => {
                      const id = e.target.value;
                      setWaClientKey(id);
                      const cl = registeredClients.find((c) => c.id === id);
                      if (cl) {
                        setWaProjectId('');
                        setWaRecipientName(cl.name);
                        setWaPhoneInput(cl.wa || '');
                        setWaMessage(
                          `Halo ${cl.name}, admin PrangArt Lab Studio menghubungi Anda terkait rencana atau progres produksi musik bersama kami.`
                        );
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="">— Pilih akun klien —</option>
                    {registeredClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.wa || c.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Template Pesan Cepat</label>
                <select
                  value={waTemplate}
                  onChange={(e) => {
                    const nextTpl = e.target.value as WaTemplateKey;
                    setWaTemplate(nextTpl);
                    const proj = adminProjects.find((p) => p.id === waProjectId);
                    if (proj) applyProjectToWa(proj, nextTpl);
                  }}
                  className={inputCls}
                >
                  <option value="progress">Update Progres &amp; Tanggal Finishing</option>
                  <option value="dp">Tagihan DP 50% + Rekening</option>
                  <option value="pelunasan">Tagihan Pelunasan 50%</option>
                  <option value="share_links">Kirim Tautan Google Docs / Slides / Master</option>
                  <option value="konsultasi">Ajakan Jadwal Konsultasi</option>
                  <option value="followup">Follow-Up Klien</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Klien</label>
                  <input
                    value={waRecipientName}
                    onChange={(e) => setWaRecipientName(e.target.value)}
                    className={inputCls}
                    placeholder="Nama klien / sanggar"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor WhatsApp (08... atau 62...) *
                  </label>
                  <input
                    required
                    value={waPhoneInput}
                    onChange={(e) => setWaPhoneInput(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="081234567890"
                  />
                  {waPhoneInput.trim() && (
                    <span className="block text-[11px] font-mono mt-1 text-slate-500">
                      {normalizedClientWa ? `Format wa.me: +${normalizedClientWa}` : 'Minimal 8 digit angka valid'}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Isi Pesan WhatsApp *</label>
                <textarea
                  required
                  rows={7}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className={inputCls}
                  placeholder="Tulis pesan koordinasi WhatsApp untuk klien..."
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={!normalizedClientWa || !waMessage.trim()}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Pratinjau &amp; Buka WhatsApp</span>
                </button>
                <button
                  type="button"
                  disabled={!waMessage.trim()}
                  onClick={() => {
                    navigator.clipboard?.writeText(waMessage.trim()).catch(() => {});
                    showToast('Teks Disalin', 'Isi pesan WhatsApp disalin ke clipboard.', 'success');
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Teks</span>
                </button>
                {waDirectUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(waDirectUrl).catch(() => {});
                      showToast('Tautan Disalin', 'Link langsung wa.me berhasil disalin.', 'success');
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Link wa.me</span>
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Right: Studio Official WhatsApp & History */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                    Nomor WhatsApp Resmi PrangArt Lab
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    Dipakai otomatis pada tombol Konsultasi WhatsApp halaman utama dan Ruang Klien.
                  </p>
                </div>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {studioOfficialWa ? `+${studioOfficialWa}` : 'Belum Diatur'}
                </span>
              </div>

              {studioOfficialWa ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-slate-600 dark:text-slate-300 truncate">
                    https://wa.me/{studioOfficialWa}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`https://wa.me/${studioOfficialWa}`).catch(() => {});
                        showToast('Link Studio Disalin', 'Tautan WhatsApp resmi studio disalin ke clipboard.', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                    >
                      Salin Link
                    </button>
                    <a
                      href={`https://wa.me/${studioOfficialWa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <span>Tes Chat</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-amber-700 dark:text-amber-400">
                  Atur nomor WhatsApp resmi studio pada tab <strong>Konten &amp; Studio</strong> agar tombol konsultasi WhatsApp pengunjung aktif penuh.
                </p>
              )}
            </div>

            {/* Dispatch History */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800">
                <h3 className="text-sm font-display font-bold text-slate-950 dark:text-slate-100">
                  Riwayat Pesan WhatsApp Admin ({workspaceConfig?.whatsappLogs?.length || 0})
                </h3>
                <p className="text-xs text-slate-500">
                  Catatan tindak lanjut WhatsApp yang telah dibuka dari Admin PrangArt Lab.
                </p>
              </div>

              {!workspaceConfig?.whatsappLogs || workspaceConfig.whatsappLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Belum ada riwayat pengiriman WhatsApp tercatat. Gunakan form di sebelah kiri untuk menghubungi klien.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[440px] overflow-y-auto">
                  {workspaceConfig.whatsappLogs.map((log) => (
                    <div key={log.id} className="px-6 py-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-950 dark:text-slate-100">
                          {log.recipientName} <span className="font-mono text-emerald-600">+{log.phone}</span>
                        </strong>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                          {formatDateTimeID(log.sentAt)}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {log.templateLabel}
                        {log.projectId ? ` · ${log.projectId}` : ''}
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{log.preview}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY EXPLICIT CONFIRMATION MODAL FOR WORKSPACE MUTATIONS */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-xl shrink-0 ${
                  pendingConfirm.isDanger
                    ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-display font-bold text-slate-950 dark:text-slate-100">
                  {pendingConfirm.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {pendingConfirm.description}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {pendingConfirm.details.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                  pendingConfirm.isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {confirmRunning ? 'Memproses...' : pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
