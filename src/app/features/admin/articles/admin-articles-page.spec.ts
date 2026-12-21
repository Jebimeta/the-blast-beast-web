import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  const listArticles = vi.fn(() => of(pageOf([draft, published])));

  beforeEach(async () => {
    listArticles.mockClear();
    user.set(null);
    await TestBed.configureTestingModule({
      imports: [AdminArticlesPage],
      providers: [
        provideRouter([]),
        { provide: AdminApiService, useValue: { listArticles } },
        { provide: AuthService, useValue: { user, isAdmin } },
      ],
    }).compileComponents();
  });

  it('muestra «Mis artículos» al redactor, sin acciones editoriales', () => {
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

    const rows = [...root.querySelectorAll('ul > li')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Editar');
    expect(rows[1].textContent).toContain('Ver');
    expect(rows[1].textContent).not.toContain('Editar');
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
  });
});
