import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminArticleSummary,
  AdminDashboard,
  AuthUser,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import type { ReleaseSummary } from '../../../core/api/release.models';
import { AdminDashboardPage } from './admin-dashboard-page';

function article(
  overrides: Partial<AdminArticleSummary> = {},
): AdminArticleSummary {
  return {
    id: 1,
    slug: 'titulo-de-prueba',
    title: 'Título de prueba',
    excerpt: 'Entradilla de prueba',
    status: 'draft',
    category: { id: 1, slug: 'noticias', name: 'Noticias' },
    authorName: 'Redactor Uno',
    publishedAt: null,
    updatedAt: '2026-02-11T10:00:00Z',
    readingMinutes: 2,
    bands: [],
    tags: [],
    ...overrides,
  };
}

function release(overrides: Partial<ReleaseSummary> = {}): ReleaseSummary {
  return {
    id: 5,
    slug: 'nuevo-disco',
    title: 'Nuevo disco',
    artistName: 'Banda X',
    type: 'album',
    releaseDate: '2026-04-10',
    featured: false,
    ...overrides,
  };
}

function dashboard(overrides: Partial<AdminDashboard> = {}): AdminDashboard {
  return {
    draftsCount: 6,
    inReviewCount: 1,
    scheduledCount: 1,
    missingCoverCount: 1,
    missingAltCount: 0,
    drafts: [
      article({ id: 1, title: 'Borrador uno' }),
      article({ id: 2, title: 'Borrador dos' }),
    ],
    inReview: [
      article({
        id: 3,
        title: 'En revisión uno',
        status: 'in_review',
        submittedAt: '2026-02-12T10:00:00Z',
      }),
    ],
    scheduled: [
      article({
        id: 4,
        title: 'Programado uno',
        status: 'in_review',
        scheduledAt: '2026-03-01T09:00:00Z',
      }),
    ],
    missingCover: [article({ id: 5, title: 'Sin portada uno', cover: null })],
    missingAlt: [],
    upcomingReleases: [release()],
    ...overrides,
  };
}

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

function statValue(root: Element, label: string): string {
  const card = [...root.querySelectorAll('dl > div')].find(
    (item) => item.querySelector('dt')?.textContent?.trim() === label,
  );
  return card?.querySelector('dd')?.textContent?.trim() ?? '';
}

function section(root: Element, title: string): HTMLElement {
  const match = [...root.querySelectorAll('section[aria-labelledby]')].find(
    (candidate) => candidate.querySelector('h2')?.textContent?.trim() === title,
  );
  if (!(match instanceof HTMLElement)) {
    throw new Error(`No se encontró la sección ${title}`);
  }
  return match;
}

