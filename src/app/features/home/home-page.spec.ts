import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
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
};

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
    } satisfies HomeData);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('No hay artículos publicados todavía');
    expect(text).toContain('conocer el proyecto');
    expect(text).toContain('escribirnos');
    expect(text).not.toContain('perfil dev');
    expect(text).not.toContain('Últimas noticias');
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
});
