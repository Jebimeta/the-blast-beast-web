import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ArticleApiService } from '../../core/api/article-api.service';
import type { ArticlePage, ArticleSummary } from '../../core/api/article.models';

export interface HomeData {
  featured: ArticleSummary[];
  latest: ArticlePage;
}

export const emptyArticlePage: ArticlePage = {
  content: [],
  page: 0,
  size: 0,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

/**
 * La portada muestra hasta 5 destacados y 6 últimas noticias únicas. Se piden
 * 12 para poder descartar los que ya aparecen como titular o secundarios y
 * seguir llenando la rejilla de últimas noticias.
 */
const LATEST_REQUEST_SIZE = 12;

export const homeResolver: ResolveFn<HomeData> = () => {
  const api = inject(ArticleApiService);

  return forkJoin({
    featured: api.listFeaturedArticles().pipe(catchError(() => of([]))),
    latest: api
      .listArticles({ size: LATEST_REQUEST_SIZE, sort: 'latest' })
      .pipe(catchError(() => of(emptyArticlePage))),
  });
};
