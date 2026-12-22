import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import type { ConcertPage, ConcertSummary } from '../../core/api/concert.models';
import type { ReleasePage, ReleaseSummary } from '../../core/api/release.models';
import { HomePage } from './home-page';
import type { HomeData } from './home.resolver';

function article(
  id: number,
  slug: string,
  title: string,
  categoryName = 'Noticias',
): ArticleSummary {
  return {
    id,
    slug,
    title,
    excerpt: `Entradilla de ${title}`,
    category: { id, slug: categoryName.toLowerCase(), name: categoryName },
    authorName: 'Redacción Blast Beast',
    publishedAt: '2026-11-05T09:47:24Z',
    readingMinutes: 4,
    bands: [{ id, slug: 'metallica', name: 'Metallica' }],
    tags: [{ id, slug: 'giras', name: 'Giras' }],
  };
}

function release(
  id: number,
  slug: string,
  title: string,
  artistName: string,
  overrides: Partial<ReleaseSummary> = {},
): ReleaseSummary {
  return {
    id,
    slug,
    title,
    artistName,
    type: 'album',
    releaseDate: '2027-01-15',
    genre: 'Heavy Metal',
    label: 'Nuclear Blast',
    featured: false,
    ...overrides,
  };
}

function releasePage(content: ReleaseSummary[]): ReleasePage {
  return {
    content,
    page: 0,
    size: 3,
    totalElements: content.length,
    totalPages: content.length ? 1 : 0,
    first: true,
    last: true,
    genres: [],
    types: [],
  };
}

function concert(
  id: number,
  slug: string,
  title: string,
  overrides: Partial<ConcertSummary> = {},
): ConcertSummary {
  return {
    id,
    slug,
    title,
    startAt: '2026-12-25T20:00:00Z',
    timeTba: false,
    status: 'ON_SALE',
    genre: 'metal',
    genreLabel: 'Metal',
    venue: {
      id,
      name: 'WiZink Center',
      city: 'Madrid',
      citySlug: 'madrid',
    },
    artists: [
      { slug: 'iron-maiden', name: 'Iron Maiden', bandSlug: 'iron-maiden' },
    ],
    ...overrides,
  };
}

function concertPage(content: ConcertSummary[]): ConcertPage {
  return {
    content,
    page: 0,
    size: 3,
    totalElements: content.length,
    totalPages: content.length ? 1 : 0,
    first: true,
    last: true,
  };
}

const data: HomeData = {
  featured: [
    article(1, 'portada', 'Metallica anuncia gira europea'),
    article(2, 'segunda', 'Judas Priest entra al estudio'),
  ],
  latest: {
    content: [
      article(1, 'portada', 'Metallica anuncia gira europea'),
      article(2, 'segunda', 'Judas Priest entra al estudio'),
      article(3, 'gojira', 'Gojira estrena The Silent Tide'),
      article(4, 'sabaton', 'Sabaton anuncia tres fechas en España'),
    ],
    page: 0,
    size: 12,
    totalElements: 4,
    totalPages: 1,
    first: true,
    last: true,
  },
  releases: releasePage([]),
  concerts: concertPage([]),
};

const homeReleases: ReleaseSummary[] = [
  release(7, 'nightwish-decades-of-silence', 'Decades of Silence', 'Nightwish', {
    type: 'compilation',
    releaseDate: '2026-12-22',
    genre: 'Metal Sinfónico',
    label: 'Nuclear Blast',
    listenUrl: 'https://music.example/nightwish-decades',
  }),
  release(4, 'gojira-the-silent-tide-single', 'The Silent Tide', 'Gojira', {
    type: 'single',
    releaseDate: '2026-12-24',
    genre: 'death-metal',
    label: 'Roadrunner Records',
  }),
  release(
    1,
    'metallica-the-forge-of-fury-2027',
    'The Forge of Fury',
    'Metallica',
    {
      type: 'album',
      releaseDate: '2026-12-26',
      genre: 'thrash-metal',
      label: 'Blackened Recordings',
      featured: true,
    },
  ),
  release(9, 'extra-release', 'Extra Release', 'Banda Extra', {
    releaseDate: '2027-02-01',
  }),
];

