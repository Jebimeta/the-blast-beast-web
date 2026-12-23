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
import type { ArticleDetail } from '../../core/api/article.models';
import { previewResolver, type PreviewData } from './preview.resolver';

const API = 'https://api.theblastbeast.test';

const article: ArticleDetail = {
  id: 10,
  slug: 'borrador-de-prueba',
  title: 'Borrador de prueba',
  excerpt: 'Entradilla del borrador de prueba.',
  category: { id: 1, slug: 'noticias', name: 'Noticias' },
  authorName: 'Redactor Uno',
  publishedAt: '',
  updatedAt: '2026-02-11T10:00:00Z',
  readingMinutes: 3,
  bodyHtml: '<p>Contenido privado del borrador.</p>',
  bands: [],
  tags: [],
};

function route(token: string): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({ token }),
    queryParamMap: convertToParamMap({}),
  } as ActivatedRouteSnapshot;
}

function resolve(token: string): Promise<PreviewData> {
  return firstValueFrom(
    TestBed.runInInjectionContext(() =>
      previewResolver(route(token), {} as RouterStateSnapshot),
    ) as Observable<PreviewData>,
  );
}

describe('previewResolver', () => {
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

  it('devuelve el artículo y el estado 200 para un enlace válido', async () => {
    const result = resolve('tok-123');
    const request = http.expectOne(`${API}/api/v1/preview/tok-123`);
    expect(request.request.method).toBe('GET');
    request.flush(article);

    expect(await result).toEqual({ article, status: 200 });
  });

  it('codifica el token en la URL de la API', async () => {
    const result = resolve('tok con espacio');
    const request = http.expectOne(`${API}/api/v1/preview/tok%20con%20espacio`);
    request.flush(article);

    expect((await result).status).toBe(200);
  });

  it('devuelve el estado HTTP cuando el enlace no existe o ha caducado', async () => {
    const notFound = resolve('revocado');
    http
      .expectOne(`${API}/api/v1/preview/revocado`)
      .flush(
        { detail: 'Enlace no encontrado' },
        { status: 404, statusText: 'Not Found' },
      );
    expect(await notFound).toEqual({ article: null, status: 404 });

    const gone = resolve('caducado');
    http
      .expectOne(`${API}/api/v1/preview/caducado`)
      .flush(
        { detail: 'Enlace caducado' },
        { status: 410, statusText: 'Gone' },
      );
    expect(await gone).toEqual({ article: null, status: 410 });
  });

  it('propaga el estado 500 en fallos del servidor', async () => {
    const result = resolve('error');
    http
      .expectOne(`${API}/api/v1/preview/error`)
      .flush(
        { detail: 'Error interno' },
        { status: 500, statusText: 'Internal Server Error' },
      );

    expect(await result).toEqual({ article: null, status: 500 });
  });
});
