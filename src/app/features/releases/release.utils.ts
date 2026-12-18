import type { ReleaseKind } from '../../core/api/release.models';

const fullDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const RELEASE_TYPES: readonly ReleaseKind[] = [
  'album',
  'ep',
  'single',
  'live',
  'compilation',
];

export interface ReleaseGenreOption {
  value: string;
  label: string;
}

export const RELEASE_GENRES: readonly ReleaseGenreOption[] = [
  { value: 'heavy-metal', label: 'Heavy Metal' },
  { value: 'hard-rock', label: 'Hard Rock' },
  { value: 'power-metal', label: 'Power Metal' },
  { value: 'metal-progresivo', label: 'Metal Progresivo' },
  { value: 'metal-sinfonico', label: 'Metal Sinfónico' },
  { value: 'thrash-metal', label: 'Thrash Metal' },
  { value: 'death-metal', label: 'Death Metal' },
  { value: 'black-metal', label: 'Black Metal' },
  { value: 'doom-metal', label: 'Doom Metal' },
  { value: 'groove-metal', label: 'Groove Metal' },
  { value: 'nu-metal', label: 'Nu Metal' },
  { value: 'metalcore', label: 'MetalCore' },
  { value: 'metal-industrial', label: 'Metal Industrial' },
  { value: 'folk-metal', label: 'Folk Metal' },
  { value: 'metal-gotico', label: 'Metal Gótico' },
  { value: 'grindcore', label: 'GrindCore' },
];

function normalizeGenre(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function findReleaseGenre(
  value: string | null | undefined,
): ReleaseGenreOption | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  const normalized = normalizeGenre(trimmed);
  return (
    RELEASE_GENRES.find(
      (genre) =>
        genre.value === normalized || normalizeGenre(genre.label) === normalized,
    ) ?? null
  );
}

export function releaseGenreLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  return findReleaseGenre(trimmed)?.label ?? trimmed;
}

const TYPE_LABELS: Record<ReleaseKind, string> = {
  album: 'Álbum',
  ep: 'EP',
  single: 'Single',
  live: 'Directo',
  compilation: 'Recopilatorio',
};

export function isReleaseKind(value: string | null): value is ReleaseKind {
  return value !== null && (RELEASE_TYPES as readonly string[]).includes(value);
}

export function formatReleaseDate(date: string): string {
  return fullDateFormatter
    .format(new Date(`${date}T00:00:00Z`))
    .replace('.', '');
}

export function releaseTypeLabel(kind: ReleaseKind): string {
  return TYPE_LABELS[kind];
}
