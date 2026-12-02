import { formatDateShortID, formatRupiah, getProjectFinanceSummary } from './format';
import { buildMasterRecapPdfBlob } from './pdfExport';
import type {
  BatchSyncResult,
  CalendarEventItem,
  ClientUser,
  DriveFileItem,
  GmailDispatchLog,
  GmailMessageDetail,
  GmailMessageSummary,
  GoogleDocPreview,
  GoogleSlidesPreview,
  Project,
  ServiceCatalog,
  SiteContent,
  StudioSettings,
  WorkspaceDocRef,
  WorkspaceSlideRef,
  WorkspaceSyncConfig,
} from '../types';

export function resolveProjectDocs(
  config: WorkspaceSyncConfig | null | undefined,
  projectId: string
): { briefDoc: WorkspaceDocRef | null; contractDoc: WorkspaceDocRef | null } {
  const legacyDoc = config?.projectDocIds?.[projectId] || null;
  const briefDoc =
    config?.projectBriefDocs?.[projectId] || (legacyDoc?.kind === 'brief' ? legacyDoc : null);
  const contractDoc =
    config?.projectContractDocs?.[projectId] || (legacyDoc?.kind === 'contract' ? legacyDoc : null);
  return { briefDoc, contractDoc };
}

export class WorkspaceUnauthorizedError extends Error {
  constructor(message = 'Sesi izin Google Workspace berakhir. Silakan hubungkan kembali akun Google Anda.') {
    super(message);
    this.name = 'WorkspaceUnauthorizedError';
  }
}

async function workspaceFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init?.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    throw new WorkspaceUnauthorizedError();
  }

  if (res.status === 204) {
    return {} as T;
  }

  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const errObj = json as { error?: { message?: string; status?: string } | string };
    const detail =
      typeof errObj?.error === 'string'
        ? errObj.error
        : errObj?.error?.message || `Permintaan Google Workspace gagal (${res.status}).`;
    throw new Error(detail);
  }

  return json as T;
}

// ================= GOOGLE DRIVE & GOOGLE SHEETS =================

const DRIVE_FOLDER_NAME = 'PrangArt Lab Studio';
const SPREADSHEET_TITLE = 'PrangArt Lab — Database & Rekap Studio';

const SHEET_TABS = {
  projects: 'Proyek & Pesanan',
  clients: 'Data Klien',
  finance: 'Rekap Keuangan',
} as const;

