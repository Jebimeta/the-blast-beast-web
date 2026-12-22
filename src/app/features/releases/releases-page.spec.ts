import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import type {
  ReleasePage,
  ReleaseSummary,
} from '../../core/api/release.models';
import type { ReleasesData } from './releases.resolver';
import { ReleasesPage } from './releases-page';

function release(
  id: number,
  slug: string,
  title: string,
  featured = false,
  listenUrl: string | null = null,
): ReleaseSummary {
  return {
    id,
    slug,
    title,
    artistName: 'Metallica',
    band: { id: 1, slug: 'metallica', name: 'Metallica' },
    type: 'album',
    releaseDate: `2026-11-0${id}`,
    genre: 'Thrash Metal',
    label: 'Blackened Recordings',
    listenUrl,
    notes: `Nota de ${title}`,
    featured,
  };
}

const GENRE_OPTIONS = [
  'Todos',
  'Heavy Metal',
  'Hard Rock',
  'Power Metal',
  'Metal Progresivo',
  'Metal Sinfónico',
  'Thrash Metal',
  'Death Metal',
  'Black Metal',
  'Doom Metal',
  'Groove Metal',
  'Nu Metal',
  'MetalCore',
  'Metal Industrial',
  'Folk Metal',
  'Metal Gótico',
  'GrindCore',
];

const releases: ReleaseSummary[] = [
  release(1, 'the-forge-of-fury', 'The Forge of Fury', true),
  release(2, 'the-silent-tide', 'The Silent Tide', false, 'https://listen.test/silent-tide'),
  release(3, 'shield-of-the-north', 'Shield of the North'),
];

const page: ReleasePage = {
  content: releases,
  page: 0,
  size: 6,
  totalElements: 3,
  totalPages: 1,
  first: true,
  last: true,
  genres: [
    { value: 'thrash-metal', label: 'Thrash Metal', count: 2 },
    { value: 'heavy-metal', label: 'Heavy Metal', count: 1 },
  ],
  types: [
    { value: 'album', label: 'Álbum', count: 2 },
    { value: 'single', label: 'Single', count: 1 },
  ],
};

const data: ReleasesData = {
  page,
  genre: null,
};

function textOf(fixture: { nativeElement: HTMLElement }): string {
  return fixture.nativeElement.textContent ?? '';
}

function findButton(
  fixture: { nativeElement: HTMLElement },
  label: string,
): HTMLButtonElement {
  const buttons = Array.from(
    fixture.nativeElement.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  const button = buttons.find((candidate) =>
    (candidate.textContent ?? '').replace(/\s+/g, ' ').includes(label),
  );
  if (!button) {
    throw new Error(`No se encontró el botón «${label}»`);
  }
  return button;
}

function genreSelect(fixture: {
  nativeElement: HTMLElement;
}): HTMLSelectElement {
  const select = fixture.nativeElement.querySelector('#releases-genre');
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error('No se encontró el desplegable de género');
  }
  return select;
}