const homeConcerts: ConcertSummary[] = [
  concert(13, 'demo-iron-maiden-madrid', 'Iron Maiden: Run For Your Lives', {
    startAt: '2026-12-25T20:00:00Z',
    genreLabel: 'Heavy Metal',
    venue: {
      id: 7,
      name: 'WiZink Center',
      city: 'Madrid',
      citySlug: 'madrid',
    },
  }),
  concert(14, 'demo-nightwish-barcelona', 'Nightwish: Yesterwynde Tour', {
    startAt: '2026-12-29T20:00:00Z',
    timeTba: true,
    status: 'POSTPONED',
    genreLabel: 'Metal Sinfónico',
    venue: {
      id: 2,
      name: 'Palau Sant Jordi',
      city: 'Barcelona',
      citySlug: 'barcelona',
    },
  }),
  concert(15, 'demo-ghost-madrid', 'Ghost: Skeletá Ritual', {
    startAt: '2027-01-02T20:00:00Z',
    status: 'RESCHEDULED',
    genreLabel: 'Rock',
    venue: {
      id: 1,
      name: 'Movistar Arena',
      city: 'Madrid',
      citySlug: 'madrid',
    },
  }),
  concert(16, 'extra-concert', 'Concierto extra', {
    startAt: '2027-02-10T20:00:00Z',
  }),
];