async function checkDriveItemExists(accessToken: string, fileId: string): Promise<{ id: string; webViewLink?: string; trashed?: boolean } | null> {
  try {
    const data = await workspaceFetch<{ id: string; webViewLink?: string; trashed?: boolean }>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,webViewLink,trashed`,
      accessToken
    );
    if (data.trashed) return null;
    return data;
  } catch (err) {
    if (err instanceof WorkspaceUnauthorizedError) throw err;
    return null;
  }
}

export async function ensureStudioDriveAndSheet(
  accessToken: string,
  existing?: WorkspaceSyncConfig | null
): Promise<WorkspaceSyncConfig> {
  let driveFolderId = existing?.driveFolderId;
  let driveFolderUrl = existing?.driveFolderUrl;

  if (driveFolderId) {
    const check = await checkDriveItemExists(accessToken, driveFolderId);
    if (check) {
      driveFolderUrl = check.webViewLink || driveFolderUrl;
    } else {
      driveFolderId = undefined;
      driveFolderUrl = undefined;
    }
  }

  if (!driveFolderId) {
    const createdFolder = await workspaceFetch<{ id: string; webViewLink?: string }>(
      'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          name: DRIVE_FOLDER_NAME,
          mimeType: 'application/vnd.google-apps.folder',
        }),
      }
    );
    driveFolderId = createdFolder.id;
    driveFolderUrl = createdFolder.webViewLink || `https://drive.google.com/drive/folders/${createdFolder.id}`;
  }

  let spreadsheetId = existing?.spreadsheetId;
  let spreadsheetUrl = existing?.spreadsheetUrl;

  if (spreadsheetId) {
    const check = await checkDriveItemExists(accessToken, spreadsheetId);
    if (check) {
      spreadsheetUrl = check.webViewLink || spreadsheetUrl;
    } else {
      spreadsheetId = undefined;
      spreadsheetUrl = undefined;
    }
  }

  if (!spreadsheetId) {
    const createdSheet = await workspaceFetch<{
      spreadsheetId: string;
      spreadsheetUrl?: string;
    }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          title: SPREADSHEET_TITLE,
          locale: 'id_ID',
          timeZone: 'Asia/Makassar',
        },
        sheets: [
          { properties: { title: SHEET_TABS.projects, gridProperties: { frozenRowCount: 1 } } },
          { properties: { title: SHEET_TABS.clients, gridProperties: { frozenRowCount: 1 } } },
          { properties: { title: SHEET_TABS.finance, gridProperties: { frozenRowCount: 1 } } },
        ],
      }),
    });

    spreadsheetId = createdSheet.spreadsheetId;
    spreadsheetUrl =
      createdSheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${createdSheet.spreadsheetId}/edit`;

    // Move spreadsheet inside the studio Drive folder
    await moveDriveFileToFolder(accessToken, spreadsheetId, driveFolderId);
  }

  return {
    ...(existing || {}),
    driveFolderId,
    driveFolderUrl,
    driveFolderName: DRIVE_FOLDER_NAME,
    spreadsheetId,
    spreadsheetUrl,
    spreadsheetTitle: SPREADSHEET_TITLE,
    calendarId: existing?.calendarId || 'primary',
    updatedAt: new Date().toISOString(),
  };
}

async function ensureSheetTabsExist(
  accessToken: string,
  spreadsheetId: string
): Promise<Record<string, number>> {
  const meta = await workspaceFetch<{
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
    accessToken
  );

  const sheetMap: Record<string, number> = {};
  for (const s of meta.sheets || []) {
    if (s.properties?.title && typeof s.properties.sheetId === 'number') {
      sheetMap[s.properties.title] = s.properties.sheetId;
    }
  }

  const requests: { addSheet: { properties: { title: string; gridProperties: { frozenRowCount: number } } } }[] = [];
  for (const title of Object.values(SHEET_TABS)) {
    if (typeof sheetMap[title] !== 'number') {
      requests.push({
        addSheet: {
          properties: {
            title,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      });
    }
  }

  if (requests.length > 0) {
    const res = await workspaceFetch<{
      replies?: { addSheet?: { properties?: { sheetId?: number; title?: string } } }[];
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
    for (const r of res.replies || []) {
      const props = r.addSheet?.properties;
      if (props?.title && typeof props.sheetId === 'number') {
        sheetMap[props.title] = props.sheetId;
      }
    }
  }

  return sheetMap;
}

async function applyStudioSheetFormatting(
  accessToken: string,
  spreadsheetId: string,
  sheetMap: Record<string, number>,
  counts: { projectRows: number; clientRows: number; financeRows: number }
): Promise<void> {
  const requests: Record<string, unknown>[] = [];
  const headerBg = { red: 0.06, green: 0.09, blue: 0.16 };
  const subHeaderBg = { red: 0.2, green: 0.25, blue: 0.35 };
  const whiteText = { red: 1, green: 1, blue: 1 };
  const subtleStripe = { red: 0.97, green: 0.98, blue: 0.99 };

  const pushHeaderStyle = (sheetId: number, rowIndex: number, colCount: number, bg = headerBg) => {
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: rowIndex,
          endRowIndex: rowIndex + 1,
          startColumnIndex: 0,
          endColumnIndex: colCount,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: bg,
            textFormat: { foregroundColor: whiteText, bold: true, fontSize: 10 },
            verticalAlignment: 'MIDDLE',
            wrapStrategy: 'WRAP',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment,wrapStrategy)',
      },
    });
  };

  const pushAutoResize = (sheetId: number, colCount: number) => {
    requests.push({
      autoResizeDimensions: {
        dimensions: {
          sheetId,
          dimension: 'COLUMNS',
          startIndex: 0,
          endIndex: colCount,
        },
      },
    });
  };

  const projectsId = sheetMap[SHEET_TABS.projects];
  if (typeof projectsId === 'number') {
    const colCount = 23;
    requests.push({
      updateSheetProperties: {
        properties: { sheetId: projectsId, gridProperties: { frozenRowCount: 1 } },
        fields: 'gridProperties.frozenRowCount',
      },
    });
    pushHeaderStyle(projectsId, 0, colCount);
    if (counts.projectRows > 1) {
      requests.push({
        repeatCell: {
          range: {
            sheetId: projectsId,
            startRowIndex: 1,
            endRowIndex: counts.projectRows,
            startColumnIndex: 0,
            endColumnIndex: colCount,
          },
          cell: {
            userEnteredFormat: {
              verticalAlignment: 'TOP',
              wrapStrategy: 'WRAP',
            },
          },
          fields: 'userEnteredFormat(verticalAlignment,wrapStrategy)',
        },
      });
      // Currency formatting on cols L..O (11..14)
      requests.push({
        repeatCell: {
          range: {
            sheetId: projectsId,
            startRowIndex: 1,
            endRowIndex: counts.projectRows,
            startColumnIndex: 11,
            endColumnIndex: 15,
          },
          cell: {
            userEnteredFormat: {
              numberFormat: { type: 'CURRENCY', pattern: '"Rp "#,##0' },
              horizontalAlignment: 'RIGHT',
            },
          },
          fields: 'userEnteredFormat(numberFormat,horizontalAlignment)',
        },
      });
    }
    pushAutoResize(projectsId, colCount);
  }

  const clientsId = sheetMap[SHEET_TABS.clients];
  if (typeof clientsId === 'number') {
    const colCount = 6;
    requests.push({
      updateSheetProperties: {
        properties: { sheetId: clientsId, gridProperties: { frozenRowCount: 1 } },
        fields: 'gridProperties.frozenRowCount',
      },
    });
    pushHeaderStyle(clientsId, 0, colCount);
    if (counts.clientRows > 1) {
      requests.push({
        repeatCell: {
          range: {
            sheetId: clientsId,
            startRowIndex: 1,
            endRowIndex: counts.clientRows,
            startColumnIndex: 0,
            endColumnIndex: colCount,
          },
          cell: {
            userEnteredFormat: {
              verticalAlignment: 'TOP',
              wrapStrategy: 'WRAP',
            },
          },
          fields: 'userEnteredFormat(verticalAlignment,wrapStrategy)',
        },
      });
    }
    pushAutoResize(clientsId, colCount);
  }

  const financeId = sheetMap[SHEET_TABS.finance];
  if (typeof financeId === 'number') {
    const colCount = 7;
    pushHeaderStyle(financeId, 0, colCount, headerBg);
    requests.push({
      repeatCell: {
        range: {
          sheetId: financeId,
          startRowIndex: 1,
          endRowIndex: 6,
          startColumnIndex: 0,
          endColumnIndex: colCount,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: subtleStripe,
            wrapStrategy: 'WRAP',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,wrapStrategy)',
      },
    });
    // Currency format on summary rows 2..4 (Total Kontrak, Dana Masuk, Piutang)
    requests.push({
      repeatCell: {
        range: {
          sheetId: financeId,
          startRowIndex: 2,
          endRowIndex: 5,
          startColumnIndex: 1,
          endColumnIndex: 2,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'CURRENCY', pattern: '"Rp "#,##0' },
            textFormat: { bold: true },
          },
        },
        fields: 'userEnteredFormat(numberFormat,textFormat)',
      },
    });
    // Detail ledger header row at index 7
    pushHeaderStyle(financeId, 7, colCount, subHeaderBg);
    if (counts.financeRows > 8) {
      requests.push({
        repeatCell: {
          range: {
            sheetId: financeId,
            startRowIndex: 8,
            endRowIndex: counts.financeRows,
            startColumnIndex: 4,
            endColumnIndex: 5,
          },
          cell: {
            userEnteredFormat: {
              numberFormat: { type: 'CURRENCY', pattern: '"Rp "#,##0' },
              horizontalAlignment: 'RIGHT',
            },
          },
          fields: 'userEnteredFormat(numberFormat,horizontalAlignment)',
        },
      });
    }
    pushAutoResize(financeId, colCount);
  }

  if (requests.length > 0) {
    try {
      await workspaceFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ requests }),
        }
      );
    } catch (formatErr) {
      if (formatErr instanceof WorkspaceUnauthorizedError) throw formatErr;
      console.warn('Warning applying sheet auto-formatting:', formatErr);
    }
  }
}

export async function syncStudioDataToSheets(
  accessToken: string,
  spreadsheetId: string,
  projects: Project[],
  clients: ClientUser[],
  workspaceConfig?: WorkspaceSyncConfig | null
): Promise<{ syncedProjects: number; syncedClients: number; syncedAt: string }> {
  const sheetMap = await ensureSheetTabsExist(accessToken, spreadsheetId);

  const projectRows: (string | number)[][] = [
    [
      'ID Proyek',
      'Tanggal Pesan',
      'Judul Karya',
      'Layanan',
      'Paket',
      'Durasi',
      'Nama Klien',
      'Email Klien',
      'WhatsApp Klien',
      'Status Produksi',
      'Tanggal Finishing',
      'Total Kontrak (IDR)',
      'DP 50% (IDR)',
      'Dana Masuk (IDR)',
      'Sisa Tagihan (IDR)',
      'Tahap Pembayaran',
      'Status DP',
      'Status Pelunasan',
      'Link Docs Brief',
      'Link Docs SPK',
      'Link Google Slides',
      'Tautan Master File',
      'Catatan Finishing',
    ],
  ];

  for (const p of projects) {
    const fin = getProjectFinanceSummary(p);
    const { briefDoc, contractDoc } = resolveProjectDocs(workspaceConfig, p.id);
    const slideDoc = workspaceConfig?.projectSlideIds?.[p.id];
    projectRows.push([
      p.id,
      p.createdAt.slice(0, 10),
      p.judul,
      p.serviceLineLabel,
      p.packageName,
      p.durasi,
      p.clientName,
      p.contactEmail || p.clientEmail,
      p.clientWa || '-',
      p.productionStatus,
      p.finishingDate || '-',
      fin.totalPrice,
      fin.dpAmount,
      fin.verifiedPaidAmount,
      fin.outstandingAmount,
      p.paymentStage,
      p.dpStatus,
      p.finalPaymentStatus,
      briefDoc?.url || '-',
      contractDoc?.url || '-',
      slideDoc?.url || '-',
      p.masterFileUrl || '-',
      p.finishingNotes || '-',
    ]);
  }

  const clientRows: (string | number)[][] = [
    ['UID / ID Klien', 'Nama Lengkap / Sanggar', 'Email', 'WhatsApp', 'Jumlah Proyek', 'Terdaftar Pada'],
  ];

  for (const c of clients) {
    const projectCount = projects.filter(
      (p) => (c.uid && p.clientId === c.uid) || p.clientEmail.toLowerCase() === c.email.toLowerCase()
    ).length;
    clientRows.push([
      c.uid || c.id,
      c.name,
      c.email,
      c.wa || '-',
      projectCount,
      c.createdAt ? c.createdAt.slice(0, 19).replace('T', ' ') : '-',
    ]);
  }

  let totalContract = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;
  for (const p of projects) {
    const fin = getProjectFinanceSummary(p);
    totalContract += fin.totalPrice;
    totalCollected += fin.verifiedPaidAmount;
    totalOutstanding += fin.outstandingAmount;
  }

  const syncedAt = new Date().toISOString();
  const financeRows: (string | number)[][] = [
    ['Ringkasan Keuangan Studio PrangArt Lab', 'Nilai', 'Keterangan', '', '', '', ''],
    ['Total Proyek Tercatat', projects.length, 'Semua pesanan tersinkron dari Firestore', '', '', '', ''],
    ['Total Nilai Kontrak (IDR)', totalContract, 'Akumulasi nilai kontrak proyek', '', '', '', ''],
    ['Total Dana Masuk Terverifikasi (IDR)', totalCollected, 'DP dan pelunasan yang telah diverifikasi Admin', '', '', '', ''],
    ['Total Sisa Piutang (IDR)', totalOutstanding, 'Sisa tagihan aktif klien', '', '', '', ''],
    ['Waktu Sinkronisasi Terakhir', syncedAt, 'UTC ISO Timestamp', '', '', '', ''],
    ['', '', '', '', '', '', ''],
    ['ID Proyek', 'Judul Karya', 'Klien', 'Tahap Transfer', 'Nominal (IDR)', 'Metode / Pengirim', 'Tanggal Transfer'],
  ];

  for (const p of projects) {
    if (p.paymentConfirmations.length === 0) {
      financeRows.push([
        p.id,
        p.judul,
        p.clientName,
        p.paymentStage,
        p.totalPrice,
        'Belum ada bukti transfer',
        '-',
      ]);
      continue;
    }
    for (const conf of p.paymentConfirmations) {
      financeRows.push([
        p.id,
        p.judul,
        p.clientName,
        conf.stage === 'DP_50' ? 'DP 50%' : 'Pelunasan 50%',
        conf.amount,
        `${conf.bankMethod} · ${conf.senderName}`,
        conf.transferDate,
      ]);
    }
  }

  // Clear all 3 tabs first so stale rows never linger
  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `'${SHEET_TABS.projects}'!A:Z`,
          `'${SHEET_TABS.clients}'!A:Z`,
          `'${SHEET_TABS.finance}'!A:Z`,
        ],
      }),
    }
  );

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'${SHEET_TABS.projects}'!A1`, values: projectRows },
          { range: `'${SHEET_TABS.clients}'!A1`, values: clientRows },
          { range: `'${SHEET_TABS.finance}'!A1`, values: financeRows },
        ],
      }),
    }
  );

  await applyStudioSheetFormatting(accessToken, spreadsheetId, sheetMap, {
    projectRows: projectRows.length,
    clientRows: clientRows.length,
    financeRows: financeRows.length,
  });

  return {
    syncedProjects: projects.length,
    syncedClients: clients.length,
    syncedAt,
  };
}

