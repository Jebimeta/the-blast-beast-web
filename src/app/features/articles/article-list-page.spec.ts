import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import { ArticleListPage } from './article-list-page';
import type { ArticleListData } from './article.resolvers';

const article: ArticleSummary = {
  id: 1,
  slug: 'metallica-anuncia-gira-europea-2027',
  title: 'Metallica anuncia una gira europea',
  excerpt: 'Doce fechas.',
  category: { id: 1, slug: 'noticias', name: 'Noticias' },
  authorName: 'Redacción Blast Beast',
  publishedAt: '2026-11-05T09:47:24Z',
  readingMinutes: 4,
  bands: [],
  tags: [],
};

const data: ArticleListData = {
  page: {
    content: [article],
    page: 0,
    size: 9,
    totalElements: 1,
    totalPages: 1,
    first: true,
    last: true,
  },
};

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
let writeText: ReturnType<typeof vi.fn>;

function createFixture(): ComponentFixture<ArticleListPage> {
  const fixture = TestBed.createComponent(ArticleListPage);
  fixture.componentRef.setInput('list', data);
  fixture.componentRef.setInput('ticker', []);
  fixture.detectChanges();
  return fixture;
}

function feedButton(
  fixture: ComponentFixture<ArticleListPage>,
): HTMLButtonElement {
  const button = fixture.nativeElement.querySelector('button');
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('No se encontró el botón del feed');
  }
  return button;
}

function statusText(fixture: ComponentFixture<ArticleListPage>): string {
  const status = fixture.nativeElement.querySelector('[role="status"]');
  return (status?.textContent ?? '').trim();
}

function expectedFeedUrl(): string {
  try {
    return new URL('/feed.xml', document.baseURI).href;
  } catch {
    return '/feed.xml';
  }
}

describe('ArticleListPage', () => {
  beforeEach(async () => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await TestBed.configureTestingModule({
      imports: [ArticleListPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('copia la URL del feed al pulsar el botón y muestra la confirmación', async () => {
    const fixture = createFixture();

    expect(feedButton(fixture).textContent).toContain('Suscribirse al feed');
    expect(
      fixture.nativeElement.querySelector('a[href="/feed.xml"]'),
    ).toBeNull();

    feedButton(fixture).click();
    await Promise.resolve();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(expectedFeedUrl());
    expect(statusText(fixture)).toContain('Enlace copiado');
    expect(statusText(fixture)).toContain('lector de RSS');
  });

  it('limpia el aviso de copia pasado el tiempo', async () => {
    vi.useFakeTimers();
    try {
      const fixture = createFixture();
      feedButton(fixture).click();
      await Promise.resolve();
      fixture.detectChanges();
      expect(statusText(fixture)).toContain('Enlace copiado');

      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(statusText(fixture)).toBe('');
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

    feedButton(fixture).click();
    fixture.detectChanges();

    expect(statusText(fixture)).toContain('No se pudo copiar');
    expect(statusText(fixture)).toContain(expectedFeedUrl());
  });

  it('avisa si el portapapeles rechaza la copia', async () => {
    writeText.mockRejectedValueOnce(new Error('permiso denegado'));
    const fixture = createFixture();

    feedButton(fixture).click();
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(statusText(fixture)).toContain('No se pudo copiar');
  });
});