function button(root: Element, text: string): HTMLButtonElement {
  const match = [...root.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  return match;
}

describe('AdminDashboardPage', () => {
  const user = signal<AuthUser | null>(null);
  const isAdmin = computed(() => user()?.role === 'ADMIN');
  const getDashboard = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    user.set(null);
    getDashboard.mockReturnValue(of(dashboard()));
    await TestBed.configureTestingModule({
      imports: [AdminDashboardPage],
      providers: [
        provideRouter([]),
        { provide: AdminApiService, useValue: { getDashboard } },
        { provide: AuthService, useValue: { isAdmin } },
      ],
    }).compileComponents();
  });

  it('muestra el resumen global al administrador con contadores, secciones y lanzamientos', () => {
    user.set(ADMIN_USER);
    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(getDashboard).toHaveBeenCalledOnce();
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Resumen editorial',
    );
    expect(root.textContent).toContain(
      'Estado global de los artículos y de los próximos lanzamientos.',
    );
    expect(statValue(root, 'Borradores')).toBe('6');
    expect(statValue(root, 'En revisión')).toBe('1');
    expect(statValue(root, 'Programados')).toBe('1');
    expect(statValue(root, 'Sin portada')).toBe('1');
    expect(statValue(root, 'Sin texto alternativo')).toBe('0');

    const drafts = section(root, 'Borradores pendientes');
    expect(drafts.textContent).toContain('Borrador uno');
    expect(drafts.textContent).toContain('Borrador dos');
    expect(drafts.textContent).toContain('Mostrando los 2 más recientes');
    expect(
      [...drafts.querySelectorAll('a')].find(
        (link) => link.textContent?.trim() === 'Borrador uno',
      )?.getAttribute('href'),
    ).toBe('/admin/articulos/1');
    expect(
      [...drafts.querySelectorAll('a')]
        .find((link) => link.textContent?.trim() === 'Ver artículos →')
        ?.getAttribute('href'),
    ).toContain('status=draft');

    const inReview = section(root, 'En revisión');
    expect(inReview.textContent).toContain('En revisión uno');
    expect(inReview.textContent).not.toContain('Mostrando los');

    const scheduled = section(root, 'Programados próximamente');
    expect(scheduled.textContent).toContain('Programado uno');
    expect(scheduled.textContent).toContain('Programado 01 mar 2026, 10:00');

    const missingCover = section(root, 'Sin portada');
    expect(missingCover.textContent).toContain('Sin portada uno');

    const missingAlt = section(root, 'Sin texto alternativo');
    expect(missingAlt.textContent).toContain(
      'Todas las portadas tienen texto alternativo.',
    );

    const releases = section(root, 'Lanzamientos próximos');
    expect(releases.textContent).toContain('Nuevo disco');
    expect(releases.textContent).toContain('Banda X');
    expect(releases.textContent).toContain('Álbum');
    expect(releases.textContent).toContain('10 abr 2026');

    const newArticleLinks = [...root.querySelectorAll('a')].filter(
      (link) => link.textContent?.trim() === 'Nuevo artículo →',
    );
    expect(newArticleLinks).toHaveLength(2);
  });

  it('limita el editor a sus artículos y oculta las acciones de administración', () => {
    user.set(EDITOR_USER);
    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain(
      'Estado de tus artículos y de los próximos lanzamientos.',
    );
    const newArticleLinks = [...root.querySelectorAll('a')].filter(
      (link) => link.textContent?.trim() === 'Nuevo artículo →',
    );
    expect(newArticleLinks).toHaveLength(0);
    expect(root.textContent).toContain('Borrador uno');
  });

  it('muestra los estados vacíos cuando no hay trabajo pendiente', () => {
    user.set(ADMIN_USER);
    getDashboard.mockReturnValue(
      of(
        dashboard({
          draftsCount: 0,
          inReviewCount: 0,
          scheduledCount: 0,
          missingCoverCount: 0,
          missingAltCount: 0,
          drafts: [],
          inReview: [],
          scheduled: [],
          missingCover: [],
          missingAlt: [],
          upcomingReleases: [],
        }),
      ),
    );
    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(statValue(root, 'Borradores')).toBe('0');
    expect(root.textContent).toContain('No hay borradores pendientes.');
    expect(root.textContent).toContain('No hay artículos en revisión.');
    expect(root.textContent).toContain('No hay publicaciones programadas.');
    expect(root.textContent).toContain(
      'Todos los artículos activos tienen portada.',
    );
    expect(root.textContent).toContain(
      'Todas las portadas tienen texto alternativo.',
    );
    expect(root.textContent).toContain(
      'No hay lanzamientos próximos en el radar.',
    );
  });

  it('muestra el detalle del error si la API falla', () => {
    user.set(ADMIN_USER);
    getDashboard.mockReturnValue(
      throwError(() => ({
        error: { detail: 'No hay conexión con el panel', code: 'SYS-001' },
      })),
    );
    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No hay conexión con el panel',
    );
    expect(root.querySelector('dl')).toBeNull();
  });

  it('recarga el resumen al pulsar Actualizar', () => {
    user.set(ADMIN_USER);
    getDashboard
      .mockReturnValueOnce(of(dashboard()))
      .mockReturnValueOnce(of(dashboard({ draftsCount: 9 })));
    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(statValue(root, 'Borradores')).toBe('6');
    button(root, 'Actualizar').click();
    fixture.detectChanges();

    expect(getDashboard).toHaveBeenCalledTimes(2);
    expect(statValue(root, 'Borradores')).toBe('9');
  });
});