export async function listStudioDriveFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const safeFolderId = folderId.replace(/'/g, '');
  const params = new URLSearchParams({
    q: `'${safeFolderId}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '40',
  });

  const res = await workspaceFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return res.files || [];
}

export async function uploadPdfToDrive(
  accessToken: string,
  folderId: string,
  fileName: string,
  pdfBlob: Blob
): Promise<DriveFileItem> {
  const safeFolderId = folderId.replace(/'/g, '');
  const escapedFileName = fileName.replace(/'/g, "\\'");
  const searchParams = new URLSearchParams({
    q: `name = '${escapedFileName}' and '${safeFolderId}' in parents and trashed = false`,
    fields: 'files(id,name)',
    pageSize: '1',
  });

  const existing = await workspaceFetch<{ files?: { id: string; name: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
    accessToken
  );
  const existingId = existing.files?.[0]?.id;

  const boundary = `prangart_boundary_${Date.now()}`;
  const metadata = existingId
    ? { name: fileName, mimeType: 'application/pdf' }
    : { name: fileName, mimeType: 'application/pdf', parents: [folderId] };

  const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
  const headerPart = new TextEncoder().encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`
  );
  const footerPart = new TextEncoder().encode(`\r\n--${boundary}--`);

  const multipartBody = new Uint8Array(headerPart.length + pdfBytes.length + footerPart.length);
  multipartBody.set(headerPart, 0);
  multipartBody.set(pdfBytes, headerPart.length);
  multipartBody.set(footerPart, headerPart.length + pdfBytes.length);

  const uploadUrl = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingId
      )}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink';

  return workspaceFetch<DriveFileItem>(uploadUrl, accessToken, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });
}

// ================= GOOGLE CALENDAR =================

export async function listCalendarEvents(
  accessToken: string,
  calendarId = 'primary'
): Promise<CalendarEventItem[]> {
  const timeMin = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    timeMin,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  });

  const res = await workspaceFetch<{ items?: CalendarEventItem[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    accessToken
  );

  return res.items || [];
}

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

