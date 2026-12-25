import type {
  BandSummary,
  CategorySummary,
  MediaSummary,
  TagSummary,
} from './article.models';
import type { ReleaseSummary } from './release.models';

export type AdminRole = 'ADMIN' | 'EDITOR';

export type AdminUserStatus = 'ACTIVE' | 'DISABLED';

export interface AdminUser {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
  status: AdminUserStatus;
  twoFactorEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserPage {
  content: AdminUser[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AdminUserUpdateRequest {
  displayName: string;
  email: string;
  status: AdminUserStatus;
}

export interface AdminUserPasswordRequest {
  password: string;
}

export type InvitationDelivery = 'manual' | 'email';

export interface AdminInvitation {
  id: number;
  email: string;
  displayName: string;
  expiresAt: string;
  createdAt: string;
  createdByName: string;
}

export interface InvitationCreateRequest {
  displayName: string;
  email: string;
}

export interface InvitationCreatedResponse {
  invitation: AdminInvitation;
  delivery: InvitationDelivery;
  invitationUrl?: string | null;
}

export interface InvitationInfo {
  email: string;
  displayName: string;
  expiresAt: string;
}

export interface InvitationAcceptRequest {
  token: string;
  password: string;
}

export interface AuthUser {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  twoFactorRequired: boolean;
  challengeToken?: string;
  challengeExpiresIn?: number;
  accessToken?: string;
  tokenType?: string;
  expiresIn?: number;
  user?: AuthUser;
}

export interface TwoFactorLoginRequest {
  challengeToken: string;
  code: string;
}

export interface TwoFactorStatus {
  enabled: boolean;
  pendingSetup: boolean;
  recoveryCodesRemaining: number;
}

export interface TwoFactorSetupRequest {
  password: string;
}

export interface TwoFactorSetupResponse {
  secret: string;
  otpauthUri: string;
  qrDataUrl: string;
}

export interface TwoFactorCodeRequest {
  code: string;
}

export interface TwoFactorConfirmRequest {
  password: string;
  code: string;
}

export interface TwoFactorRecoveryCodesResponse {
  recoveryCodes: string[];
  remaining: number;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export type AdminArticleStatus = 'draft' | 'in_review' | 'published' | 'archived';

export type SocialSummarySource = 'ai' | 'template';

export type SocialSummaryPlatform = 'x' | 'facebook' | 'instagram' | 'whatsapp';

export interface SocialSummaryVariants {
  x: string;
  facebook: string;
  instagram: string;
  whatsapp: string;
}

export interface SocialSummaryResponse {
  source: SocialSummarySource;
  variants: SocialSummaryVariants;
}

export interface AdminArticleSummary {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  status: AdminArticleStatus;
  category: CategorySummary;
  authorName: string;
  publishedAt?: string | null;
  submittedAt?: string | null;
  scheduledAt?: string | null;
  updatedAt: string;
  readingMinutes: number;
  cover?: MediaSummary | null;
  bands: BandSummary[];
  tags: TagSummary[];
}

export interface AdminArticleDetail extends AdminArticleSummary {
  bodyMd: string;
  bodyHtml: string;
  createdAt: string;
  previewActive: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
}

export interface AdminArticlePage {
  content: AdminArticleSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ArticleWriteRequest {
  title: string;
  slug?: string | null;
  excerpt: string;
  bodyMd: string;
  categoryId: number;
  bandNames?: string[];
  tagNames?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
}

export interface ArticleRevision {
  id: number;
  title: string;
  bodyMd: string;
  editorName: string;
  createdAt: string;
}

export interface MarkdownPreviewResponse {
  bodyHtml: string;
}

export interface CategoryAdmin extends CategorySummary {
  description?: string | null;
  sortOrder: number;
  articleCount: number;
}

export interface BandResponse extends BandSummary {
  country?: string | null;
  formedYear?: number | null;
  website?: string | null;
  bandcampUrl?: string | null;
  spotifyUrl?: string | null;
}

export interface ArticleCoverUpdateRequest {
  altText?: string | null;
  credit?: string | null;
}

export interface ScheduleArticleRequest {
  scheduledAt: string;
}

export interface PreviewLinkResponse {
  url: string;
  createdAt: string;
}

export interface AuditEntry {
  id: number;
  actorId?: number | null;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: number | null;
  summary: string;
  createdAt: string;
}

export interface AuditPage {
  content: AuditEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AdminDashboard {
  draftsCount: number;
  inReviewCount: number;
  scheduledCount: number;
  missingCoverCount: number;
  missingAltCount: number;
  drafts: AdminArticleSummary[];
  inReview: AdminArticleSummary[];
  scheduled: AdminArticleSummary[];
  missingCover: AdminArticleSummary[];
  missingAlt: AdminArticleSummary[];
  upcomingReleases: ReleaseSummary[];
}

export interface PressContact {
  categoria: string;
  nombre: string;
  tipo: string;
  pais: string;
  web: string;
  enlace: string;
  email: string;
  contactoNombre: string;
  idioma: string;
  tipoDeMaterial: string;
  licenciaUso: string;
  notas: string;
  verificado: string;
}

export interface PressContactList {
  rows: PressContact[];
  total: number;
  updatedAt?: string | null;
}

export type {
  ReleaseAdmin,
  ReleaseKind,
  ReleaseWriteRequest,
} from './release.models';