describe('HomePage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('muestra el artículo de portada y las últimas noticias', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', data);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Metallica anuncia gira europea');
    expect(text).toContain('Judas Priest entra al estudio');
    expect(text).toContain('Gojira estrena The Silent Tide');
    expect(text).toContain('Noticias');
    expect(text).toContain('Leer la noticia');
    expect(text).toContain('Últimas noticias');
    expect(text).toContain('Ver todas');
    expect(
      fixture.nativeElement.querySelector('main#contenido a[href^="/categorias"]'),
    ).toBeNull();
  });

  it('no repite artículos entre titular, secundarios y últimas noticias', () => {
    const featured = [
      article(1, 'portada', 'Titular de portada'),
      article(2, 'secundaria', 'Secundaria de portada'),
    ];
    const recent = Array.from({ length: 8 }, (_, index) =>
      article(index + 3, `ultima-${index + 3}`, `Última noticia ${index + 3}`),
    );

    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      featured,
      latest: {
        ...data.latest,
        // El titular y la secundaria ya están en portada; además se cuela un
        // duplicado dentro de la propia página de últimas noticias.
        content: [
          featured[0],
          recent[0],
          featured[1],
          ...recent.slice(1),
          recent[0],
        ],
        totalElements: 10,
        totalPages: 1,
      },
      releases: releasePage([]),
      concerts: concertPage([]),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const hrefs = (selector: string) =>
      Array.from(element.querySelectorAll<HTMLAnchorElement>(selector)).map(
        (link) => link.getAttribute('href'),
      );

    expect(hrefs('main#contenido h1 a')).toEqual(['/articulos/portada']);
    expect(hrefs('main#contenido > section ul li a')).toEqual([
      '/articulos/secundaria',
    ]);

    const latestSection = Array.from(
      element.querySelectorAll<HTMLElement>('main#contenido > section'),
    ).find((section) => section.textContent?.includes('Últimas noticias'));
    if (!latestSection) {
      throw new Error('No se encontró la sección Últimas noticias');
    }
    const latestHrefs = Array.from(
      latestSection.querySelectorAll<HTMLAnchorElement>(
        'app-article-card a[href^="/articulos/"]',
      ),
    ).map((link) => link.getAttribute('href'));

    // Se muestran seis noticias únicas, sin pasar de seis aunque el resolver
    // pida más artículos para llenar la rejilla.
    expect(latestHrefs).toEqual([
      '/articulos/ultima-3',
      '/articulos/ultima-4',
      '/articulos/ultima-5',
      '/articulos/ultima-6',
      '/articulos/ultima-7',
      '/articulos/ultima-8',
    ]);

    const allHrefs = [
      ...hrefs('main#contenido h1 a'),
      ...hrefs('main#contenido > section ul li a'),
      ...latestHrefs,
    ];
    expect(new Set(allHrefs).size).toBe(allHrefs.length);
  });

  it('oculta Últimas noticias si todos los artículos ya están en portada', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      featured: [
        article(1, 'portada', 'Metallica anuncia gira europea'),
        article(2, 'segunda', 'Judas Priest entra al estudio'),
      ],
      latest: {
        ...data.latest,
        content: [
          article(1, 'portada', 'Metallica anuncia gira europea'),
          article(2, 'segunda', 'Judas Priest entra al estudio'),
        ],
        totalElements: 2,
        totalPages: 1,
      },
      releases: releasePage([]),
      concerts: concertPage([]),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).not.toContain('Últimas noticias');
    expect(element.querySelectorAll('app-article-card')).toHaveLength(0);
  });

  it('muestra un estado vacío cuando no hay contenido', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      featured: [],
      latest: { ...data.latest, content: [], totalElements: 0, totalPages: 0 },
      releases: releasePage([]),
      concerts: concertPage([]),
    } satisfies HomeData);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('No hay artículos publicados todavía');
    expect(text).toContain('conocer el proyecto');
    expect(text).toContain('escribirnos');
    expect(text).not.toContain('perfil dev');
    expect(text).not.toContain('Últimas noticias');
    expect(text).not.toContain('Próximos lanzamientos');
    expect(text).not.toContain('Próximos conciertos');
  });

  it('usa el artículo más reciente como portada si no hay destacados', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      featured: [],
      latest: {
        ...data.latest,
        content: [
          article(7, 'ultima', 'Opeth vuelve a los escenarios'),
          article(8, 'siguiente', 'Nightwish anuncia un parón'),
        ],
        totalElements: 2,
        totalPages: 1,
      },
      releases: releasePage([]),
      concerts: concertPage([]),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent;
    expect(text).toContain('Opeth vuelve a los escenarios');
    expect(text).toContain('Nightwish anuncia un parón');
    expect(text).toContain('Leer la noticia');
    expect(text).not.toContain('No hay artículos publicados todavía');
    expect(
      Array.from(
        element.querySelectorAll<HTMLAnchorElement>(
          'app-article-card a[href^="/articulos/"]',
        ),
      ).map((link) => link.getAttribute('href')),
    ).toEqual(['/articulos/siguiente']);
  });

  it('muestra hasta tres próximos lanzamientos con fecha, tipo, destacado y escucha', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      ...data,
      releases: releasePage(homeReleases),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const section = element.querySelector<HTMLElement>(
      'section[aria-labelledby="home-releases-title"]',
    );
    expect(section).not.toBeNull();
    expect(
      element.querySelector('#home-releases-title')?.textContent?.trim(),
    ).toBe('Próximos lanzamientos');
    expect(section?.textContent).toContain('En el radar');

    const sectionLink = section!.querySelector<HTMLAnchorElement>(
      'a[aria-label="Ver todos los lanzamientos"]',
    );
    expect(sectionLink?.getAttribute('href')).toBe('/lanzamientos');
    expect(sectionLink?.textContent).toContain('Ver todos →');

    const items = Array.from(section!.querySelectorAll<HTMLElement>('ul > li'));
    expect(items).toHaveLength(3);
    expect(section!.textContent).not.toContain('Extra Release');

    expect(items[0].textContent).toContain('Nightwish');
    expect(items[0].textContent).toContain('Decades of Silence');
    expect(items[0].textContent).toContain('Recopilatorio');
    expect(items[0].textContent).toContain('Metal Sinfónico');
    expect(items[0].textContent).toContain('Nuclear Blast');
    expect(items[0].textContent).not.toContain('Destacado');
    expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-12-22',
    );
    expect(items[0].querySelector('time')?.textContent?.trim()).toBe(
      '22 dic 2026',
    );

    expect(items[1].textContent).toContain('Gojira');
    expect(items[1].textContent).toContain('The Silent Tide');
    expect(items[1].textContent).toContain('Single');
    expect(items[1].textContent).toContain('Death Metal');
    expect(items[1].textContent).toContain('Roadrunner Records');
    expect(items[1].textContent).not.toContain('Destacado');

    expect(items[2].textContent).toContain('Metallica');
    expect(items[2].textContent).toContain('The Forge of Fury');
    expect(items[2].textContent).toContain('Álbum');
    expect(items[2].textContent).toContain('Destacado');
    expect(items[2].textContent).toContain('Thrash Metal');
    expect(items[2].textContent).toContain('Blackened Recordings');

    const listenLinks = Array.from(
      section!.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'),
    );
    expect(listenLinks).toHaveLength(1);
    expect(listenLinks[0].getAttribute('href')).toBe(
      'https://music.example/nightwish-decades',
    );
    expect(listenLinks[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(listenLinks[0].getAttribute('aria-label')).toBe(
      'Escuchar Decades of Silence de Nightwish',
    );
    expect(listenLinks[0].textContent).toContain('Escuchar');
    expect(listenLinks[0].textContent).toContain('↗');
  });

  it('omite género, sello y escucha si un lanzamiento no los tiene', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      ...data,
      releases: releasePage([
        release(5, 'sin-extras', 'Sin extras', 'Banda', {
          genre: null,
          label: null,
          listenUrl: null,
        }),
      ]),
    } satisfies HomeData);
    fixture.detectChanges();

    const section = (fixture.nativeElement as HTMLElement).querySelector(
      'section[aria-labelledby="home-releases-title"]',
    );
    expect(section?.textContent).toContain('Sin extras');
    expect(section?.querySelectorAll('ul > li')).toHaveLength(1);
    expect(section?.querySelector('a[target="_blank"]')).toBeNull();
    expect(section?.textContent).not.toContain('Nuclear Blast');
    expect(section?.textContent).not.toContain('Heavy Metal');
  });

  it('muestra hasta tres próximos conciertos con fecha, hora, estado y enlace a la agenda', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      ...data,
      concerts: concertPage(homeConcerts),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const section = element.querySelector<HTMLElement>(
      'section[aria-labelledby="home-agenda-title"]',
    );
    expect(section).not.toBeNull();
    expect(
      element.querySelector('#home-agenda-title')?.textContent?.trim(),
    ).toBe('Próximos conciertos');
    expect(section?.textContent).toContain('Agenda');

    const sectionLink = section!.querySelector<HTMLAnchorElement>(
      'a[aria-label="Ver agenda de conciertos"]',
    );
    expect(sectionLink?.getAttribute('href')).toBe('/agenda');
    expect(sectionLink?.textContent).toContain('Ver agenda →');

    const items = Array.from(section!.querySelectorAll<HTMLElement>('ul > li'));
    expect(items).toHaveLength(3);
    expect(section!.textContent).not.toContain('Concierto extra');

    expect(items[0].textContent).toContain('Iron Maiden: Run For Your Lives');
    expect(items[0].textContent).toContain('25 dic 2026');
    expect(items[0].textContent).toContain('21:00');
    expect(items[0].textContent).toContain('WiZink Center');
    expect(items[0].textContent).toContain('Madrid');
    expect(items[0].textContent).toContain('Heavy Metal');
    expect(items[0].textContent).not.toContain('Aplazado');
    expect(items[0].textContent).not.toContain('Nueva fecha');
    expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-12-25T20:00:00Z',
    );
    expect(
      items[0].querySelector('h3 a')?.getAttribute('href'),
    ).toBe('/agenda#demo-iron-maiden-madrid');

    expect(items[1].textContent).toContain(
      'Nightwish: Yesterwynde Tour',
    );
    expect(items[1].textContent).toContain('29 dic 2026');
    expect(items[1].textContent).toContain('Hora por confirmar');
    expect(items[1].textContent).toContain('Aplazado');
    expect(items[1].textContent).not.toContain('Nueva fecha');
    expect(items[1].textContent).toContain('Palau Sant Jordi');
    expect(items[1].textContent).toContain('Barcelona');
    expect(items[1].textContent).toContain('Metal Sinfónico');
    expect(
      items[1].querySelector('h3 a')?.getAttribute('href'),
    ).toBe('/agenda#demo-nightwish-barcelona');

    expect(items[2].textContent).toContain('Ghost: Skeletá Ritual');
    expect(items[2].textContent).toContain('2 ene 2027');
    expect(items[2].textContent).toContain('Nueva fecha');
    expect(items[2].textContent).not.toContain('Aplazado');
    expect(items[2].textContent).toContain('Movistar Arena');
    expect(items[2].textContent).toContain('Madrid');
    expect(items[2].textContent).toContain('Rock');
    expect(
      items[2].querySelector('h3 a')?.getAttribute('href'),
    ).toBe('/agenda#demo-ghost-madrid');

    expect(
      section!.querySelectorAll<HTMLAnchorElement>('a[href^="/agenda#"]'),
    ).toHaveLength(3);
  });

  it('muestra solo el bloque que tenga contenido', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', {
      ...data,
      concerts: concertPage([homeConcerts[0]]),
    } satisfies HomeData);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(
      element.querySelector('section[aria-labelledby="home-releases-title"]'),
    ).toBeNull();
    expect(
      element.querySelector('section[aria-labelledby="home-agenda-title"]'),
    ).not.toBeNull();
    expect(element.querySelector('main#contenido > div')).not.toBeNull();
  });

  it('oculta el contenedor de bloques si no hay lanzamientos ni conciertos', () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.componentRef.setInput('home', data);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(
      element.querySelector('section[aria-labelledby="home-releases-title"]'),
    ).toBeNull();
    expect(
      element.querySelector('section[aria-labelledby="home-agenda-title"]'),
    ).toBeNull();
    expect(element.querySelector('main#contenido > div')).toBeNull();
  });
});