export async function upsertProjectDeadlineEvent(
  accessToken: string,
  project: Project,
  existingEventId?: string,
  calendarId = 'primary'
): Promise<CalendarEventItem> {
  if (!project.finishingDate) {
    throw new Error('Proyek belum memiliki tanggal finishing (finishingDate).');
  }

  const endDate = addDaysToYmd(project.finishingDate, 1);
  const body = {
    summary: `[Deadline PrangArt Lab] ${project.judul}`,
    description: [
      `ID Proyek: ${project.id}`,
      `Layanan: ${project.serviceLineLabel} · ${project.packageName} (${project.durasi})`,
      `Klien: ${project.clientName} (${project.contactEmail} / WA: ${project.clientWa || '-'})`,
      `Status Produksi: ${project.productionStatus}`,
      project.finishingNotes ? `Catatan Finishing: ${project.finishingNotes}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: { date: project.finishingDate },
    end: { date: endDate },
  };

  if (existingEventId) {
    try {
      return await workspaceFetch<CalendarEventItem>(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events/${encodeURIComponent(existingEventId)}`,
        accessToken,
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        }
      );
    } catch (err) {
      if (err instanceof WorkspaceUnauthorizedError) throw err;
      // If event was deleted in Calendar UI, fall back to creating a new one
    }
  }

  return workspaceFetch<CalendarEventItem>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function createConsultationCalendarEvent(
  accessToken: string,
  payload: {
    title: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    clientName: string;
    clientEmail?: string;
    clientWa?: string;
    notes?: string;
    inviteClient?: boolean;
    includeGoogleMeet?: boolean;
  },
  calendarId = 'primary'
): Promise<CalendarEventItem> {
  const startLocal = `${payload.date}T${payload.startTime}:00+08:00`;
  const startMs = Date.parse(startLocal);
  if (Number.isNaN(startMs)) {
    throw new Error('Format tanggal atau jam konsultasi tidak valid.');
  }
  const endDate = new Date(startMs + Math.max(15, payload.durationMinutes) * 60 * 1000);
  // Format end in +08:00 WITA so Calendar displays studio timezone consistently
  const endWita = new Date(endDate.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 19) + '+08:00';

  const attendees =
    payload.inviteClient && payload.clientEmail && payload.clientEmail.includes('@')
      ? [{ email: payload.clientEmail.trim(), displayName: payload.clientName }]
      : undefined;

  const query = payload.includeGoogleMeet ? '?conferenceDataVersion=1' : '';
  const conferenceData = payload.includeGoogleMeet
    ? {
        createRequest: {
          requestId: `pal-meet-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      }
    : undefined;

  return workspaceFetch<CalendarEventItem>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events${query}`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: `[Konsultasi PrangArt Lab] ${payload.title}`,
        description: [
          `Klien: ${payload.clientName}`,
          payload.clientEmail ? `Email: ${payload.clientEmail}` : '',
          payload.clientWa ? `WhatsApp: ${payload.clientWa}` : '',
          payload.notes ? `Agenda: ${payload.notes}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        start: { dateTime: startLocal, timeZone: 'Asia/Makassar' },
        end: { dateTime: endWita, timeZone: 'Asia/Makassar' },
        ...(attendees ? { attendees } : {}),
        ...(conferenceData ? { conferenceData } : {}),
      }),
    }
  );
}

export async function batchSyncAllDeadlinesToCalendar(
  accessToken: string,
  projects: Project[],
  existingEventIds: Record<string, string> = {},
  calendarId = 'primary'
): Promise<{ syncedEventIds: Record<string, string>; syncedCount: number }> {
  const nextIds: Record<string, string> = { ...existingEventIds };
  let syncedCount = 0;
  for (const p of projects) {
    if (!p.finishingDate?.trim()) continue;
    const ev = await upsertProjectDeadlineEvent(accessToken, p, nextIds[p.id], calendarId);
    nextIds[p.id] = ev.id;
    syncedCount += 1;
  }
  return { syncedEventIds: nextIds, syncedCount };
}

export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string,
  calendarId = 'primary'
): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events/${encodeURIComponent(eventId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ================= GMAIL =================

interface RawGmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: RawGmailPart[];
}

interface RawGmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  payload?: {
    mimeType?: string;
    headers?: { name: string; value: string }[];
    body?: { data?: string };
    parts?: RawGmailPart[];
  };
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractHeader(headers: { name: string; value: string }[] | undefined, target: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === target.toLowerCase());
  return match?.value || '';
}

function extractPlainBodyFromPayload(payload?: RawGmailMessage['payload']): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data);
  }
  const stack: RawGmailPart[] = [...(payload.parts || [])];
  let htmlFallback = '';
  while (stack.length > 0) {
    const part = stack.shift()!;
    if (part.mimeType === 'text/plain' && part.body?.data) {
      return decodeBase64UrlUtf8(part.body.data);
    }
    if (part.mimeType === 'text/html' && part.body?.data && !htmlFallback) {
      htmlFallback = decodeBase64UrlUtf8(part.body.data)
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (part.parts?.length) {
      stack.push(...part.parts);
    }
  }
  if (htmlFallback) return htmlFallback;
  if (payload.body?.data) return decodeBase64UrlUtf8(payload.body.data);
  return '';
}

export async function listGmailMessages(
  accessToken: string,
  maxResults = 15,
  queryStr = ''
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
    labelIds: 'INBOX',
  });
  if (queryStr.trim()) {
    params.set('q', queryStr.trim());
  }

  const listRes = await workspaceFetch<{ messages?: { id: string; threadId: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    accessToken
  );

  const ids = (listRes.messages || []).slice(0, maxResults);
  if (ids.length === 0) return [];

  const details = await Promise.all(
    ids.map((item) =>
      workspaceFetch<RawGmailMessage>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          item.id
        )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
        accessToken
      )
    )
  );

  return details.map((m) => ({
    id: m.id,
    threadId: m.threadId,
    subject: extractHeader(m.payload?.headers, 'Subject') || '(Tanpa Subjek)',
    from: extractHeader(m.payload?.headers, 'From') || '-',
    to: extractHeader(m.payload?.headers, 'To') || '-',
    date: extractHeader(m.payload?.headers, 'Date') || '-',
    snippet: m.snippet || '',
    unread: Boolean(m.labelIds?.includes('UNREAD')),
  }));
}

export async function getGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const raw = await workspaceFetch<RawGmailMessage>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
    accessToken
  );

  const bodyText = extractPlainBodyFromPayload(raw.payload) || raw.snippet || '';
  return {
    id: raw.id,
    threadId: raw.threadId,
    subject: extractHeader(raw.payload?.headers, 'Subject') || '(Tanpa Subjek)',
    from: extractHeader(raw.payload?.headers, 'From') || '-',
    to: extractHeader(raw.payload?.headers, 'To') || '-',
    date: extractHeader(raw.payload?.headers, 'Date') || '-',
    snippet: raw.snippet || '',
    unread: Boolean(raw.labelIds?.includes('UNREAD')),
    bodyText,
  };
}

function encodeRfc2047Subject(subject: string): string {
  // Encode UTF-8 subject cleanly for non-ASCII characters
  if (/^[\x20-\x7E]*$/.test(subject)) return subject;
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export async function sendGmailMessage(
  accessToken: string,
  payload: { to: string; subject: string; bodyText: string }
): Promise<{ id: string; threadId?: string }> {
  const cleanTo = payload.to.replace(/[\r\n]/g, '').trim();
  const cleanSubject = payload.subject.replace(/[\r\n]/g, ' ').trim();
  if (!cleanTo || !cleanTo.includes('@')) {
    throw new Error('Alamat email tujuan tidak valid.');
  }
  if (!cleanSubject) {
    throw new Error('Subjek email wajib diisi.');
  }

  const rfc822 = [
    `To: ${cleanTo}`,
    `Subject: ${encodeRfc2047Subject(cleanSubject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    payload.bodyText.trim(),
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(rfc822);
  return workspaceFetch<{ id: string; threadId?: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    }
  );
}

export function buildConsumerOrderReportEmail(
  project: Project,
  settings?: StudioSettings | null,
  config?: WorkspaceSyncConfig | null
): { to: string; subject: string; bodyText: string } {
  const fin = getProjectFinanceSummary(project);
  const { briefDoc, contractDoc } = resolveProjectDocs(config, project.id);
  const slideDoc = config?.projectSlideIds?.[project.id];
  const to = (project.contactEmail || project.clientEmail || '').trim();
  const studioBank = settings?.studioBankAccount
    ? `${settings.studioBankName} ${settings.studioBankAccount} a.n. ${settings.studioBankHolder || 'PrangArt Lab Studio'}`
    : 'Silakan hubungi Admin Studio untuk detail rekening tujuan';

  const specsSummary = project.specs
    .slice(0, 8)
    .map((s) => `  • ${s.key}: ${s.val}`)
    .join('\n');

  const docLinks = [
    briefDoc ? `  • Naskah Brief Produksi (Google Docs): ${briefDoc.url}` : '',
    contractDoc ? `  • Dokumen SPK Kontrak (Google Docs): ${contractDoc.url}` : '',
    slideDoc ? `  • Deck Konsep Karya (Google Slides): ${slideDoc.url}` : '',
    project.masterFileUrl ? `  • Tautan Master File: ${project.masterFileUrl}` : '',
  ].filter(Boolean);

  const subject = `[PrangArt Lab] Laporan Ringkas Pesanan & Data Karya — ${project.judul} (${project.id})`;
  const bodyText = [
    `Halo ${project.clientName},`,
    '',
    `Terima kasih telah mengajukan pesanan produksi musik di PrangArt Lab Studio. Berikut laporan lengkap data pesanan Anda:`,
    '',
    '1. RINCIAN KARYA',
    `  • ID Pesanan: ${project.id}`,
    `  • Judul Karya: ${project.judul}`,
    `  • Lini Layanan & Paket: ${project.serviceLineLabel} — ${project.packageName}`,
    `  • Durasi: ${project.durasi}`,
    `  • Status Produksi: ${project.productionStatus}`,
    `  • Target Finishing: ${project.finishingDate ? formatDateShortID(project.finishingDate) : 'Menyesuaikan jadwal studio'}`,
    '',
    '2. RINCIAN BIAYA & PEMBAYARAN',
    `  • Total Nilai Produksi: ${formatRupiah(fin.totalPrice)}`,
    `  • DP 50% (Tahap I): ${formatRupiah(fin.dpAmount)} (${project.dpStatus})`,
    `  • Sisa Pelunasan: ${formatRupiah(fin.outstandingAmount)} (${project.finalPaymentStatus})`,
    `  • Rekening Resmi Studio: ${studioBank}`,
    '',
    '3. PARAMETER & SPESIFIKASI TERCATAT',
    specsSummary || '  • Spesifikasi dasar tersimpan di sistem PrangArt Lab.',
    project.sinopsis ? `\nSinopsis / Konsep:\n${project.sinopsis.trim().slice(0, 450)}` : '',
    ...(docLinks.length > 0 ? ['', '4. TAUTAN DOKUMEN WORKSPACE', ...docLinks] : []),
    '',
    'Anda dapat memantau progres produksi, mengirim konfirmasi transfer DP/Pelunasan, serta mengunduh PDF rincian kapan saja melalui Ruang Klien PrangArt Lab.',
    settings?.studioWhatsApp
      ? `Butuh respon cepat? Hubungi WhatsApp resmi studio: https://wa.me/${settings.studioWhatsApp.replace(/[^0-9]/g, '')}`
      : '',
    '',
    'Salam kreatif,',
    'Fikri Yassaar Arrazaq — PrangArt Lab Studio',
    settings?.studioEmail || 'prangart.lab@gmail.com',
  ]
    .filter(Boolean)
    .join('\n');

  return { to, subject, bodyText };
}

export async function sendConsumerOrderReportGmail(
  accessToken: string,
  project: Project,
  settings?: StudioSettings | null,
  config?: WorkspaceSyncConfig | null
): Promise<{ messageId: string; logEntry: GmailDispatchLog }> {
  const email = buildConsumerOrderReportEmail(project, settings, config);
  const res = await sendGmailMessage(accessToken, email);
  const sentAt = new Date().toISOString();
  return {
    messageId: res.id,
    logEntry: {
      id: `gmail-${Date.now()}-${project.id.slice(-4)}`,
      projectId: project.id,
      recipientEmail: email.to,
      recipientName: project.clientName,
      kind: 'order_report',
      subject: email.subject,
      sentAt,
    },
  };
}

// ================= DRIVE FOLDER ORGANIZER =================

export async function moveDriveFileToFolder(
  accessToken: string,
  fileId: string,
  folderId?: string
): Promise<void> {
  if (!folderId) return;
  try {
    const fileMeta = await workspaceFetch<{ parents?: string[] }>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
      accessToken
    );
    const previousParents = (fileMeta.parents || []).filter((p) => p !== folderId).join(',');
    const queryParams = new URLSearchParams({
      addParents: folderId,
      fields: 'id,webViewLink',
    });
    if (previousParents) {
      queryParams.set('removeParents', previousParents);
    }
    await workspaceFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${queryParams.toString()}`,
      accessToken,
      { method: 'PATCH', body: JSON.stringify({}) }
    );
  } catch (moveErr) {
    console.warn('Warning moving file into studio Drive folder:', moveErr);
  }
}

export async function ensureProjectDriveSubfolder(
  accessToken: string,
  parentFolderId: string,
  project: Project,
  existing?: { id: string; url: string } | null
): Promise<{ id: string; url: string }> {
  if (existing?.id) {
    const check = await checkDriveItemExists(accessToken, existing.id);
    if (check) {
      return {
        id: check.id,
        url: check.webViewLink || existing.url || `https://drive.google.com/drive/folders/${check.id}`,
      };
    }
  }

  const safeTitle = project.judul.replace(/[^a-zA-Z0-9 -]/g, '').trim().slice(0, 38) || 'Karya';
  const folderName = `${project.id} — ${safeTitle}`;
  const created = await workspaceFetch<{ id: string; webViewLink?: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId],
      }),
    }
  );
  return {
    id: created.id,
    url: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

// ================= GOOGLE DOCS =================

interface DocBlock {
  text: string;
  style?: 'HEADING_1' | 'HEADING_2' | 'SUBTITLE';
}

function buildDocsBatchRequests(blocks: DocBlock[]): Record<string, unknown>[] {
  const fullText = blocks.map((b) => `${b.text}\n`).join('');
  const requests: Record<string, unknown>[] = [
    {
      insertText: {
        location: { index: 1 },
        text: fullText,
      },
    },
  ];

  let cursor = 1;
  for (const b of blocks) {
    const len = b.text.length;
    if (b.style && len > 0) {
      requests.push({
        updateParagraphStyle: {
          range: {
            startIndex: cursor,
            endIndex: cursor + len,
          },
          paragraphStyle: {
            namedStyleType: b.style,
          },
          fields: 'namedStyleType',
        },
      });
    }
    cursor += len + 1;
  }

  return requests;
}

export async function createProjectGoogleDoc(
  accessToken: string,
  options: {
    project: Project;
    docKind: 'brief' | 'contract';
    settings?: StudioSettings | null;
    folderId?: string;
  }
): Promise<WorkspaceDocRef> {
  const { project, docKind, settings, folderId } = options;
  const docTitle =
    docKind === 'brief'
      ? `Brief Produksi — ${project.judul} (${project.id})`
      : `SPK Kontrak Karya — ${project.judul} (${project.id})`;

  const created = await workspaceFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: docTitle }),
    }
  );

  await moveDriveFileToFolder(accessToken, created.documentId, folderId);

  const fin = getProjectFinanceSummary(project);
  const studioEmail = settings?.studioEmail || 'prangart.lab@gmail.com';
  const studioWa = settings?.studioWhatsApp || '-';
  const studioBank = settings?.studioBankAccount
    ? `${settings.studioBankName} ${settings.studioBankAccount} a.n. ${settings.studioBankHolder || 'PrangArt Lab Studio'}`
    : 'Konfirmasi melalui Admin PrangArt Lab';

  const blocks: DocBlock[] =
    docKind === 'brief'
      ? [
          { text: `PRANGART LAB STUDIO — NASKAH BRIEF PRODUKSI`, style: 'HEADING_1' },
          { text: `${project.judul} (${project.id})`, style: 'SUBTITLE' },
          { text: '' },
          { text: '1. Informasi Klien & Pesanan', style: 'HEADING_2' },
          { text: `Klien / Sanggar: ${project.clientName}` },
          { text: `Email / WhatsApp: ${project.contactEmail || project.clientEmail} / ${project.clientWa || '-'}` },
          { text: `Layanan & Paket: ${project.serviceLineLabel} — ${project.packageName}` },
          { text: `Durasi Karya: ${project.durasi}` },
          { text: `Status Produksi: ${project.productionStatus}` },
          {
            text: `Target Finishing: ${
              project.finishingDate ? formatDateShortID(project.finishingDate) : 'Menyesuaikan jadwal produksi'
            }`,
          },
          { text: '' },
          { text: '2. Ringkasan Kontrak & Pembayaran', style: 'HEADING_2' },
          { text: `Total Nilai Kontrak: ${formatRupiah(fin.totalPrice)}` },
          { text: `DP 50%: ${formatRupiah(fin.dpAmount)} (${project.dpStatus})` },
          { text: `Sisa Tagihan: ${formatRupiah(fin.outstandingAmount)} (${project.finalPaymentStatus})` },
          { text: `Rekening Resmi Studio: ${studioBank}` },
          { text: '' },
          { text: '3. Spesifikasi Artistik & Teknis Karya', style: 'HEADING_2' },
          ...(project.specs.length > 0
            ? project.specs.map((item) => ({ text: `• ${item.key}: ${item.val}` }))
            : [{ text: '• Belum ada spesifikasi tambahan tercatat.' }]),
          ...(project.videoLink ? [{ text: `• Referensi Video / Audio: ${project.videoLink}` }] : []),
          { text: '' },
          { text: '4. Sinopsis & Konsep Dramaturgi', style: 'HEADING_2' },
          { text: project.sinopsis?.trim() || 'Sinopsis belum diisi pada pesanan ini.' },
          { text: '' },
          { text: '5. Catatan Studio & Revisi', style: 'HEADING_2' },
          { text: project.finishingNotes?.trim() || 'Belum ada catatan finishing khusus.' },
          ...(project.notes.length > 0
            ? project.notes.slice(-8).map((n) => ({
                text: `[${n.authorRole === 'admin' ? 'Studio' : 'Klien'} · ${n.authorName}] ${n.message}`,
              }))
            : []),
        ]
      : [
          { text: 'SURAT PERJANJIAN KERJASAMA PRODUKSI KARYA MUSIK (SPK)', style: 'HEADING_1' },
          { text: `Nomor Referensi: ${project.id} · PrangArt Lab Studio`, style: 'SUBTITLE' },
          { text: '' },
          { text: 'Para Pihak', style: 'HEADING_2' },
          {
            text: `Pihak Pertama: Fikri Yassaar Arrazaq, bertindak selaku Pimpinan Studio & Komposer PrangArt Lab Studio (${studioEmail} / WA ${studioWa}).`,
          },
          {
            text: `Pihak Kedua: ${project.clientName}, bertindak selaku Pemesan / Klien (${project.contactEmail || project.clientEmail} / WA ${project.clientWa || '-'}).`,
          },
          { text: '' },
          { text: 'Pasal 1 — Ruang Lingkup Karya', style: 'HEADING_2' },
          { text: `Judul Karya: ${project.judul}` },
          { text: `Lini Layanan & Paket: ${project.serviceLineLabel} — ${project.packageName}` },
          { text: `Durasi Kesepakatan: ${project.durasi}` },
          {
            text: `Target Finishing: ${
              project.finishingDate ? formatDateShortID(project.finishingDate) : 'Ditetapkan bersama sesuai antrean produksi'
            }`,
          },
          { text: '' },
          { text: 'Pasal 2 — Biaya Produksi & Termin Pembayaran', style: 'HEADING_2' },
          { text: `Total Biaya Produksi: ${formatRupiah(fin.totalPrice)}` },
          { text: `Termin I (DP 50% di muka): ${formatRupiah(fin.dpAmount)} — syarat dimulainya pengerjaan.` },
          { text: `Termin II (Pelunasan 50%): ${formatRupiah(fin.remainingAmount)} — syarat pembukaan master file penuh.` },
          { text: `Rekening Resmi Studio: ${studioBank}` },
          { text: '' },
          { text: 'Pasal 3 — Revisi & Hak Penggunaan', style: 'HEADING_2' },
          { text: 'Revisi minor artistik dilakukan sesuai cakupan paket yang disepakati melalui Ruang Klien PrangArt Lab.' },
          {
            text: 'Hak guna pakai komersial/pertunjukan beralih kepada Pihak Kedua setelah Pelunasan 100% terverifikasi, dengan pencantuman kredit komposer PrangArt Lab Studio.',
          },
          { text: '' },
          { text: 'Pengesahan', style: 'HEADING_2' },
          {
            text: `Pihak Pertama: Fikri Yassaar Arrazaq (PrangArt Lab Studio)    |    Pihak Kedua: ${project.clientName}`,
          },
          {
            text: `Status Persetujuan Digital Klien: ${
              project.contractAgreed ? 'Disetujui saat pemesanan' : 'Menunggu persetujuan'
            }`,
          },
        ];

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: buildDocsBatchRequests(blocks),
      }),
    }
  );

  const url = `https://docs.google.com/document/d/${created.documentId}/edit`;
  return {
    id: created.documentId,
    title: docTitle,
    url,
    kind: docKind,
    updatedAt: new Date().toISOString(),
  };
}

