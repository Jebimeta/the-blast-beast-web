import { computed, signal } from '@angular/core';
import {
  TestBed,
  type ComponentFixture,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminArticleDetail,
  ArticleWriteRequest,
  AuthUser,
  CategoryAdmin,
  PreviewLinkResponse,
} from '../../../core/api/admin.models';
import type { MediaSummary } from '../../../core/api/article.models';
import { AuthService } from '../../../core/api/auth.service';
import { ArticleEditorPage } from './article-editor-page';

const CATEGORY: CategoryAdmin = {
  id: 1,
  slug: 'noticias',
  name: 'Noticias',
  sortOrder: 1,
  articleCount: 3,
};

const cover: MediaSummary = {
  id: 3,
  kind: 'original',
  url: 'http://localhost:8088/media/cover-original.jpg',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 800,
  altText: 'Portada de prueba',
  credit: 'Foto de prueba',
  variants: [
    {
      kind: 'thumb',
      url: 'http://localhost:8088/media/cover-thumb.jpg',
      mimeType: 'image/jpeg',
      width: 640,
      height: 360,
      bytes: 1000,
    },
  ],
};

function detail(
  overrides: Partial<AdminArticleDetail> = {},
): AdminArticleDetail {
  return {
    id: 5,
    slug: 'borrador-de-prueba',
    title: 'Borrador de prueba',
    excerpt: 'Entradilla de prueba del borrador.',
    bodyMd: '## Cuerpo\n\nContenido de prueba del borrador.',
    bodyHtml: '<h2>Cuerpo</h2><p>Contenido de prueba del borrador.</p>',
    status: 'draft',
    category: { id: 1, slug: 'noticias', name: 'Noticias' },
    authorName: 'Redactor Uno',
    publishedAt: null,
    submittedAt: null,
    scheduledAt: null,
    updatedAt: '2026-02-11T10:00:00Z',
    createdAt: '2026-02-10T10:00:00Z',
    readingMinutes: 2,
    cover,
    bands: [],
    tags: [],
    previewActive: false,
    seoTitle: null,
    seoDescription: null,
    canonicalUrl: null,
    ...overrides,
  };
}

const PAYLOAD: ArticleWriteRequest = {
  title: 'Borrador de prueba',
  slug: 'borrador-de-prueba',
  excerpt: 'Entradilla de prueba del borrador.',
  bodyMd: '## Cuerpo\n\nContenido de prueba del borrador.',
  categoryId: 1,
  bandNames: [],
  tagNames: [],
  seoTitle: null,
  seoDescription: null,
  canonicalUrl: null,
};

const ADMIN_USER: AuthUser = {
  id: 1,
  email: 'redaccion@theblastbeast.com',
  displayName: 'Redacción Blast Beast',
  role: 'ADMIN',
};

const EDITOR_USER: AuthUser = {
  id: 7,
  email: 'redactor@theblastbeast.com',
  displayName: 'Redactor Uno',
  role: 'EDITOR',
};

