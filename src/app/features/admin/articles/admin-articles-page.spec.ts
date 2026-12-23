import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminArticlePage,
  AdminArticleSummary,
  AuthUser,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { AdminArticlesPage } from './admin-articles-page';

const draft: AdminArticleSummary = {
  id: 1,
  title: 'Borrador del redactor',
  slug: 'borrador-del-redactor',
  excerpt: 'Entradilla',
  status: 'draft',
  category: { id: 1, slug: 'noticias', name: 'Noticias' },
  cover: null,
  authorName: 'Redactor Uno',
  publishedAt: null,
  updatedAt: '2026-02-11T10:00:00Z',
  readingMinutes: 1,
  bands: [],
  tags: [],
};

const published: AdminArticleSummary = {
  ...draft,
  id: 2,
  title: 'Noticia publicada',
  slug: 'noticia-publicada',
  status: 'published',
  publishedAt: '2026-02-12T10:00:00Z',
};

const inReview: AdminArticleSummary = {
  ...draft,
  id: 3,
  title: 'Noticia en revisión',
  slug: 'noticia-en-revision',
  status: 'in_review',
  submittedAt: '2026-02-13T10:00:00Z',
};

const scheduled: AdminArticleSummary = {
  ...inReview,
  id: 4,
  title: 'Noticia programada',
  slug: 'noticia-programada',
  scheduledAt: '2026-03-01T09:00:00Z',
};

function pageOf(content: AdminArticleSummary[]): AdminArticlePage {
  return {
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
  };
}

const EDITOR_USER: AuthUser = {
  id: 7,
  email: 'redactor@theblastbeast.com',
  displayName: 'Redactor Uno',
  role: 'EDITOR',
};

const ADMIN_USER: AuthUser = {
  id: 1,
  email: 'redaccion@theblastbeast.com',
  displayName: 'Redacción Blast Beast',
  role: 'ADMIN',
};