interface RawDocParagraphElement {
  textRun?: { content?: string };
}

interface RawDocStructuralElement {
  endIndex?: number;
  paragraph?: { elements?: RawDocParagraphElement[] };
  table?: {
    tableRows?: {
      tableCells?: { content?: RawDocStructuralElement[] }[];
    }[];
  };
}

function extractDocElementsText(elements: RawDocStructuralElement[] = []): string {
  const parts: string[] = [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      const line = el.paragraph.elements.map((pe) => pe.textRun?.content || '').join('');
      if (line) parts.push(line);
    }
    if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells || []).map((cell) =>
          extractDocElementsText(cell.content || []).trim()
        );
        parts.push(cellTexts.join(' | ') + '\n');
      }
    }
  }
  return parts.join('');
}

export async function getGoogleDocPreview(
  accessToken: string,
  documentId: string
): Promise<GoogleDocPreview> {
  const doc = await workspaceFetch<{
    documentId: string;
    title?: string;
    body?: { content?: RawDocStructuralElement[] };
  }>(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, accessToken);

  return {
    documentId: doc.documentId || documentId,
    title: doc.title || 'Google Docs PrangArt Lab',
    bodyText: extractDocElementsText(doc.body?.content || []).trim(),
    url: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
  };
}

export async function appendToGoogleDoc(
  accessToken: string,
  documentId: string,
  heading: string,
  noteText: string
): Promise<GoogleDocPreview> {
  const doc = await workspaceFetch<{
    documentId: string;
    title?: string;
    body?: { content?: RawDocStructuralElement[] };
  }>(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, accessToken);

  const content = doc.body?.content || [];
  const lastElement = content[content.length - 1];
  const insertIndex = Math.max(1, (lastElement?.endIndex ?? 2) - 1);
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const insertion = `\n[${stamp}] ${heading.trim()}\n${noteText.trim()}\n`;

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertIndex },
              text: insertion,
            },
          },
        ],
      }),
    }
  );

  return getGoogleDocPreview(accessToken, documentId);
}

