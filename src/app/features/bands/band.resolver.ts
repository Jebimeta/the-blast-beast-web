import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ArticleApiService } from '../../core/api/article-api.service';
import type { ArticlePage, BandDetail } from '../../core/api/article.models';
import { emptyArticlePage } from '../home/home.resolver';

const PAGE_SIZE = 9;

export interface BandData {
  band: BandDetail | null;
  status: number;
  page: ArticlePage;
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 0;
}

export const bandResolver: ResolveFn<BandData> = (
  route: ActivatedRouteSnapshot,
) => {
  const slug = route.paramMap.get('slug') ?? '';
  const page = parsePage(route.queryParamMap.get('page'));
  const api = inject(ArticleApiService);

  return forkJoin({
    band: api.getBand(slug).pipe(
      map((band) => ({ band, status: 200 })),
      catchError((error: { status?: number }) =>
        of({ band: null, status: error?.status ?? 500 }),
      ),
    ),
    page: api
      .listArticles({ band: slug, page, size: PAGE_SIZE, sort: 'latest' })
      .pipe(catchError(() => of(emptyArticlePage))),
  }).pipe(map(({ band, page: articles }) => ({ ...band, page: articles })));
};
