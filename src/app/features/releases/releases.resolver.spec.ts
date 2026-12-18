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
import type { ReleasePage } from '../../core/api/release.models';
import {
  RELEASES_PAGE_SIZE,
  parsePageNumber,
  releasesResolver,
  type ReleasesData,
} from './releases.resolver';

const API = 'https://api.theblastbeast.test';

const emptyPage: ReleasePage = {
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

function route(query: Record<string, string> = {}): ActivatedRouteSnapshot {
  return {
    queryParamMap: convertToParamMap(query),
  } as ActivatedRouteSnapshot;
}

describe('releasesResolver', () => {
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

  it('pide el listado completo con filtros y página 1-based convertida a 0-based', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        releasesResolver(
          route({ genero: 'thrash-metal', tipo: 'album', pagina: '2' }),
          {} as RouterStateSnapshot,
        ),
      ) as Observable<ReleasesData>,
    );

    const request = http.expectOne(
      (candidate) =>
        candidate.url === `${API}/api/v1/releases`,
    );
    expect(request.request.params.get('genre')).toBe('thrash-metal');
    expect(request.request.params.get('type')).toBe('album');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('size')).toBe(String(RELEASES_PAGE_SIZE));
    expect(request.request.params.has('month')).toBe(false);
    request.flush({ ...emptyPage, page: 1 });

    const data = await result;
    expect(data.genre).toBe('thrash-metal');
    expect(data.type).toBe('album');
    expect(data.page.page).toBe(1);
  });

  it('ignora filtros vacíos o inválidos y páginas fuera de rango', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        releasesResolver(
          route({ genero: '   ', tipo: 'vinilo', pagina: '0' }),
          {} as RouterStateSnapshot,
        ),
      ) as Observable<ReleasesData>,
    );

    const request = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/releases`,
    );
    expect(request.request.params.has('genre')).toBe(false);
    expect(request.request.params.has('type')).toBe(false);
    expect(request.request.params.get('page')).toBe('0');
    request.flush(emptyPage);

    const data = await result;
    expect(data.genre).toBeNull();
    expect(data.type).toBeNull();
    expect(data.page).toEqual(emptyPage);
  });

  it('devuelve una página vacía si la API falla', async () => {
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        releasesResolver(route(), {} as RouterStateSnapshot),
      ) as Observable<ReleasesData>,
    );

    const request = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/releases`,
    );
    request.flush('error', { status: 500, statusText: 'Server Error' });

    const data = await result;
    expect(data.page).toEqual(emptyPage);
    expect(data.genre).toBeNull();
    expect(data.type).toBeNull();
  });

  it('normaliza el número de página de la URL', () => {
    expect(parsePageNumber(null)).toBe(0);
    expect(parsePageNumber('0')).toBe(0);
    expect(parsePageNumber('1')).toBe(0);
    expect(parsePageNumber('2')).toBe(1);
    expect(parsePageNumber('15')).toBe(14);
    expect(parsePageNumber('abc')).toBe(0);
    expect(parsePageNumber('1.5')).toBe(0);
    expect(parsePageNumber('-3')).toBe(0);
  });
});