// ================= GOOGLE SLIDES =================

interface SlideSpec {
  id: string;
  darkTheme?: boolean;
  kicker: string;
  title: string;
  body: string;
}

function buildSlideBatchRequests(slides: SlideSpec[], defaultFirstSlideId?: string): Record<string, unknown>[] {
  const requests: Record<string, unknown>[] = [];

  slides.forEach((slide, idx) => {
    const bgColor = slide.darkTheme
      ? { red: 0.06, green: 0.09, blue: 0.16 }
      : { red: 0.98, green: 0.98, blue: 0.99 };
    const kickerColor = slide.darkTheme
      ? { red: 0.51, green: 0.55, blue: 0.97 }
      : { red: 0.31, green: 0.27, blue: 0.9 };
    const titleColor = slide.darkTheme
      ? { red: 0.98, green: 0.98, blue: 1 }
      : { red: 0.06, green: 0.09, blue: 0.16 };
    const bodyColor = slide.darkTheme
      ? { red: 0.8, green: 0.84, blue: 0.9 }
      : { red: 0.2, green: 0.25, blue: 0.33 };

    const kickerBoxId = `${slide.id}_kicker`;
    const titleBoxId = `${slide.id}_title`;
    const bodyBoxId = `${slide.id}_body`;

    requests.push(
      {
        createSlide: {
          objectId: slide.id,
          insertionIndex: idx,
          slideLayoutReference: { predefinedLayout: 'BLANK' },
        },
      },
      {
        updatePageProperties: {
          objectId: slide.id,
          pageProperties: {
            pageBackgroundFill: {
              solidFill: {
                color: { rgbColor: bgColor },
              },
            },
          },
          fields: 'pageBackgroundFill.solidFill.color',
        },
      },
      {
        createShape: {
          objectId: kickerBoxId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: slide.id,
            size: {
              width: { magnitude: 620, unit: 'PT' },
              height: { magnitude: 28, unit: 'PT' },
            },
            transform: {
              scaleX: 1,
              scaleY: 1,
              translateX: 48,
              translateY: slide.darkTheme ? 96 : 34,
              unit: 'PT',
            },
          },
        },
      },
      {
        insertText: {
          objectId: kickerBoxId,
          insertionIndex: 0,
          text: slide.kicker,
        },
      },
      {
        updateTextStyle: {
          objectId: kickerBoxId,
          textRange: { type: 'ALL' },
          style: {
            fontSize: { magnitude: 11, unit: 'PT' },
            bold: true,
            foregroundColor: { opaqueColor: { rgbColor: kickerColor } },
          },
          fields: 'fontSize,bold,foregroundColor',
        },
      },
      {
        createShape: {
          objectId: titleBoxId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: slide.id,
            size: {
              width: { magnitude: 624, unit: 'PT' },
              height: { magnitude: slide.darkTheme ? 92 : 56, unit: 'PT' },
            },
            transform: {
              scaleX: 1,
              scaleY: 1,
              translateX: 48,
              translateY: slide.darkTheme ? 128 : 64,
              unit: 'PT',
            },
          },
        },
      },
      {
        insertText: {
          objectId: titleBoxId,
          insertionIndex: 0,
          text: slide.title,
        },
      },
      {
        updateTextStyle: {
          objectId: titleBoxId,
          textRange: { type: 'ALL' },
          style: {
            fontSize: { magnitude: slide.darkTheme ? 28 : 21, unit: 'PT' },
            bold: true,
            foregroundColor: { opaqueColor: { rgbColor: titleColor } },
          },
          fields: 'fontSize,bold,foregroundColor',
        },
      },
      {
        createShape: {
          objectId: bodyBoxId,
          shapeType: 'TEXT_BOX',
          elementProperties: {
            pageObjectId: slide.id,
            size: {
              width: { magnitude: 624, unit: 'PT' },
              height: { magnitude: slide.darkTheme ? 110 : 240, unit: 'PT' },
            },
            transform: {
              scaleX: 1,
              scaleY: 1,
              translateX: 48,
              translateY: slide.darkTheme ? 236 : 128,
              unit: 'PT',
            },
          },
        },
      },
      {
        insertText: {
          objectId: bodyBoxId,
          insertionIndex: 0,
          text: slide.body,
        },
      },
      {
        updateTextStyle: {
          objectId: bodyBoxId,
          textRange: { type: 'ALL' },
          style: {
            fontSize: { magnitude: slide.darkTheme ? 13 : 12, unit: 'PT' },
            foregroundColor: { opaqueColor: { rgbColor: bodyColor } },
          },
          fields: 'fontSize,foregroundColor',
        },
      }
    );
  });

  if (defaultFirstSlideId) {
    requests.push({
      deleteObject: {
        objectId: defaultFirstSlideId,
      },
    });
  }

  return requests;
}

