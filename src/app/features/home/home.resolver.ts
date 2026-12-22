import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ArticleApiService } from '../../core/api/article-api.service';
import type { ArticlePage, ArticleSummary } from '../../core/api/article.models';
import { ConcertApiService } from '../../core/api/concert-api.service';
import type { ConcertPage } from '../../core/api/concert.models';
import { ReleaseApiService } from '../../core/api/release-api.service';
import type { ReleasePage } from '../../core/api/release.models';
import { emptyConcertPage } from '../agenda/agenda.resolvers';
import { emptyReleasePage } from '../releases/releases.resolver';

export interface HomeData {
  featured: ArticleSummary[];
  latest: ArticlePage;
  releases: ReleasePage;
  concerts: ConcertPage;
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

/** Lanzamientos y conciertos que se adelantan en los bloques de portada. */
export const HOME_RELEASES_SIZE = 3;
export const HOME_CONCERTS_SIZE = 3;

export const homeResolver: ResolveFn<HomeData> = () => {
  const articles = inject(ArticleApiService);
  const releases = inject(ReleaseApiService);
  const concerts = inject(ConcertApiService);

  return forkJoin({
    featured: articles.listFeaturedArticles().pipe(catchError(() => of([]))),
    latest: articles
      .listArticles({ size: LATEST_REQUEST_SIZE, sort: 'latest' })
      .pipe(catchError(() => of(emptyArticlePage))),
    releases: releases
      .listReleases({ size: HOME_RELEASES_SIZE })
      .pipe(catchError(() => of(emptyReleasePage()))),
    concerts: concerts
      .listConcerts({ size: HOME_CONCERTS_SIZE })
      .pipe(catchError(() => of(emptyConcertPage))),
  });
};
