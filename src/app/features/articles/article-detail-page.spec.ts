import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type {
  ArticleDetail,
  ArticleSummary,
} from '../../core/api/article.models';
import { SITE_URL } from '../../core/seo/site-url';
import { ArticleDetailPage } from './article-detail-page';
import type { ArticleDetailData } from './article.resolvers';

const SITE = 'https://theblastbeast.test';

const article: ArticleDetail = {
  id: 1,
  slug: 'metallica-anuncia-gira-europea-2027',
  title: 'Metallica anuncia una gira europea',
  excerpt: 'Doce fechas en estadios.',
  category: { id: 2, slug: 'conciertos', name: 'Conciertos' },
  authorName: 'Redacción Blast Beast',
  publishedAt: '2026-11-05T09:47:24Z',
  updatedAt: '2026-11-06T09:47:24Z',
  readingMinutes: 4,
  bodyHtml: '<p>Metallica ha confirmado doce fechas.</p>',
  bands: [{ id: 1, slug: 'metallica', name: 'Metallica', genre: 'Thrash metal' }],
  tags: [
    { id: 1, slug: 'giras', name: 'Giras' },
    { id: 2, slug: 'festivales', name: 'Festivales' },
  ],
};

const related: ArticleSummary = {
  id: 2,
  slug: 'sabaton-tres-fechas-espana',
  title: 'Sabaton anuncia tres fechas en España',
  excerpt: 'Madrid, Barcelona y Bilbao.',
  category: { id: 2, slug: 'conciertos', name: 'Conciertos' },
  authorName: 'Redacción Blast Beast',
  publishedAt: '2026-10-26T09:47:24Z',
  readingMinutes: 3,
  bands: [],
  tags: [{ id: 1, slug: 'giras', name: 'Giras' }],
};

const detail: ArticleDetailData = {
  article,
  status: 200,
  related: [related],
};

const expectedUrl = `${SITE}/articulos/${article.slug}`;

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  'clipboard',
);
const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
let writeText: ReturnType<typeof vi.fn>;

function createFixture(
  data: ArticleDetailData = detail,
): ComponentFixture<ArticleDetailPage> {
  const fixture = TestBed.createComponent(ArticleDetailPage);
  fixture.componentRef.setInput('detail', data);
  fixture.componentRef.setInput('ticker', []);
  fixture.detectChanges();
  return fixture;
}

function shareRegion(
  fixture: ComponentFixture<ArticleDetailPage>,
): HTMLElement {
  const region = fixture.nativeElement.querySelector(
    'section[aria-labelledby="share-title"]',
  );
  if (!(region instanceof HTMLElement)) {
    throw new Error('No se encontró la sección para compartir');
  }
  return region;
}

function buttonByText(
  root: HTMLElement,
  text: string,
): HTMLButtonElement {
  const button = (
    Array.from(root.querySelectorAll('button')) as HTMLButtonElement[]
  ).find((candidate) => candidate.textContent?.trim() === text);
  if (!button) {
    throw new Error(`No se encontró el botón «${text}»`);
  }
  return button;
}

function shareStatus(fixture: ComponentFixture<ArticleDetailPage>): string {
  return (
    shareRegion(fixture).querySelector('[role="status"]')?.textContent ?? ''
  ).trim();
}