export async function createProjectConceptSlides(
  accessToken: string,
  options: {
    project: Project;
    settings?: StudioSettings | null;
    folderId?: string;
  }
): Promise<WorkspaceSlideRef> {
  const { project, settings, folderId } = options;
  const deckTitle = `Deck Konsep Karya — ${project.judul} (${project.id})`;

  const created = await workspaceFetch<{
    presentationId: string;
    title: string;
    slides?: { objectId: string }[];
  }>('https://slides.googleapis.com/v1/presentations', accessToken, {
    method: 'POST',
    body: JSON.stringify({ title: deckTitle }),
  });

  await moveDriveFileToFolder(accessToken, created.presentationId, folderId);

  const fin = getProjectFinanceSummary(project);
  const stamp = Date.now().toString(36);
  const topSpecs = project.specs
    .slice(0, 7)
    .map((s) => `• ${s.key}: ${s.val}`)
    .join('\n');

  const slideSpecs: SlideSpec[] = [
    {
      id: `pal_s1_${stamp}`,
      darkTheme: true,
      kicker: `PRANGART LAB STUDIO · PROPOSAL KONSEP KARYA (${project.id})`,
      title: project.judul,
      body: [
        `Klien / Sanggar: ${project.clientName}`,
        `Layanan: ${project.serviceLineLabel} · ${project.packageName} (${project.durasi})`,
        `Kontak Studio: ${settings?.studioEmail || 'prangart.lab@gmail.com'}${
          settings?.studioWhatsApp ? ` · WA ${settings.studioWhatsApp}` : ''
        }`,
      ].join('\n'),
    },
    {
      id: `pal_s2_${stamp}`,
      kicker: '01 · RINGKASAN PRODUKSI & INVESTASI',
      title: 'Parameter Pesanan & Tahap Kontrak',
      body: [
        `• Judul Karya: ${project.judul}`,
        `• Lini Layanan: ${project.serviceLineLabel} (${project.packageName})`,
        `• Durasi Kesepakatan: ${project.durasi}`,
        `• Status Produksi: ${project.productionStatus}`,
        `• Target Finishing: ${project.finishingDate ? formatDateShortID(project.finishingDate) : 'Menyesuaikan jadwal studio'}`,
        `• Nilai Kontrak: ${formatRupiah(fin.totalPrice)} (DP 50%: ${formatRupiah(fin.dpAmount)} · Sisa: ${formatRupiah(fin.outstandingAmount)})`,
        `• Status Pembayaran: ${project.dpStatus} / ${project.finalPaymentStatus}`,
      ].join('\n'),
    },
    {
      id: `pal_s3_${stamp}`,
      kicker: '02 · ARAH ARTISTIK & SPESIFIKASI',
      title: 'Karakteristik Musik & Sinopsis Karya',
      body: [
        topSpecs || '• Spesifikasi instrumen & tempo disesuaikan dengan konsep klien.',
        '',
        'Sinopsis / Catatan Dramaturgi:',
        (project.sinopsis || 'Belum ada sinopsis tertulis.').slice(0, 360),
      ].join('\n'),
    },
    {
      id: `pal_s4_${stamp}`,
      kicker: '03 · LINIMASA & PENYERAHAN MASTER',
      title: 'Alur Revisi, Pelunasan & Pengesahan',
      body: [
        `1. Tahap Aktif: ${project.productionStatus}`,
        `2. Catatan Finishing Studio: ${project.finishingNotes || 'Koordinasi draf audio melalui Ruang Klien & WhatsApp.'}`,
        `3. Penyerahan Master File: Terbuka otomatis setelah Pelunasan 100% diverifikasi.`,
        '',
        `Pimpinan Studio: Fikri Yassaar Arrazaq — PrangArt Lab Studio`,
        `Email: ${settings?.studioEmail || 'prangart.lab@gmail.com'} · WA Studio: ${settings?.studioWhatsApp || '-'}`,
      ].join('\n'),
    },
  ];

  const defaultSlideId = created.slides?.[0]?.objectId;
  await workspaceFetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(created.presentationId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: buildSlideBatchRequests(slideSpecs, defaultSlideId),
      }),
    }
  );

  return {
    id: created.presentationId,
    title: deckTitle,
    url: `https://docs.google.com/presentation/d/${created.presentationId}/edit`,
    updatedAt: new Date().toISOString(),
  };
}

export async function createStudioPortfolioSlides(
  accessToken: string,
  options: {
    catalog: ServiceCatalog | null;
    siteContent: SiteContent | null;
    folderId?: string;
  }
): Promise<WorkspaceSlideRef> {
  const { catalog, siteContent, folderId } = options;
  const dateTag = new Date().toISOString().slice(0, 10);
  const deckTitle = `Profil & Katalog PrangArt Lab Studio (${dateTag})`;

  const created = await workspaceFetch<{
    presentationId: string;
    title: string;
    slides?: { objectId: string }[];
  }>('https://slides.googleapis.com/v1/presentations', accessToken, {
    method: 'POST',
    body: JSON.stringify({ title: deckTitle }),
  });

  await moveDriveFileToFolder(accessToken, created.presentationId, folderId);

  const stamp = Date.now().toString(36);
  const settings = siteContent?.settings;
  const serviceSummaryLines = catalog
    ? Object.entries(catalog).map(([, line]) => {
        const pkgs = Object.values(line.packages || {})
          .map((pk) => `${pk.label} (${pk.price > 0 ? formatRupiah(pk.price) : 'Kustom'})`)
          .join(' · ');
        return `• ${line.label}: ${pkgs}`;
      })
    : ['• Musik Tari, Musik Non-Tari / Digital, dan Transkripsi Notasi Musik.'];

  const portfolioLines =
    siteContent?.portfolio && siteContent.portfolio.length > 0
      ? siteContent.portfolio
          .slice(0, 5)
          .map((item) => `• ${item.title} (${item.category} · ${item.culture} · ${item.duration}, ${item.year})`)
      : ['• Katalog portofolio studio diperbarui berkala melalui Admin PrangArt Lab.'];

  const testimonialLines =
    siteContent?.testimonials && siteContent.testimonials.length > 0
      ? siteContent.testimonials.slice(0, 2).map((t) => `"${t.quote.slice(0, 140)}" — ${t.name} (${t.role})`)
      : ['Kualitas produksi terstruktur dengan pemantauan progres real-time di Ruang Klien.'];

  const slideSpecs: SlideSpec[] = [
    {
      id: `studio_s1_${stamp}`,
      darkTheme: true,
      kicker: 'PRANGART LAB STUDIO · PROFIL & KATALOG RESMI',
      title: 'Komposisi Musik Tari, Aransemen Digital & Transkripsi Notasi',
      body: [
        'Layanan produksi musik panggung, garapan tari tradisi maupun kontemporer, serta partitur profesional.',
        `Pimpinan Studio: Fikri Yassaar Arrazaq`,
        `Kontak: ${settings?.studioEmail || 'prangart.lab@gmail.com'}${
          settings?.studioWhatsApp ? ` · WhatsApp ${settings.studioWhatsApp}` : ''
        }`,
      ].join('\n'),
    },
    {
      id: `studio_s2_${stamp}`,
      kicker: '01 · LINI LAYANAN & PAKET PRODUKSI',
      title: 'Tiga Lini Layanan Utama PrangArt Lab',
      body: serviceSummaryLines.join('\n'),
    },
    {
      id: `studio_s3_${stamp}`,
      kicker: '02 · PORTOFOLIO & TESTIMONI KLIEN',
      title: 'Rekam Jejak Karya & Apresiasi Mitra',
      body: [...portfolioLines, '', 'Testimoni Klien:', ...testimonialLines].join('\n'),
    },
    {
      id: `studio_s4_${stamp}`,
      kicker: '03 · ALUR KERJA & PEMESANAN RESMI',
      title: 'Transparan dari Brief hingga Master Audio',
      body: [
        '1. Konsultasi konsep & pengisian detail karya di platform PrangArt Lab.',
        '2. Persetujuan SPK digital dan verifikasi DP 50% melalui Ruang Klien.',
        '3. Produksi, pratinjau draf, dan catatan revisi terintegrasi.',
        '4. Pelunasan 50% dan pembukaan akses Master File serta Kuitansi Lunas Resmi.',
        '',
        `WhatsApp Studio: ${settings?.studioWhatsApp || '-'} · Email: ${settings?.studioEmail || 'prangart.lab@gmail.com'}`,
      ].join('\n'),
    },
  ];

  const defaultSlideId = created.slides?.[0]?.objectId;
  await workspaceFetch(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(created.presentationId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: buildSlideBatchRequests(slideSpecs, defaultSlideId),
      }),
    }
  );

  return {
    id: created.presentationId,
    title: deckTitle,
    url: `https://docs.google.com/presentation/d/${created.presentationId}/edit`,
    updatedAt: new Date().toISOString(),
  };
}

