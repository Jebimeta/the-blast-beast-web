import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ArticleApiService } from '../../core/api/article-api.service';
import type { ArticleDetail } from '../../core/api/article.models';

export interface PreviewData {
  article: ArticleDetail | null;
  status: number;
}

export const previewResolver: ResolveFn<PreviewData> = (
  route: ActivatedRouteSnapshot,
) => {
  const token = route.paramMap.get('token') ?? '';
  const api = inject(ArticleApiService);

  return api.getPreview(token).pipe(
    map((article) => ({ article, status: 200 })),
    catchError((error: { status?: number }) =>
      of({ article: null, status: error?.status ?? 500 }),
    ),
  );
};
