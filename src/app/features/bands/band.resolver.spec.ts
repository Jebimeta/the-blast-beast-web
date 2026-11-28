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
import type { ArticlePage, BandDetail } from '../../core/api/article.models';
import { bandResolver, type BandData } from './band.resolver';

const API = 'https://api.theblastbeast.test';

const band: BandDetail = {
  id: 1,
  slug: 'metallica',
  name: 'Metallica',
  articles: [],
};

const emptyPage: ArticlePage = {
  content: [],
  page: 0,
  size: 9,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

function route(slug: string, page?: string): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({ slug }),
    queryParamMap: convertToParamMap(page ? { page } : {}),
  } as ActivatedRouteSnapshot;
}

describe('bandResolver', () => {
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

  it('carga la ficha y una página de 9 noticias de la banda', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        bandResolver(route('metallica', '2'), {} as RouterStateSnapshot),
      ) as Observable<BandData>,
    );

    http.expectOne(`${API}/api/v1/bands/metallica`).flush(band);

    const articles = http.expectOne(
      (request) => request.url === `${API}/api/v1/articles`,
    );
    expect(articles.request.params.get('band')).toBe('metallica');
    expect(articles.request.params.get('page')).toBe('2');
    expect(articles.request.params.get('size')).toBe('9');
    articles.flush({ ...emptyPage, page: 2, totalPages: 3 });

    const data = await result;
    expect(data.band?.slug).toBe('metallica');
    expect(data.page.page).toBe(2);
    expect(data.page.totalPages).toBe(3);
  });

  it('devuelve una página vacía si la lista de noticias falla', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        bandResolver(route('metallica'), {} as RouterStateSnapshot),
      ) as Observable<BandData>,
    );

    http.expectOne(`${API}/api/v1/bands/metallica`).flush(band);
    http
      .expectOne((request) => request.url === `${API}/api/v1/articles`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    const data = await result;
    expect(data.band?.slug).toBe('metallica');
    expect(data.page.content).toEqual([]);
  });

  it('mantiene el estado 404 cuando la banda no existe', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        bandResolver(route('no-existe'), {} as RouterStateSnapshot),
      ) as Observable<BandData>,
    );

    http
      .expectOne(`${API}/api/v1/bands/no-existe`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    http
      .expectOne((request) => request.url === `${API}/api/v1/articles`)
      .flush(emptyPage);

    const data = await result;
    expect(data.band).toBeNull();
    expect(data.status).toBe(404);
  });
});
