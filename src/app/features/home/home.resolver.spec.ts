import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
} from '@angular/router';
import { firstValueFrom, type Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api-base-url';
import type {
  ArticlePage,
  ArticleSummary,
} from '../../core/api/article.models';
import type {
  ConcertPage,
  ConcertSummary,
} from '../../core/api/concert.models';
import type {
  ReleasePage,
  ReleaseSummary,
} from '../../core/api/release.models';
import { emptyConcertPage } from '../agenda/agenda.resolvers';
import { emptyReleasePage } from '../releases/releases.resolver';
import {
  HOME_CONCERTS_SIZE,
  HOME_RELEASES_SIZE,
  emptyArticlePage,
  homeResolver,
  type HomeData,
} from './home.resolver';

const API = 'https://api.theblastbeast.test';

const featuredArticle: ArticleSummary = {
  id: 1,
  slug: 'portada',
  title: 'Metallica anuncia gira europea',
  excerpt: 'Gira europea en 2027.',
  category: { id: 1, slug: 'noticias', name: 'Noticias' },
  authorName: 'Redacción Blast Beast',
  publishedAt: '2026-12-01T09:00:00Z',
  readingMinutes: 4,
  bands: [],
  tags: [],
};

const latestPage: ArticlePage = {
  content: [featuredArticle],
  page: 0,
  size: 12,
  totalElements: 1,
  totalPages: 1,
  first: true,
  last: true,
};

const releaseItem: ReleaseSummary = {
  id: 7,
  slug: 'nightwish-decades-of-silence',
  title: 'Decades of Silence',
  artistName: 'Nightwish',
  type: 'compilation',
  releaseDate: '2026-12-22',
  genre: 'Metal Sinfónico',
  label: 'Nuclear Blast',
  featured: false,
};

const releasesPage: ReleasePage = {
  content: [releaseItem],
  page: 0,
  size: HOME_RELEASES_SIZE,
  totalElements: 1,
  totalPages: 1,
  first: true,
  last: true,
  genres: [],
  types: [],
};

const concertItem: ConcertSummary = {
  id: 13,
  slug: 'demo-iron-maiden-madrid',
  title: 'Iron Maiden: Run For Your Lives',
  startAt: '2026-12-25T20:00:00Z',
  timeTba: false,
  status: 'ON_SALE',
  genre: 'metal',
  genreLabel: 'Metal',
  venue: {
    id: 7,
    name: 'WiZink Center',
    city: 'Madrid',
    citySlug: 'madrid',
  },
  artists: [{ slug: 'iron-maiden', name: 'Iron Maiden', bandSlug: 'iron-maiden' }],
};

const concertsPage: ConcertPage = {
  content: [concertItem],
  page: 0,
  size: HOME_CONCERTS_SIZE,
  totalElements: 1,
  totalPages: 1,
  first: true,
  last: true,
};

describe('homeResolver', () => {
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

  function resolveHome(): Promise<HomeData> {
    return firstValueFrom(
      TestBed.runInInjectionContext(() =>
        homeResolver({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      ) as Observable<HomeData>,
    );
  }

  it('pide destacados, últimas noticias, 3 lanzamientos y 3 conciertos en paralelo', async () => {
    const result = resolveHome();

    const featuredRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles/featured`,
    );
    const latestRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles`,
    );
    expect(latestRequest.request.params.get('size')).toBe('12');
    expect(latestRequest.request.params.get('sort')).toBe('latest');

    const releasesRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/releases`,
    );
    expect(releasesRequest.request.params.get('size')).toBe(
      String(HOME_RELEASES_SIZE),
    );
    expect(releasesRequest.request.params.has('genre')).toBe(false);

    const concertsRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/concerts`,
    );
    expect(concertsRequest.request.params.get('size')).toBe(
      String(HOME_CONCERTS_SIZE),
    );
    expect(concertsRequest.request.params.has('genre')).toBe(false);

    featuredRequest.flush([featuredArticle]);
    latestRequest.flush(latestPage);
    releasesRequest.flush(releasesPage);
    concertsRequest.flush(concertsPage);

    const data = await result;
    expect(data.featured).toEqual([featuredArticle]);
    expect(data.latest).toEqual(latestPage);
    expect(data.releases).toEqual(releasesPage);
    expect(data.concerts).toEqual(concertsPage);
  });

  it('mantiene el resto de bloques si falla una API', async () => {
    const result = resolveHome();

    const featuredRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles/featured`,
    );
    const latestRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles`,
    );
    const releasesRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/releases`,
    );
    const concertsRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/concerts`,
    );

    featuredRequest.flush('error', { status: 500, statusText: 'Server Error' });
    latestRequest.flush(latestPage);
    releasesRequest.flush('error', {
      status: 503,
      statusText: 'Service Unavailable',
    });
    concertsRequest.flush(concertsPage);

    const data = await result;
    expect(data.featured).toEqual([]);
    expect(data.latest).toEqual(latestPage);
    expect(data.releases).toEqual(emptyReleasePage());
    expect(data.concerts).toEqual(concertsPage);
  });

  it('devuelve páginas vacías si fallan todas las APIs', async () => {
    const result = resolveHome();

    const featuredRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles/featured`,
    );
    const latestRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/articles`,
    );
    const releasesRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/releases`,
    );
    const concertsRequest = http.expectOne(
      (candidate) => candidate.url === `${API}/api/v1/concerts`,
    );

    featuredRequest.flush('error', { status: 500, statusText: 'Server Error' });
    latestRequest.flush('error', { status: 500, statusText: 'Server Error' });
    releasesRequest.flush('error', {
      status: 500,
      statusText: 'Server Error',
    });
    concertsRequest.flush('error', {
      status: 500,
      statusText: 'Server Error',
    });

    const data = await result;
    expect(data.featured).toEqual([]);
    expect(data.latest).toEqual(emptyArticlePage);
    expect(data.releases).toEqual(emptyReleasePage());
    expect(data.concerts).toEqual(emptyConcertPage);
  });
});
