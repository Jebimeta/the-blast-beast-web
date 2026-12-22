import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  convertToParamMap,
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
} from '@angular/router';
import { firstValueFrom, type Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api-base-url';
import type { ArticlePage } from '../../core/api/article.models';
import { articleListResolver, type ArticleListData } from './article.resolvers';

const API = 'https://api.theblastbeast.test';

const emptyPage: ArticlePage = {
  content: [],
  page: 0,
  size: 9,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

function route(query: Record<string, string> = {}): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({}),
    queryParamMap: convertToParamMap(query),
  } as ActivatedRouteSnapshot;
}

describe('articleListResolver', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista todas las noticias sin filtrar por categoría', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(route(), {} as RouterStateSnapshot),
      ) as Observable<ArticleListData>,
    );

    const articles = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    expect(articles.request.params.has('category')).toBe(false);
    expect(articles.request.params.has('tag')).toBe(false);
    expect(articles.request.params.get('page')).toBe('0');
    expect(articles.request.params.get('size')).toBe('9');
    expect(articles.request.params.get('sort')).toBe('latest');
    articles.flush(emptyPage);

    http.expectNone(`${API}/api/v1/categories`);

    const data = await result;
    expect(data.page).toEqual(emptyPage);
    expect(data.tag).toBeNull();
  });

  it('envía la página solicitada y normaliza páginas inválidas', async () => {
    const second = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(route({ page: '2' }), {} as RouterStateSnapshot),
      ) as Observable<ArticleListData>,
    );

    const requested = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    expect(requested.request.params.get('page')).toBe('2');
    requested.flush({ ...emptyPage, page: 2, first: false });

    expect((await second).page.page).toBe(2);

    const fallback = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(route({ page: 'abc' }), {} as RouterStateSnapshot),
      ) as Observable<ArticleListData>,
    );

    const invalid = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    expect(invalid.request.params.get('page')).toBe('0');
    invalid.flush(emptyPage);

    expect((await fallback).page.page).toBe(0);
  });

  it('envía la etiqueta normalizada y la conserva en la respuesta y en errores', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(
          route({ page: '2', tag: ' Giras ' }),
          {} as RouterStateSnapshot,
        ),
      ) as Observable<ArticleListData>,
    );

    const requested = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    expect(requested.request.params.get('tag')).toBe('giras');
    expect(requested.request.params.get('page')).toBe('2');
    expect(requested.request.params.get('size')).toBe('9');
    expect(requested.request.params.get('sort')).toBe('latest');
    requested.flush({ ...emptyPage, page: 2, first: false });

    const data = await result;
    expect(data.tag).toBe('giras');
    expect(data.page.page).toBe(2);

    const failed = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(
          route({ tag: 'giras' }),
          {} as RouterStateSnapshot,
        ),
      ) as Observable<ArticleListData>,
    );

    const failing = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    failing.flush('error', { status: 500, statusText: 'Server Error' });

    const fallback = await failed;
    expect(fallback.tag).toBe('giras');
    expect(fallback.page.content).toEqual([]);
    expect(fallback.page.totalElements).toBe(0);
  });

  it('ignora etiquetas con formato inválido', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        articleListResolver(
          route({ tag: '../giras' }),
          {} as RouterStateSnapshot,
        ),
      ) as Observable<ArticleListData>,
    );

    const request = http.expectOne(
      (requested) => requested.url === `${API}/api/v1/articles`,
    );
    expect(request.request.params.has('tag')).toBe(false);
    request.flush(emptyPage);

    expect((await result).tag).toBeNull();
  });
});
