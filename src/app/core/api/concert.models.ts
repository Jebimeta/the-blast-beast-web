export type ConcertStatus = 'ON_SALE' | 'OFF_SALE' | 'POSTPONED' | 'RESCHEDULED' | 'CANCELLED';

export interface VenueSummary {
  id: number;
  name: string;
  city: string;
  citySlug: string;
  region?: string | null;
}

export interface ConcertArtist {
  slug: string;
  name: string;
  bandSlug?: string | null;
}

export interface ConcertSummary {
  id: number;
  slug: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  timeTba?: boolean | null;
  status: ConcertStatus;
  genre: string;
  genreLabel: string;
  venue: VenueSummary;
  artists: ConcertArtist[];
  featured?: boolean | null;
}

export interface ConcertPage {
  content: ConcertSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface FacetValue {
  value: string;
  label: string;
  count: number;
}

export interface ConcertDayCount {
  date: string;
  count: number;
}

export interface ConcertFacets {
  genres: FacetValue[];
  cities: FacetValue[];
  artists: FacetValue[];
  days: ConcertDayCount[];
  earliest?: string | null;
  latest?: string | null;
}

export interface ConcertQuery {
  page?: number;
  size?: number;
  genre?: string;
  city?: string;
  band?: string;
  from?: string;
  to?: string;
}

export type AdminConcertStatus = ConcertStatus | 'ARCHIVED';

export interface AdminConcertSummary {
  id: number;
  slug: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  timeTba?: boolean | null;
  status: AdminConcertStatus;
  genre: string;
  genreLabel: string;
  subgenre?: string | null;
  venue: VenueSummary;
  artists: ConcertArtist[];
  featured: boolean;
  hidden: boolean;
  source?: string | null;
  lastSeenAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminConcertPage {
  content: AdminConcertSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AdminConcertQuery {
  page?: number;
  size?: number;
  q?: string;
  hidden?: boolean;
  featured?: boolean;
  includePast?: boolean;
}

export interface ConcertCurationRequest {
  hidden?: boolean;
  featured?: boolean;
}

export type ConcertSyncResultStatus = 'SUCCESS' | 'SKIPPED' | 'FAILED';

export interface ConcertSyncResult {
  status: ConcertSyncResultStatus;
  fetched: number;
  created: number;
  updated: number;
  archived: number;
  startedAt?: string | null;
  finishedAt?: string | null;
  message?: string | null;
}

export type ConcertSyncRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';

export interface ConcertSyncRunSummary {
  id: number;
  status: ConcertSyncRunStatus;
  fetched: number;
  created: number;
  updated: number;
  archived: number;
  startedAt: string;
  finishedAt?: string | null;
  errorMessage?: string | null;
}
