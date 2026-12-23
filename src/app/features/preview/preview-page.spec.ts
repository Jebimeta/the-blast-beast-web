import { DOCUMENT } from '@angular/common';
import { RESPONSE_INIT } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import type {
  ArticleDetail,
  MediaSummary,
} from '../../core/api/article.models';
import { SITE_URL } from '../../core/seo/site-url';
import { PreviewPage } from './preview-page';
import type { PreviewData } from './preview.resolver';

const SITE = 'https://theblastbeast.test';

const cover: MediaSummary = {
  id: 4,
  kind: 'original',
  url: 'http://localhost:8088/media/original.jpg',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 800,
  altText: 'Portada de prueba',
  credit: 'Foto: Redacción',
  variants: [
    {
      kind: 'thumb',
      url: 'http://localhost:8088/media/thumb.jpg',
      mimeType: 'image/jpeg',
      width: 640,
      height: 360,
      bytes: 1000,
    },
    {
      kind: 'hero',
      url: 'http://localhost:8088/media/hero.jpg',
      mimeType: 'image/jpeg',
      width: 1200,
      height: 800,
      bytes: 2000,
    },
  ],
};

function article(overrides: Partial<ArticleDetail> = {}): ArticleDetail {
  return {
    id: 10,
    slug: 'borrador-de-prueba',
    title: 'Borrador de prueba',
    excerpt: 'Entradilla del borrador de prueba.',
    category: { id: 1, slug: 'noticias', name: 'Noticias' },
    authorName: 'Redactor Uno',
    publishedAt: '',
    updatedAt: '2026-02-11T10:00:00Z',
    readingMinutes: 4,
    bodyHtml: '<p>Contenido privado del borrador.</p>',
    bands: [
      { id: 1, slug: 'metallica', name: 'Metallica', genre: 'Thrash metal' },
    ],
    tags: [{ id: 1, slug: 'giras', name: 'Giras' }],
    ...overrides,
  };
}

function createFixture(data: PreviewData): ComponentFixture<PreviewPage> {
  const fixture = TestBed.createComponent(PreviewPage);
  fixture.componentRef.setInput('preview', data);
  fixture.detectChanges();
  return fixture;
}

describe('PreviewPage', () => {
  let responseInit: ResponseInit;

  beforeEach(async () => {
    responseInit = {};
    await TestBed.configureTestingModule({
      imports: [PreviewPage],
      providers: [
        provideRouter([]),
        { provide: SITE_URL, useValue: SITE },
        { provide: RESPONSE_INIT, useValue: responseInit },
      ],
    }).compileComponents();
  });

  it('muestra el artículo privado con portada, cuerpo, autor, bandas y etiquetas', () => {
    const fixture = createFixture({
      article: article({
        publishedAt: '2026-11-05T09:47:24Z',
        cover,
      }),
      status: 200,
    });
    const root = fixture.nativeElement as HTMLElement;
    const document = TestBed.inject(DOCUMENT);

    expect(root.textContent).toContain('Previsualización privada');
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Borrador de prueba',
    );
    expect(root.textContent).toContain('Entradilla del borrador de prueba.');
    expect(root.textContent).toContain('4 min de lectura');
    expect(root.querySelector('.article-body')?.innerHTML).toContain(
      'Contenido privado del borrador.',
    );
    expect(root.textContent).toContain('Redactor Uno');
    expect(root.textContent).toContain('Publicado el');
    expect(root.textContent).not.toContain('Sin publicar');
    expect(root.textContent).toContain('Actualizado el');
    expect(root.textContent).toContain('Metallica');
    expect(root.textContent).toContain('Thrash metal');
    expect(root.textContent).toContain('Giras');

    const img = root.querySelector('figure img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('http://localhost:8088/media/hero.jpg');
    expect(img.getAttribute('alt')).toBe('Portada de prueba');
    expect(root.querySelector('source')?.getAttribute('srcset')).toBe(
      'http://localhost:8088/media/thumb.jpg',
    );
    expect(root.querySelector('figcaption')?.textContent).toContain(
      'Foto: Redacción',
    );

    expect(TestBed.inject(Title).getTitle()).toBe(
      'Previsualización: Borrador de prueba — The Blast Beast',
    );
    expect(
      document.head
        .querySelector('meta[name="robots"]')
        ?.getAttribute('content'),
    ).toBe('noindex,follow');
    expect(
      document.head
        .querySelector('meta[property="og:title"]')
        ?.getAttribute('content'),
    ).toBe('Previsualización: Borrador de prueba — The Blast Beast');
    expect(responseInit.status).toBeUndefined();
  });

  it('indica que el artículo no está publicado y avisa si no tiene portada', () => {
    const fixture = createFixture({ article: article(), status: 200 });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Sin publicar');
    expect(root.textContent).not.toContain('Publicado el');
    expect(root.textContent).toContain(
      'Este artículo todavía no tiene portada.',
    );
    expect(root.querySelector('figure img')).toBeNull();
  });

  it('usa el titular como texto alternativo si la portada no tiene alt', () => {
    const fixture = createFixture({
      article: article({ cover: { ...cover, altText: null } }),
      status: 200,
    });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('figure img')?.getAttribute('alt')).toBe(
      'Borrador de prueba',
    );
  });

  it('muestra el aviso de enlace no disponible con estado 404 y noindex', () => {
    const fixture = createFixture({ article: null, status: 404 });
    const root = fixture.nativeElement as HTMLElement;
    const document = TestBed.inject(DOCUMENT);

    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Enlace no disponible',
    );
    expect(root.textContent).toContain(
      'El enlace de previsualización no existe, ha sido revocado o el artículo ya no está disponible.',
    );
    expect(root.textContent).not.toContain('Previsualización privada');
    expect(responseInit.status).toBe(404);
    expect(TestBed.inject(Title).getTitle()).toBe(
      'Previsualización no disponible — The Blast Beast',
    );
    expect(
      document.head
        .querySelector('meta[name="robots"]')
        ?.getAttribute('content'),
    ).toBe('noindex,follow');
  });

  it('marca estado 500 si la carga falla por un error del servidor', () => {
    createFixture({ article: null, status: 500 });

    expect(responseInit.status).toBe(500);
  });
});
