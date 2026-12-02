export type ServiceLineKey = 'tari' | 'digital' | 'transkripsi';

export interface PackageSpec {
  label: string;
  price: number;
  maxSeconds?: number;
  isCustom?: boolean;
  billingUnit?: 'per_min_inst' | 'per_min_complete';
  badge?: string;
  summary: string;
  features: string[];
  workflow: string;
}

export interface ServiceLine {
  label: string;
  addonPrice: number;
  overview: string;
  packages: Record<string, PackageSpec>;
}

export type ServiceCatalog = Record<ServiceLineKey, ServiceLine>;

export type PaymentStage =
  | 'MENUNGGU_DP'
  | 'DP_KONFIRMASI_KLIEN'
  | 'DP_TERVERIFIKASI'
  | 'PELUNASAN_KONFIRMASI_KLIEN'
  | 'LUNAS';

export interface ProjectSpecItem {
  key: string;
  val: string;
}

export interface PaymentConfirmation {
  id: string;
  clientId?: string;
  stage: 'DP_50' | 'PELUNASAN_50';
  amount: number;
  senderName: string;
  bankMethod: string;
  transferDate: string;
  referenceNote: string;
  proofUrl?: string;
  submittedAt: string;
}

export interface ProjectNote {
  id: string;
  clientId?: string;
  authorUid?: string;
  authorRole: 'client' | 'admin';
  authorName: string;
  message: string;
  createdAt: string;
}

export interface Project {
  id: string;
  clientId?: string;
  clientEmail: string;
  clientName: string;
  contactEmail: string;
  clientWa: string;
  judul: string;
  durasi: string;
  serviceLine: ServiceLineKey;
  serviceLineLabel: string;
  packageKey: string;
  packageName: string;
  contractAgreed: boolean;
  contractAgreedAt?: string;
  hasVocalAddon: boolean;
  addonAmount: number;
  sorakOption: string | null;
  totalPrice: number;
  dpAmount: number;
  remainingAmount: number;
  paymentStage: PaymentStage;
  dpStatus: string;
  finalPaymentStatus: string;
  canDownloadReceipt: boolean;
  canDownloadMaster: boolean;
  masterFileUrl?: string;
  productionStatus: string;
  finishingDate?: string;
  finishingNotes?: string;
  specs: ProjectSpecItem[];
  videoLink?: string;
  sinopsis?: string;
  paymentConfirmations: PaymentConfirmation[];
  notes: ProjectNote[];
  createdAt: string;
  updatedAt: string;
}

export interface ClientUser {
  id: string;
  uid?: string;
  name: string;
  email: string;
  wa: string;
  role?: 'client';
  createdAt?: string;
  updatedAt?: string;
}

export type NotificationType =
  | 'ORDER_CREATED'
  | 'DP_CONFIRMED'
  | 'FINAL_CONFIRMED'
  | 'REVISION_NOTE'
  | 'CLIENT_PROFILE_UPDATED'
  | 'CLIENT_REGISTERED'
  | 'STATUS_UPDATED'
  | 'PAYMENT_VERIFIED'
  | 'MASTER_UPLOADED'
  | 'ADMIN_REPLY';

export interface StudioNotification {
  id: string;
  recipientRole: 'admin' | 'client';
  recipientUid?: string;
  recipientEmail?: string;
  type: NotificationType;
  title: string;
  message: string;
  projectId?: string;
  actorUid?: string;
  actorName: string;
  actorEmail?: string;
  read: boolean;
  createdAt: string;
}

export interface AdminProfile {
  uid?: string;
  email: string;
  name: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: 'Musik Tari' | 'Musik Non-Tari' | 'Transkripsi';
  culture: string;
  duration: string;
  year: string;
  audioDemoUrl?: string;
  description: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  outcome: string;
}

export interface StudioSettings {
  studioWhatsApp: string;
  studioEmail: string;
  studioAddress: string;
  studioBankName: string;
  studioBankAccount: string;
  studioBankHolder: string;
}

export interface SiteContent {
  portfolio: PortfolioItem[];
  testimonials: TestimonialItem[];
  settings: StudioSettings;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
}

export interface WorkspaceDocRef {
  id: string;
  title: string;
  url: string;
  kind: 'brief' | 'contract';
  updatedAt: string;
}

export interface WorkspaceSlideRef {
  id: string;
  title: string;
  url: string;
  updatedAt: string;
}

export interface WhatsAppDispatchLog {
  id: string;
  projectId?: string;
  recipientName: string;
  phone: string;
  templateLabel: string;
  preview: string;
  sentAt: string;
}

export interface GmailDispatchLog {
  id: string;
  projectId: string;
  recipientEmail: string;
  recipientName: string;
  kind: 'order_report' | 'manual';
  subject: string;
  sentAt: string;
}

export interface BatchSyncResult {
  config: WorkspaceSyncConfig;
  syncedProjects: number;
  syncedClients: number;
  syncedDeadlines: number;
  createdDocs: number;
  createdSlides: number;
  archivedRecapName?: string;
}

export interface WorkspaceSyncConfig {
  driveFolderId?: string;
  driveFolderUrl?: string;
  driveFolderName?: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  spreadsheetTitle?: string;
  calendarId?: string;
  lastSheetsSyncAt?: string;
  lastDriveArchiveAt?: string;
  syncedEventIds?: Record<string, string>;
  projectDocIds?: Record<string, WorkspaceDocRef>;
  projectBriefDocs?: Record<string, WorkspaceDocRef>;
  projectContractDocs?: Record<string, WorkspaceDocRef>;
  projectDriveFolderIds?: Record<string, { id: string; url: string }>;
  projectSlideIds?: Record<string, WorkspaceSlideRef>;
  studioPortfolioDeckId?: string;
  studioPortfolioDeckUrl?: string;
  studioPortfolioDeckUpdatedAt?: string;
  whatsappLogs?: WhatsAppDispatchLog[];
  sentOrderReportIds?: Record<string, string>;
  gmailDispatchLogs?: GmailDispatchLog[];
  updatedAt?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  hangoutLink?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  attendees?: { email: string; displayName?: string; responseStatus?: string }[];
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

export interface GoogleDocPreview {
  documentId: string;
  title: string;
  bodyText: string;
  url: string;
}

export interface GoogleSlidePagePreview {
  objectId: string;
  index: number;
  texts: string[];
}

export interface GoogleSlidesPreview {
  presentationId: string;
  title: string;
  url: string;
  slides: GoogleSlidePagePreview[];
}