describe('ReleasesPage', () => {
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasesPage],
      providers: [provideRouter([])],
    }).compileComponents();

    navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
  });

  it('muestra la tabla completa con columnas, destacados, notas y enlaces de escucha', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    const text = textOf(fixture);
    expect(text).toContain('Lanzamientos');
    expect(text).toContain('3 lanzamientos');
    expect(text).toContain('The Forge of Fury');
    expect(text).toContain('The Silent Tide');
    expect(text).toContain('Shield of the North');
    expect(text).toContain('Nota de The Forge of Fury');
    expect(text).not.toContain('Suscribirse al calendario');
    expect(
      fixture.nativeElement.querySelector('a[href*="calendar.ics"]'),
    ).toBeNull();

    const headerNodes = fixture.nativeElement.querySelectorAll(
      'thead th',
    ) as NodeListOf<HTMLTableCellElement>;
    const headers = Array.from(headerNodes).map((header) =>
      (header.textContent ?? '').trim(),
    );
    expect(headers).toEqual([
      'Fecha',
      'Artista',
      'Título',
      'Tipo',
      'Género',
      'Sello',
      'Escuchar',
    ]);

    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0].id).toBe('release-the-forge-of-fury');
    expect(rows[0].textContent).toContain('Destacado');
    expect(rows[1].textContent).not.toContain('Destacado');
    expect(rows[0].textContent).toContain('Thrash Metal');
    expect(rows[0].textContent).toContain('Blackened Recordings');
    expect(rows[0].querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-11-01',
    );

    const listen = rows[1].querySelector('a');
    expect(listen?.getAttribute('href')).toBe(
      'https://listen.test/silent-tide',
    );
    expect(listen?.getAttribute('target')).toBe('_blank');
    expect(listen?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(listen?.getAttribute('aria-label')).toBe(
      'Escuchar The Silent Tide de Metallica',
    );

    expect(TestBed.inject(Title).getTitle()).toBe(
      'Lanzamientos de heavy metal — The Blast Beast',
    );
    expect(
      fixture.nativeElement.querySelector('tbody').textContent,
    ).toContain('Álbum');
    expect(text).not.toContain('Formato');
    expect(fixture.nativeElement.querySelectorAll('button')).toHaveLength(0);
  });

  it('ofrece tarjetas móviles equivalentes sin duplicar ids', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll(
      '[data-release-card]',
    ) as NodeListOf<HTMLElement>;
    expect(cards).toHaveLength(3);
    expect(cards[0].querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-11-01',
    );
    expect(cards[0].textContent).toContain('Metallica');
    expect(cards[0].textContent).toContain('The Forge of Fury');
    expect(cards[0].textContent).toContain('Destacado');
    expect(cards[0].textContent).toContain('Álbum');
    expect(cards[0].textContent).toContain('Thrash Metal');
    expect(cards[0].textContent).toContain('Blackened Recordings');
    expect(cards[0].textContent).toContain('Nota de The Forge of Fury');
    expect(cards[1].textContent).not.toContain('Destacado');

    const listen = cards[1].querySelector('a');
    expect(listen?.getAttribute('href')).toBe(
      'https://listen.test/silent-tide',
    );
    expect(listen?.getAttribute('target')).toBe('_blank');
    expect(listen?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(listen?.getAttribute('aria-label')).toBe(
      'Escuchar The Silent Tide de Metallica',
    );
    expect(cards[0].querySelector('a')).toBeNull();

    const ids = Array.from(
      fixture.nativeElement.querySelectorAll('[id]') as NodeListOf<HTMLElement>,
    ).map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ofrece un desplegable de género con Todos por defecto y los 16 géneros', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    const select = genreSelect(fixture);
    expect(select.value).toBe('');
    expect(
      Array.from(select.options).map((option) => option.textContent?.trim()),
    ).toEqual(GENRE_OPTIONS);
    expect(select.options[0].selected).toBe(true);
    expect(
      fixture.nativeElement
        .querySelector('label[for="releases-genre"]')
        ?.textContent?.trim(),
    ).toBe('Género');
  });

  it('navega al filtrar por género y reinicia la página', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: { ...page, page: 1, first: false, totalPages: 2 },
      genre: null,
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    const select = genreSelect(fixture);
    select.value = 'thrash-metal';
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: { genero: 'thrash-metal', pagina: null },
    });

    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: { genero: null, pagina: null },
    });
  });

  it('pagina conservando el filtro de género activo', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: { ...page, totalPages: 2, first: true, last: false },
      genre: 'thrash-metal',
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    expect(genreSelect(fixture).value).toBe('thrash-metal');
    expect(textOf(fixture)).toContain('Página 1 / 2');
    const previous = findButton(fixture, 'Anterior');
    expect(previous.disabled).toBe(true);

    findButton(fixture, 'Siguiente').click();
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: {
        genero: 'thrash-metal',
        pagina: 2,
      },
    });
  });

  it('vuelve a la página anterior conservando el filtro de género', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: {
        ...page,
        page: 1,
        totalPages: 2,
        first: false,
        last: true,
        content: [release(4, 'live-after-death', 'Live After Death')],
      },
      genre: 'heavy-metal',
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    expect(genreSelect(fixture).value).toBe('heavy-metal');
    expect(textOf(fixture)).toContain('Página 2 / 2');
    const next = findButton(fixture, 'Siguiente');
    expect(next.disabled).toBe(true);

    findButton(fixture, 'Anterior').click();
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: {
        genero: 'heavy-metal',
        pagina: null,
      },
    });
  });

  it('ofrece quitar filtros cuando el género no tiene resultados', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: {
        ...page,
        content: [],
        totalElements: 0,
        totalPages: 0,
      },
      genre: 'black-metal',
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    expect(textOf(fixture)).toContain('No hay lanzamientos con estos filtros');
    findButton(fixture, 'Quitar filtros').click();
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: { genero: null, pagina: null },
    });
  });

  it('muestra un estado vacío neutro si todavía no hay lanzamientos', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: { ...page, content: [], totalElements: 0, totalPages: 0 },
      genre: null,
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    const text = textOf(fixture);
    expect(text).toContain('Todavía no hay lanzamientos publicados');
    expect(text).not.toContain('Quitar filtros');
  });

  it('permite volver a la primera página si la URL pide una página sin resultados', () => {
    const fixture = TestBed.createComponent(ReleasesPage);
    fixture.componentRef.setInput('data', {
      page: { ...page, page: 3, content: [], totalElements: 3, totalPages: 1 },
      genre: null,
    } satisfies ReleasesData);
    fixture.componentRef.setInput('ticker', []);
    fixture.detectChanges();

    expect(textOf(fixture)).toContain('Esta página no tiene lanzamientos');
    findButton(fixture, 'Volver a la primera página').click();
    expect(navigate).toHaveBeenCalledWith(['/lanzamientos'], {
      queryParams: { genero: null, pagina: null },
    });
  });
});
