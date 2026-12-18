import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ReleaseApiService } from '../../core/api/release-api.service';
import type { ReleaseKind, ReleasePage } from '../../core/api/release.models';
import { isReleaseKind } from './release.utils';

export const RELEASES_PAGE_SIZE = 20;

export interface ReleasesData {
  page: ReleasePage;
  genre: string | null;
  type: ReleaseKind | null;
}

function parseFilter(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** `pagina` es 1-based en la URL; la API usa páginas 0-based. */
export function parsePageNumber(value: string | null): number {
  const requested = Number(value);
  return Number.isInteger(requested) && requested > 1 ? requested - 1 : 0;
}

export function emptyReleasePage(): ReleasePage {
  return {
    content: [],
    page: 0,
    size: RELEASES_PAGE_SIZE,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
    genres: [],
    types: [],
  };
}

export const releasesResolver: ResolveFn<ReleasesData> = (
  route: ActivatedRouteSnapshot,
) => {
  const api = inject(ReleaseApiService);
  const params = route.queryParamMap;
  const genre = parseFilter(params.get('genero'));
  const requestedType = params.get('tipo');
  const type = isReleaseKind(requestedType) ? requestedType : null;
  const page = parsePageNumber(params.get('pagina'));

  return api
    .listReleases({
      genre: genre ?? undefined,
      type: type ?? undefined,
      page,
      size: RELEASES_PAGE_SIZE,
    })
    .pipe(
      map((releasePage) => ({ page: releasePage, genre, type })),
      catchError(() => of({ page: emptyReleasePage(), genre, type })),
    );
};