describe('ArticleEditorPage', () => {
  const user = signal<AuthUser | null>(null);
  const isAdmin = computed(() => user()?.role === 'ADMIN');
  const routeMock: { paramMap: Observable<ReturnType<typeof convertToParamMap>> } = {
    paramMap: of(convertToParamMap({})),
  };
  const api = {
    listCategories: vi.fn(),
    getArticle: vi.fn(),
    createArticle: vi.fn(),
    updateArticle: vi.fn(),
    deleteArticle: vi.fn(),
    uploadArticleCover: vi.fn(),
    updateArticleCover: vi.fn(),
    deleteArticleCover: vi.fn(),
    submitReview: vi.fn(),
    returnToDraft: vi.fn(),
    scheduleArticle: vi.fn(),
    cancelSchedule: vi.fn(),
    createPreviewLink: vi.fn(),
    revokePreviewLink: vi.fn(),
    publishArticle: vi.fn(),
    unpublishArticle: vi.fn(),
    archiveArticle: vi.fn(),
    listRevisions: vi.fn(),
    restoreRevision: vi.fn(),
    previewMarkdown: vi.fn(),
    generateSocialSummary: vi.fn(),
  };
  let router: Router;

  const originalClipboard = Object.getOwnPropertyDescriptor(
    navigator,
    'clipboard',
  );
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'scrollIntoView',
  );
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(
    URL,
    'createObjectURL',
  );
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(
    URL,
    'revokeObjectURL',
  );

  beforeEach(async () => {
    vi.resetAllMocks();
    user.set(null);
    routeMock.paramMap = of(convertToParamMap({}));
    api.listCategories.mockReturnValue(of([CATEGORY]));
    api.listRevisions.mockReturnValue(of([]));
    api.previewMarkdown.mockReturnValue(of({ bodyHtml: '<p>Vista</p>' }));

    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock-cover'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    await TestBed.configureTestingModule({
      imports: [ArticleEditorPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: AdminApiService, useValue: api },
        { provide: AuthService, useValue: { isAdmin } },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    if (originalScrollIntoView) {
      Object.defineProperty(
        Element.prototype,
        'scrollIntoView',
        originalScrollIntoView,
      );
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
  });

  function openArticle(
    article: AdminArticleDetail,
    role: 'ADMIN' | 'EDITOR' = 'ADMIN',
  ): ComponentFixture<ArticleEditorPage> {
    user.set(role === 'ADMIN' ? ADMIN_USER : EDITOR_USER);
    routeMock.paramMap = of(convertToParamMap({ id: String(article.id) }));
    api.getArticle.mockReturnValue(of(article));
    const fixture = TestBed.createComponent(ArticleEditorPage);
    fixture.detectChanges();
    return fixture;
  }

  function openNew(role: 'ADMIN' | 'EDITOR' = 'EDITOR'): ComponentFixture<ArticleEditorPage> {
    user.set(role === 'ADMIN' ? ADMIN_USER : EDITOR_USER);
    routeMock.paramMap = of(convertToParamMap({}));
    const fixture = TestBed.createComponent(ArticleEditorPage);
    fixture.detectChanges();
    return fixture;
  }

  it('carga el borrador para administración con programación y preview disponibles', () => {
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    expect(api.getArticle).toHaveBeenCalledWith(5);
    expect(api.listRevisions).toHaveBeenCalledWith(5);
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Editar artículo',
    );
    expect(root.textContent).toContain('Borrador');
    expect(root.querySelector<HTMLInputElement>('#title')?.value).toBe(
      'Borrador de prueba',
    );
    expect(root.querySelector<HTMLInputElement>('#coverAlt')?.value).toBe(
      'Portada de prueba',
    );
    const coverImg = root.querySelector<HTMLImageElement>('#cover-panel img');
    expect(coverImg?.getAttribute('src')).toBe(
      'http://localhost:8088/media/cover-thumb.jpg',
    );
    expect(coverImg?.getAttribute('alt')).toBe('Portada de prueba');

    const texts = buttonTexts(root);
    expect(texts).toContain('Guardar borrador');
    expect(texts).toContain('Publicar');
    expect(texts).toContain('Archivar');
    expect(texts).toContain('Programar');
    expect(texts).toContain('Crear enlace');
    expect(texts).not.toContain('Enviar a revisión');
    expect(texts).not.toContain('Devolver a borrador');
    expect(texts).not.toContain('Cancelar programación');
    expect(texts).not.toContain('Despublicar');

    expect(root.querySelector('#schedule-panel')).not.toBeNull();
    expect(root.querySelector('#scheduledAt')).not.toBeNull();
    expect(root.querySelector('#social-panel')).not.toBeNull();
    const previewPanel = root.querySelector('#preview-link-panel');
    expect(previewPanel?.textContent).toContain('Sin enlace');
    expect(root.querySelector('#preview-link-url')).toBeNull();
  });

  it('guarda el borrador con los datos del formulario', () => {
    api.updateArticle.mockReturnValue(of(detail()));
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Guardar borrador');
    fixture.detectChanges();

    expect(api.updateArticle).toHaveBeenCalledWith(5, PAYLOAD);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Borrador guardado',
    );
  });

  it('permite a administración devolver a borrador un artículo en revisión', () => {
    const inReview = detail({
      status: 'in_review',
      submittedAt: '2026-02-12T08:00:00Z',
    });
    api.returnToDraft.mockReturnValue(of(detail()));
    const fixture = openArticle(inReview, 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('En revisión');
    expect(root.textContent).toContain('Enviado a revisión:');
    expect(buttonTexts(root)).toContain('Devolver a borrador');
    expect(buttonTexts(root)).toContain('Publicar');

    click(root, 'Devolver a borrador');
    fixture.detectChanges();

    expect(api.returnToDraft).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo devuelto a borrador',
    );
    expect(buttonTexts(root)).not.toContain('Devolver a borrador');
  });

  it('programa y cancela la publicación con validación de fecha', () => {
    const raw = '2026-03-01T10:00';
    const expectedIso = new Date(raw).toISOString();
    api.scheduleArticle.mockReturnValue(
      of(
        detail({
          status: 'in_review',
          submittedAt: '2026-02-12T10:00:00Z',
          scheduledAt: '2026-03-01T09:00:00Z',
        }),
      ),
    );
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Programar');
    fixture.detectChanges();
    expect(api.scheduleArticle).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Elige una fecha y hora para programar la publicación.',
    );

    const input = root.querySelector<HTMLInputElement>('#scheduledAt');
    if (!input) {
      throw new Error('No se encontró el campo de programación');
    }
    input.value = raw;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    click(root, 'Programar');
    fixture.detectChanges();

    expect(api.scheduleArticle).toHaveBeenCalledWith(5, {
      scheduledAt: expectedIso,
    });
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Publicación programada',
    );
    expect(root.textContent).toContain('Programado para');
    expect(buttonTexts(root)).toContain('Cancelar programación');
    expect(buttonTexts(root)).toContain('Devolver a borrador');
    expect(root.querySelector<HTMLInputElement>('#scheduledAt')?.value).toBe('');

    api.cancelSchedule.mockReturnValue(
      of(detail({ status: 'in_review', submittedAt: '2026-02-12T10:00:00Z' })),
    );
    click(root, 'Cancelar programación');
    fixture.detectChanges();

    expect(api.cancelSchedule).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Programación cancelada',
    );
    expect(buttonTexts(root)).not.toContain('Cancelar programación');
    expect(root.textContent).not.toContain('Programado para');
  });

  it('publica, despublica, archiva y elimina desde el editor como administración', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigateSpy = vi
      .spyOn(router, 'navigate')
      .mockResolvedValue(true);
    api.updateArticle.mockReturnValue(of(detail()));
    api.publishArticle.mockReturnValue(
      of(
        detail({
          status: 'published',
          publishedAt: '2026-02-12T10:00:00Z',
        }),
      ),
    );
    api.unpublishArticle.mockReturnValue(of(detail()));
    api.archiveArticle.mockReturnValue(of(detail({ status: 'archived' })));
    api.deleteArticle.mockReturnValue(of(void 0));
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Publicar');
    fixture.detectChanges();
    expect(api.updateArticle).toHaveBeenCalledWith(5, PAYLOAD);
    expect(api.publishArticle).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo publicado',
    );
    expect(buttonTexts(root)).toContain('Despublicar');
    expect(buttonTexts(root)).not.toContain('Publicar');

    click(root, 'Despublicar');
    fixture.detectChanges();
    expect(api.unpublishArticle).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo devuelto a borrador',
    );

    click(root, 'Archivar');
    fixture.detectChanges();
    expect(api.archiveArticle).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo archivado',
    );

    click(root, 'Eliminar artículo');
    fixture.detectChanges();
    expect(api.deleteArticle).toHaveBeenCalledWith(5);
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/articulos']);
  });

  it('el redactor guarda y envía su borrador a revisión; después queda en solo lectura', () => {
    api.updateArticle.mockReturnValue(of(detail()));
    api.submitReview.mockReturnValue(
      of(
        detail({
          status: 'in_review',
          submittedAt: '2026-02-12T10:00:00Z',
        }),
      ),
    );
    const fixture = openArticle(detail(), 'EDITOR');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain(
      'Como redactor, los cambios se guardan como borrador.',
    );
    const initialButtons = buttonTexts(root);
    expect(initialButtons).toContain('Guardar borrador');
    expect(initialButtons).toContain('Enviar a revisión');
    expect(initialButtons).toContain('Crear enlace');
    expect(initialButtons).not.toContain('Publicar');
    expect(initialButtons).not.toContain('Programar');
    expect(root.querySelector('#schedule-panel')).toBeNull();
    expect(root.querySelector('#social-panel')).toBeNull();
    expect(root.querySelector('#preview-link-panel')).not.toBeNull();

    click(root, 'Enviar a revisión');
    fixture.detectChanges();

    expect(api.updateArticle).toHaveBeenCalledWith(5, PAYLOAD);
    expect(api.submitReview).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo enviado a revisión',
    );
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Ver artículo');
    expect(root.textContent).toContain(
      'Este artículo está en revisión y se muestra en solo lectura.',
    );
    expect(root.querySelector<HTMLInputElement>('#title')?.disabled).toBe(true);
    expect(buttonTexts(root)).not.toContain('Enviar a revisión');
    expect(buttonTexts(root)).not.toContain('Guardar borrador');
    expect(root.textContent).toContain(
      'Solo lectura. No puedes modificar este artículo.',
    );
  });

  it('no envía a revisión un borrador sin portada', () => {
    const fixture = openArticle(detail({ cover: null }), 'EDITOR');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Enviar a revisión');
    fixture.detectChanges();

    expect(api.updateArticle).not.toHaveBeenCalled();
    expect(api.submitReview).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Añade una portada antes de enviar a revisión.',
    );
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Editar artículo',
    );
  });

  it('conserva el borrador y muestra el error si falla el envío tras guardar', () => {
    api.updateArticle.mockReturnValue(of(detail()));
    api.submitReview.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'El artículo no está listo para revisión',
          code: 'ART-005',
        },
      })),
    );
    const fixture = openArticle(detail(), 'EDITOR');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Enviar a revisión');
    fixture.detectChanges();

    expect(api.updateArticle).toHaveBeenCalledWith(5, PAYLOAD);
    expect(api.submitReview).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'El artículo no está listo para revisión',
    );
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Editar artículo',
    );
    expect(root.querySelector<HTMLInputElement>('#title')?.disabled).toBe(false);
    expect(buttonTexts(root)).toContain('Enviar a revisión');
  });

  it('al crear un artículo nuevo sube la portada antes de enviarlo a revisión', () => {
    const file = new File(['imagen'], 'portada.jpg', { type: 'image/jpeg' });
    const created = detail({
      id: 9,
      slug: 'nuevo-borrador',
      title: 'Nuevo borrador',
      excerpt: 'Entradilla válida para el nuevo borrador.',
      bodyMd: 'Contenido de prueba del borrador nuevo.',
      cover: null,
    });
    const withCover = detail({
      ...created,
      cover,
    });
    const inReview = detail({
      ...withCover,
      status: 'in_review',
      submittedAt: '2026-02-12T10:00:00Z',
    });
    api.createArticle.mockReturnValue(of(created));
    api.uploadArticleCover.mockReturnValue(of(withCover));
    api.submitReview.mockReturnValue(of(inReview));
    const navigateSpy = vi
      .spyOn(router, 'navigate')
      .mockResolvedValue(true);
    const fixture = openNew('EDITOR');
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#title', 'Nuevo borrador');
    fill(root, '#excerpt', 'Entradilla válida para el nuevo borrador.');
    fill(root, '#bodyMd', 'Contenido de prueba del borrador nuevo.');
    selectCover(fixture, file);
    fixture.detectChanges();

    expect(api.createArticle).not.toHaveBeenCalled();
    expect(api.uploadArticleCover).not.toHaveBeenCalled();
    click(root, 'Enviar a revisión');
    fixture.detectChanges();

    expect(api.createArticle).toHaveBeenCalledWith({
      title: 'Nuevo borrador',
      slug: null,
      excerpt: 'Entradilla válida para el nuevo borrador.',
      bodyMd: 'Contenido de prueba del borrador nuevo.',
      categoryId: 1,
      bandNames: [],
      tagNames: [],
      seoTitle: null,
      seoDescription: null,
      canonicalUrl: null,
    });
    expect(api.uploadArticleCover).toHaveBeenCalledWith(9, file, null, null);
    expect(api.submitReview).toHaveBeenCalledWith(9);
    expect(api.createArticle.mock.invocationCallOrder[0]).toBeLessThan(
      api.uploadArticleCover.mock.invocationCallOrder[0],
    );
    expect(api.uploadArticleCover.mock.invocationCallOrder[0]).toBeLessThan(
      api.submitReview.mock.invocationCallOrder[0],
    );
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/articulos', 9], {
      replaceUrl: true,
    });
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Artículo enviado a revisión',
    );
  });

  it('si falla la subida de portada al enviar un artículo nuevo conserva el borrador', () => {
    const file = new File(['imagen'], 'portada.jpg', { type: 'image/jpeg' });
    const created = detail({
      id: 9,
      slug: 'nuevo-borrador',
      title: 'Nuevo borrador',
      excerpt: 'Entradilla válida para el nuevo borrador.',
      bodyMd: 'Contenido de prueba del borrador nuevo.',
      cover: null,
    });
    api.createArticle.mockReturnValue(of(created));
    api.uploadArticleCover.mockReturnValue(
      throwError(() => ({
        error: { detail: 'No se pudo subir la portada', code: 'MED-001' },
      })),
    );
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = openNew('EDITOR');
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#title', 'Nuevo borrador');
    fill(root, '#excerpt', 'Entradilla válida para el nuevo borrador.');
    fill(root, '#bodyMd', 'Contenido de prueba del borrador nuevo.');
    selectCover(fixture, file);
    fixture.detectChanges();
    click(root, 'Enviar a revisión');
    fixture.detectChanges();

    expect(api.createArticle).toHaveBeenCalledOnce();
    expect(api.uploadArticleCover).toHaveBeenCalledWith(9, file, null, null);
    expect(api.submitReview).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No se envió a revisión: la portada no se pudo subir. El artículo sigue en borrador.',
    );
    expect(buttonTexts(root)).toContain('Enviar a revisión');
  });

  it('muestra en solo lectura un artículo publicado al redactor', () => {
    const fixture = openArticle(
      detail({
        status: 'published',
        publishedAt: '2026-02-12T10:00:00Z',
      }),
      'EDITOR',
    );
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Ver artículo');
    expect(root.textContent).toContain(
      'Este artículo ya no es un borrador y se muestra en solo lectura.',
    );
    expect(root.querySelector<HTMLInputElement>('#title')?.disabled).toBe(true);
    expect(buttonTexts(root)).not.toContain('Enviar a revisión');
    expect(buttonTexts(root)).not.toContain('Guardar borrador');
    expect(buttonTexts(root)).toContain('Crear enlace');
  });

  it('crea, copia, regenera y revoca el enlace de previsualización', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const firstUrl = 'http://localhost:8088/previsualizacion/token-1';
    const secondUrl = 'http://localhost:8088/previsualizacion/token-2';
    api.createPreviewLink
      .mockReturnValueOnce(
        of<PreviewLinkResponse>({
          url: firstUrl,
          createdAt: '2026-02-12T10:00:00Z',
        }),
      )
      .mockReturnValueOnce(
        of<PreviewLinkResponse>({
          url: secondUrl,
          createdAt: '2026-02-12T10:05:00Z',
        }),
      );
    api.revokePreviewLink.mockReturnValue(of(void 0));
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('#preview-link-panel')?.textContent).toContain(
      'Sin enlace',
    );
    click(root, 'Crear enlace');
    fixture.detectChanges();

    expect(api.createPreviewLink).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Enlace de previsualización creado',
    );
    expect(root.querySelector('#preview-link-panel')?.textContent).toContain(
      'Enlace activo',
    );
    const input = root.querySelector<HTMLInputElement>('#preview-link-url');
    expect(input?.value).toBe(firstUrl);
    expect(input?.readOnly).toBe(true);
    expect(buttonTexts(root)).toContain('Regenerar enlace');
    expect(buttonTexts(root)).toContain('Revocar enlace');
    expect(buttonTexts(root)).toContain('Copiar enlace');
    const openLink = [...root.querySelectorAll('a')].find(
      (link) => link.textContent?.trim() === 'Abrir ↗',
    );
    expect(openLink?.getAttribute('href')).toBe(firstUrl);
    expect(openLink?.getAttribute('target')).toBe('_blank');

    click(root, 'Copiar enlace');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith(firstUrl);
    expect(buttonTexts(root)).toContain('Enlace copiado');

    click(root, 'Regenerar enlace');
    fixture.detectChanges();
    expect(api.createPreviewLink).toHaveBeenCalledTimes(2);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Enlace de previsualización regenerado',
    );
    expect(
      root.querySelector<HTMLInputElement>('#preview-link-url')?.value,
    ).toBe(secondUrl);

    click(root, 'Revocar enlace');
    fixture.detectChanges();
    expect(api.revokePreviewLink).toHaveBeenCalledWith(5);
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Enlace de previsualización revocado',
    );
    expect(root.querySelector('#preview-link-panel')?.textContent).toContain(
      'Sin enlace',
    );
    expect(root.querySelector('#preview-link-url')).toBeNull();
    expect(buttonTexts(root)).toContain('Crear enlace');
    expect(buttonTexts(root)).not.toContain('Revocar enlace');
  });

  it('si el enlace sigue activo tras recargar pide regenerarlo para copiar la URL', () => {
    const fixture = openArticle(detail({ previewActive: true }), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;
    const panel = root.querySelector('#preview-link-panel');

    expect(panel?.textContent).toContain('Enlace activo');
    expect(panel?.textContent).toContain(
      'Hay un enlace activo, pero por seguridad no se vuelve a mostrar.',
    );
    expect(root.querySelector('#preview-link-url')).toBeNull();
    expect(buttonTexts(root)).toContain('Regenerar enlace');
    expect(buttonTexts(root)).toContain('Revocar enlace');
    expect(buttonTexts(root)).not.toContain('Crear enlace');
  });

  it('muestra el error de la API en el panel de previsualización', () => {
    api.createPreviewLink.mockReturnValue(
      throwError(() => ({
        error: { detail: 'No se pudo guardar el enlace', code: 'ART-009' },
      })),
    );
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Crear enlace');
    fixture.detectChanges();

    expect(
      root.querySelector('#preview-link-panel [role="alert"]')?.textContent,
    ).toContain('No se pudo guardar el enlace');
    expect(root.querySelector('#preview-link-panel')?.textContent).toContain(
      'Sin enlace',
    );
  });

  it('bloquea el resto de acciones mientras hay una operación en curso', () => {
    const pending = new Subject<PreviewLinkResponse>();
    api.createPreviewLink.mockReturnValue(pending);
    const fixture = openArticle(detail(), 'ADMIN');
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Crear enlace');
    fixture.detectChanges();

    expect(buttonTexts(root)).toContain('Generando…');
    expect(
      allButtons(root, 'Guardar borrador').every((item) => item.disabled),
    ).toBe(true);
    expect(allButtons(root, 'Publicar').every((item) => item.disabled)).toBe(
      true,
    );
    expect(allButtons(root, 'Programar').every((item) => item.disabled)).toBe(
      true,
    );
    expect(root.querySelector<HTMLInputElement>('#scheduledAt')?.disabled).toBe(
      true,
    );

    const component = fixture.componentInstance as unknown as {
      save(silent?: boolean): void;
      publish(): void;
      createPreviewLink(): void;
    };
    component.save();
    component.publish();
    component.createPreviewLink();
    expect(api.updateArticle).not.toHaveBeenCalled();
    expect(api.publishArticle).not.toHaveBeenCalled();
    expect(api.createPreviewLink).toHaveBeenCalledOnce();

    pending.next({
      url: 'http://localhost:8088/previsualizacion/token-3',
      createdAt: '2026-02-12T10:00:00Z',
    });
    pending.complete();
    fixture.detectChanges();

    expect(buttonTexts(root)).not.toContain('Generando…');
    expect(buttonTexts(root)).toContain('Regenerar enlace');
    expect(
      allButtons(root, 'Guardar borrador').every((item) => !item.disabled),
    ).toBe(true);
  });
});

function buttonTexts(root: Element): string[] {
  return [...root.querySelectorAll('button')].map(
    (button) => button.textContent?.trim() ?? '',
  );
}

function allButtons(root: Element, text: string): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter(
    (button) => button.textContent?.trim() === text,
  ) as HTMLButtonElement[];
}

function click(root: Element, text: string): void {
  const match = allButtons(root, text)[0];
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  match.click();
}

function fill(root: Element, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    selector,
  );
  if (!input) {
    throw new Error(`No se encontró ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function selectCover(
  fixture: ComponentFixture<ArticleEditorPage>,
  file: File,
): void {
  const component = fixture.componentInstance as unknown as {
    onCoverSelected(event: Event): void;
  };
  component.onCoverSelected({
    target: { files: [file], value: '' },
  } as unknown as Event);
}