describe('ArticleDetailPage', () => {
  beforeEach(async () => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    Reflect.deleteProperty(navigator, 'share');

    await TestBed.configureTestingModule({
      imports: [ArticleDetailPage],
      providers: [provideRouter([]), { provide: SITE_URL, useValue: SITE }],
    }).compileComponents();
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    if (originalShare) {
      Object.defineProperty(navigator, 'share', originalShare);
    } else {
      Reflect.deleteProperty(navigator, 'share');
    }
  });

  it('muestra el tiempo de lectura, las etiquetas enlazadas y las bandas', () => {
    const fixture = createFixture();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('4 min de lectura');
    expect(text).toContain('3 min de lectura');

    const tags = Array.from(
      fixture.nativeElement.querySelectorAll(
        'section[aria-labelledby="tags-title"] a',
      ) as NodeListOf<HTMLAnchorElement>,
    );
    expect(tags.map((tag) => tag.getAttribute('href'))).toEqual([
      '/articulos?tag=giras',
      '/articulos?tag=festivales',
    ]);
    expect(tags.map((tag) => tag.textContent?.trim())).toEqual([
      'Giras',
      'Festivales',
    ]);

    const bands = Array.from(
      fixture.nativeElement.querySelectorAll(
        'section[aria-labelledby="bands-title"] a',
      ) as NodeListOf<HTMLAnchorElement>,
    );
    expect(bands.map((band) => band.getAttribute('href'))).toEqual([
      '/bandas/metallica',
    ]);
  });

  it('oculta el tiempo de lectura cuando el artículo no tiene minutos', () => {
    const fixture = createFixture({
      ...detail,
      article: { ...article, readingMinutes: 0 },
      related: [{ ...related, readingMinutes: 0 }],
    });

    expect(fixture.nativeElement.textContent).not.toContain('min de lectura');
  });

  it('genera los enlaces para compartir en redes con la URL canónica', () => {
    const fixture = createFixture();
    const links = Array.from(
      shareRegion(fixture).querySelectorAll(
        'a',
      ) as NodeListOf<HTMLAnchorElement>,
    );

    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
      expect(link.rel).toContain('noreferrer');
    }

    const whatsapp = links.find((link) =>
      link.getAttribute('aria-label')?.startsWith('Compartir en WhatsApp'),
    );
    const x = links.find((link) =>
      link.getAttribute('aria-label')?.startsWith('Compartir en X'),
    );
    const facebook = links.find((link) =>
      link.getAttribute('aria-label')?.startsWith('Compartir en Facebook'),
    );

    expect(whatsapp).toBeTruthy();
    expect(x).toBeTruthy();
    expect(facebook).toBeTruthy();

    const whatsappUrl = new URL(whatsapp!.href);
    expect(whatsappUrl.origin).toBe('https://wa.me');
    expect(whatsappUrl.searchParams.get('text')).toBe(
      `${article.title} ${expectedUrl}`,
    );

    const xUrl = new URL(x!.href);
    expect(xUrl.origin).toBe('https://x.com');
    expect(xUrl.searchParams.get('text')).toBe(article.title);
    expect(xUrl.searchParams.get('url')).toBe(expectedUrl);

    const facebookUrl = new URL(facebook!.href);
    expect(facebookUrl.origin).toBe('https://www.facebook.com');
    expect(facebookUrl.searchParams.get('u')).toBe(expectedUrl);
  });

  it('respeta la URL canónica propia del artículo al compartir', () => {
    const fixture = createFixture({
      ...detail,
      article: {
        ...article,
        canonicalUrl: 'https://example.com/noticia-canonica',
      },
    });
    const facebook = shareRegion(fixture).querySelector(
      'a[aria-label^="Compartir en Facebook"]',
    );

    expect(new URL((facebook as HTMLAnchorElement).href).searchParams.get('u')).toBe(
      'https://example.com/noticia-canonica',
    );
  });

  it('copia el enlace al portapapeles y limpia el aviso pasado el tiempo', async () => {
    const fixture = createFixture();
    vi.useFakeTimers();
    try {
      buttonByText(shareRegion(fixture), 'Copiar enlace').click();
      await Promise.resolve();
      fixture.detectChanges();

      expect(writeText).toHaveBeenCalledWith(expectedUrl);
      expect(shareStatus(fixture)).toContain('Enlace copiado al portapapeles.');
      expect(
        buttonByText(shareRegion(fixture), 'Enlace copiado'),
      ).toBeTruthy();

      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(shareStatus(fixture)).toBe('');
      expect(
        buttonByText(shareRegion(fixture), 'Copiar enlace'),
      ).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('avisa si el navegador no permite copiar el enlace', () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    const fixture = createFixture();

    buttonByText(shareRegion(fixture), 'Copiar enlace').click();
    fixture.detectChanges();

    expect(shareStatus(fixture)).toContain('No se pudo copiar');
    expect(shareStatus(fixture)).toContain(expectedUrl);
    fixture.destroy();
  });

  it('avisa si el portapapeles rechaza la copia', async () => {
    writeText.mockRejectedValueOnce(new Error('permiso denegado'));
    const fixture = createFixture();

    buttonByText(shareRegion(fixture), 'Copiar enlace').click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(shareStatus(fixture)).toContain('No se pudo copiar');
    expect(shareStatus(fixture)).toContain(expectedUrl);
    fixture.destroy();
  });

  it('usa el menú nativo de compartir cuando el navegador lo ofrece', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    });
    const fixture = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    const native = buttonByText(shareRegion(fixture), 'Compartir');
    native.click();

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      title: article.title,
      url: expectedUrl,
    });
    await Promise.resolve();
    fixture.detectChanges();
    expect(shareStatus(fixture)).toBe('');
  });

  it('no muestra error si se cancela el menú nativo y avisa ante otros fallos', async () => {
    const share = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('cancelado'), { name: 'AbortError' }),
      )
      .mockRejectedValueOnce(new Error('sin soporte'));
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    });
    const fixture = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    const native = buttonByText(shareRegion(fixture), 'Compartir');
    native.click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(shareStatus(fixture)).toBe('');

    native.click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(shareStatus(fixture)).toContain('No se pudo compartir');
    expect(shareStatus(fixture)).toContain(expectedUrl);
    fixture.destroy();
  });
});
