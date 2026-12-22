import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { ArticleApiService } from '../../core/api/article-api.service';
import type {
  ArticleDetail,
  ArticlePage,
  ArticleSummary,
} from '../../core/api/article.models';
import { emptyArticlePage } from '../home/home.resolver';

const PAGE_SIZE = 9;
const TAG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ArticleListData {
  page: ArticlePage;
  /** Slug de la etiqueta activa en `/articulos?tag=<slug>`, si la hay. */
  tag: string | null;
}

export interface ArticleDetailData {
  article: ArticleDetail | null;
  status: number;
  related: ArticleSummary[];
}

/** Prioriza banda (3), etiquetas (2) y sección (1) para ordenar las relacionadas. */
function relatedScore(
  candidate: ArticleSummary,
  article: ArticleDetail,
): number {
  const bandSlugs = new Set(article.bands.map((band) => band.slug));
  const tagSlugs = new Set(article.tags.map((tag) => tag.slug));
  let score = 0;
  if (candidate.bands.some((band) => bandSlugs.has(band.slug))) {
    score += 3;
  }
  if (candidate.tags.some((tag) => tagSlugs.has(tag.slug))) {
    score += 2;
  }
  if (candidate.category.slug === article.category.slug) {
    score += 1;
  }
  return score;
}

function publishedTime(value: string): number {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 0;
}

function parseTag(value: string | null): string | null {
  const tag = value?.trim().toLowerCase() ?? '';
  return tag.length > 0 && tag.length <= 80 && TAG_SLUG_PATTERN.test(tag)
    ? tag
    : null;
}

export const articleListResolver: ResolveFn<ArticleListData> = (
  route: ActivatedRouteSnapshot,
) => {
  const api = inject(ArticleApiService);
  const page = parsePage(route.queryParamMap.get('page'));
  const tag = parseTag(route.queryParamMap.get('tag'));

  return api
    .listArticles({
      page,
      size: PAGE_SIZE,
      sort: 'latest',
      tag: tag ?? undefined,
    })
    .pipe(
      map((articlePage) => ({ page: articlePage, tag })),
      catchError(() => of({ page: emptyArticlePage, tag })),
    );
};

export const articleDetailResolver: ResolveFn<ArticleDetailData> = (
  route: ActivatedRouteSnapshot,
) => {
  const slug = route.paramMap.get('slug') ?? '';
  const api = inject(ArticleApiService);

  return api.getArticle(slug).pipe(
    switchMap((article) =>
      api.listArticles({ size: 24, sort: 'latest' }).pipe(
        map((page) => {
          const currentTime = publishedTime(article.publishedAt);
          const related = page.content
            .filter((candidate) => candidate.slug !== article.slug)
            .filter(
              (candidate) => publishedTime(candidate.publishedAt) < currentTime,
            )
            .map((candidate) => ({
              candidate,
              score: relatedScore(candidate, article),
            }))
            .sort(
              (a, b) =>
                b.score - a.score ||
                publishedTime(b.candidate.publishedAt) -
                  publishedTime(a.candidate.publishedAt),
            )
            .slice(0, 3)
            .map(({ candidate }) => candidate);

          return { article, status: 200, related };
        }),
        catchError(() => of({ article, status: 200, related: [] })),
      ),
    ),
    catchError((error: { status?: number }) =>
      of({ article: null, status: error?.status ?? 500, related: [] }),
    ),
  );
};