interface RawSlidePageElement {
  shape?: {
    text?: {
      textElements?: { textRun?: { content?: string } }[];
    };
  };
}

export async function getGoogleSlidesPreview(
  accessToken: string,
  presentationId: string
): Promise<GoogleSlidesPreview> {
  const pres = await workspaceFetch<{
    presentationId: string;
    title?: string;
    slides?: {
      objectId: string;
      pageElements?: RawSlidePageElement[];
    }[];
  }>(`https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}`, accessToken);

  const slides = (pres.slides || []).map((s, index) => {
    const texts: string[] = [];
    for (const el of s.pageElements || []) {
      const content = (el.shape?.text?.textElements || [])
        .map((te) => te.textRun?.content || '')
        .join('')
        .trim();
      if (content) texts.push(content);
    }
    return {
      objectId: s.objectId,
      index: index + 1,
      texts,
    };
  });

  return {
    presentationId: pres.presentationId || presentationId,
    title: pres.title || 'Google Slides PrangArt Lab',
    url: `https://docs.google.com/presentation/d/${encodeURIComponent(presentationId)}/edit`,
    slides,
  };
}

// ================= FULL BATCH WORKSPACE SYNC =================

export async function runFullWorkspaceBatchSync(
  accessToken: string,
  options: {
    projects: Project[];
    clients: ClientUser[];
    settings?: StudioSettings | null;
    existingConfig?: WorkspaceSyncConfig | null;
    createMissingDocs?: boolean;
    createMissingSlides?: boolean;
    archiveMasterRecapPdf?: boolean;
  }
): Promise<BatchSyncResult> {
  const {
    projects,
    clients,
    settings,
    existingConfig,
    createMissingDocs = true,
    createMissingSlides = false,
    archiveMasterRecapPdf = true,
  } = options;

  const baseCfg = await ensureStudioDriveAndSheet(accessToken, existingConfig);
  const nextBriefDocs: Record<string, WorkspaceDocRef> = { ...(baseCfg.projectBriefDocs || {}) };
  const nextContractDocs: Record<string, WorkspaceDocRef> = { ...(baseCfg.projectContractDocs || {}) };
  const nextLegacyDocs: Record<string, WorkspaceDocRef> = { ...(baseCfg.projectDocIds || {}) };
  const nextSlides: Record<string, WorkspaceSlideRef> = { ...(baseCfg.projectSlideIds || {}) };
  const nextFolders: Record<string, { id: string; url: string }> = { ...(baseCfg.projectDriveFolderIds || {}) };

  let createdDocs = 0;
  let createdSlides = 0;

  if (createMissingDocs || createMissingSlides) {
    // Limit automatic new Doc/Slide generation per batch to newest 12 projects so API stays responsive
    for (const p of projects.slice(0, 12)) {
      const { briefDoc, contractDoc } = resolveProjectDocs(
        {
          ...baseCfg,
          projectBriefDocs: nextBriefDocs,
          projectContractDocs: nextContractDocs,
          projectDocIds: nextLegacyDocs,
        },
        p.id
      );

      let targetFolderId = baseCfg.driveFolderId;
      if (baseCfg.driveFolderId && (!briefDoc || !contractDoc || (createMissingSlides && !nextSlides[p.id]))) {
        const sub = await ensureProjectDriveSubfolder(
          accessToken,
          baseCfg.driveFolderId,
          p,
          nextFolders[p.id]
        );
        nextFolders[p.id] = sub;
        targetFolderId = sub.id;
      }

      if (createMissingDocs && !briefDoc) {
        const docRef = await createProjectGoogleDoc(accessToken, {
          project: p,
          docKind: 'brief',
          settings,
          folderId: targetFolderId,
        });
        nextBriefDocs[p.id] = docRef;
        nextLegacyDocs[p.id] = docRef;
        createdDocs += 1;
      }

      if (createMissingDocs && !contractDoc) {
        const docRef = await createProjectGoogleDoc(accessToken, {
          project: p,
          docKind: 'contract',
          settings,
          folderId: targetFolderId,
        });
        nextContractDocs[p.id] = docRef;
        createdDocs += 1;
      }

      if (createMissingSlides && !nextSlides[p.id]) {
        const slideRef = await createProjectConceptSlides(accessToken, {
          project: p,
          settings,
          folderId: targetFolderId,
        });
        nextSlides[p.id] = slideRef;
        createdSlides += 1;
      }
    }
  }

  const intermediateConfig: WorkspaceSyncConfig = {
    ...baseCfg,
    projectBriefDocs: nextBriefDocs,
    projectContractDocs: nextContractDocs,
    projectDocIds: nextLegacyDocs,
    projectSlideIds: nextSlides,
    projectDriveFolderIds: nextFolders,
  };

  const sheetResult = await syncStudioDataToSheets(
    accessToken,
    baseCfg.spreadsheetId!,
    projects,
    clients,
    intermediateConfig
  );

  const calResult = await batchSyncAllDeadlinesToCalendar(
    accessToken,
    projects,
    baseCfg.syncedEventIds || {},
    baseCfg.calendarId || 'primary'
  );

  let archivedRecapName: string | undefined;
  let lastDriveArchiveAt = baseCfg.lastDriveArchiveAt;
  if (archiveMasterRecapPdf && baseCfg.driveFolderId) {
    const { blob, filename } = await buildMasterRecapPdfBlob(
      projects,
      clients,
      settings || undefined,
      'Sinkronisasi Massal Workspace'
    );
    await uploadPdfToDrive(accessToken, baseCfg.driveFolderId, filename, blob);
    archivedRecapName = filename;
    lastDriveArchiveAt = new Date().toISOString();
  }

  const finalConfig: WorkspaceSyncConfig = {
    ...intermediateConfig,
    syncedEventIds: calResult.syncedEventIds,
    lastSheetsSyncAt: sheetResult.syncedAt,
    ...(lastDriveArchiveAt ? { lastDriveArchiveAt } : {}),
    updatedAt: new Date().toISOString(),
  };

  return {
    config: finalConfig,
    syncedProjects: sheetResult.syncedProjects,
    syncedClients: sheetResult.syncedClients,
    syncedDeadlines: calResult.syncedCount,
    createdDocs,
    createdSlides,
    archivedRecapName,
  };
}