describe('AdminArticlesPage', () => {
  const user = signal<AuthUser | null>(null);
  const isAdmin = computed(() => user()?.role === 'ADMIN');
  const listArticles = vi.fn();
  const publishArticle = vi.fn();
  const unpublishArticle = vi.fn();
  const archiveArticle = vi.fn();
  const deleteArticle = vi.fn();
  const returnToDraft = vi.fn();
  const cancelSchedule = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    user.set(null);
    listArticles.mockReturnValue(
      of(pageOf([draft, published, inReview, scheduled])),
    );
    await TestBed.configureTestingModule({
      imports: [AdminArticlesPage],
      providers: [
        provideRouter([
          { path: 'admin/articulos', component: AdminArticlesPage },
        ]),
        {
          provide: AdminApiService,
          useValue: {
            listArticles,
            publishArticle,
            unpublishArticle,
            archiveArticle,
            deleteArticle,
            returnToDraft,
            cancelSchedule,
          },
        },
        { provide: AuthService, useValue: { user, isAdmin } },
      ],
    }).compileComponents();
  });

  it('muestra «Mis artículos» al redactor, sin acciones editoriales, y solo deja editar borradores', () => {
    user.set(EDITOR_USER);
    const fixture = TestBed.createComponent(AdminArticlesPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Mis artículos');
    const buttons = [...root.querySelectorAll('button')].map(
      (button) => button.textContent?.trim() ?? '',
    );
    expect(buttons).not.toContain('Publicar');
    expect(buttons).not.toContain('Despublicar');
    expect(buttons).not.toContain('Archivar');
    expect(buttons).not.toContain('Eliminar');
    expect(buttons).not.toContain('Devolver a borrador');
    expect(buttons).not.toContain('Cancelar programación');

    const rows = [...root.querySelectorAll('ul > li')];
    expect(rows).toHaveLength(4);
    expect(rows[0].textContent).toContain('Editar');
    expect(rows[1].textContent).toContain('Ver');
    expect(rows[1].textContent).not.toContain('Editar');
    expect(rows[2].textContent).toContain('En revisión');
    expect(rows[2].textContent).toContain('Ver');
    expect(rows[2].textContent).not.toContain('Editar');
    expect(rows[3].textContent).toContain('Programado');
    expect(rows[3].textContent).toContain('Ver');
  });

  it('muestra «Artículos» y todas las acciones al administrador', () => {
    user.set(ADMIN_USER);
    const fixture = TestBed.createComponent(AdminArticlesPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Artículos');
    const buttons = [...root.querySelectorAll('button')].map(
      (button) => button.textContent?.trim() ?? '',
    );
    expect(buttons).toContain('Publicar');
    expect(buttons).toContain('Despublicar');
    expect(buttons).toContain('Archivar');
    expect(buttons).toContain('Eliminar');
    expect(buttons).toContain('Devolver a borrador');
    expect(buttons).toContain('Cancelar programación');

    const rows = [...root.querySelectorAll('ul > li')];
    expect(rows[2].textContent).toContain('En revisión');
    expect(rows[2].textContent).toContain('Devolver a borrador');
    expect(rows[2].textContent).toContain('Publicar');
    expect(rows[2].textContent).not.toContain('Cancelar programación');
    expect(rows[3].textContent).toContain('Cancelar programación');
    expect(rows[3].textContent).toContain('Programado');
  });

  it('ofrece el filtro «En revisión» y lee ?status= al iniciar', async () => {
    user.set(ADMIN_USER);
    const harness = await RouterTestingHarness.create(
      '/admin/articulos?status=in_review',
    );
    harness.detectChanges();
    const root = harness.routeNativeElement;
    if (!root) {
      throw new Error('No se renderizó el listado de artículos');
    }

    expect(listArticles).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      status: 'in_review',
      q: undefined,
    });
    const select = root.querySelector<HTMLSelectElement>('#admin-status');
    expect(select?.value).toBe('in_review');
    expect(
      [...(select?.options ?? [])].map((option) => option.value),
    ).toContain('in_review');
  });

  it('devuelve a borrador un artículo en revisión y cancela una programación', () => {
    user.set(ADMIN_USER);
    returnToDraft.mockReturnValue(of({}));
    cancelSchedule.mockReturnValue(of({}));
    const fixture = TestBed.createComponent(AdminArticlesPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    rowButton(root, inReview.title, 'Devolver a borrador').click();
    fixture.detectChanges();
    expect(returnToDraft).toHaveBeenCalledWith(inReview.id);
    expect(root.textContent).toContain('Artículo devuelto a borrador');
    expect(listArticles).toHaveBeenCalledTimes(2);

    rowButton(root, scheduled.title, 'Cancelar programación').click();
    fixture.detectChanges();
    expect(cancelSchedule).toHaveBeenCalledWith(scheduled.id);
    expect(root.textContent).toContain('Programación cancelada');
  });

  it('publica directamente desde borrador o revisión y despublica/archiva/elimina', () => {
    user.set(ADMIN_USER);
    publishArticle.mockReturnValue(of({}));
    unpublishArticle.mockReturnValue(of({}));
    archiveArticle.mockReturnValue(of({}));
    deleteArticle.mockReturnValue(of(void 0));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(AdminArticlesPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    rowButton(root, inReview.title, 'Publicar').click();
    fixture.detectChanges();
    expect(publishArticle).toHaveBeenCalledWith(inReview.id);
    expect(root.textContent).toContain('Artículo publicado');

    rowButton(root, published.title, 'Despublicar').click();
    fixture.detectChanges();
    expect(unpublishArticle).toHaveBeenCalledWith(published.id);

    rowButton(root, draft.title, 'Archivar').click();
    fixture.detectChanges();
    expect(archiveArticle).toHaveBeenCalledWith(draft.id);
    expect(root.textContent).toContain('Artículo archivado');

    rowButton(root, draft.title, 'Eliminar').click();
    fixture.detectChanges();
    expect(deleteArticle).toHaveBeenCalledWith(draft.id);
    expect(root.textContent).toContain('Artículo eliminado');
  });
});

function rowButton(
  root: Element,
  rowTitle: string,
  buttonText: string,
): HTMLButtonElement {
  const row = [...root.querySelectorAll('ul > li')].find((item) =>
    item.textContent?.includes(rowTitle),
  );
  if (!row) {
    throw new Error(`No se encontró la fila de ${rowTitle}`);
  }
  const button = [...row.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === buttonText,
  );
  if (!button) {
    throw new Error(`No se encontró el botón ${buttonText} en ${rowTitle}`);
  }
  return button;
}
