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
