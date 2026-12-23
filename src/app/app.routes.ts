import { inject } from '@angular/core';
import {
  type RedirectFunction,
  Router,
  type Routes,
  type UrlTree,
} from '@angular/router';
import { adminGuard } from './core/auth/admin.guard';
import { adminOnlyGuard } from './core/auth/admin-only.guard';
import {
  articleDetailResolver,
  articleListResolver,
} from './features/articles/article.resolvers';
import { agendaResolver } from './features/agenda/agenda.resolvers';
import { bandResolver } from './features/bands/band.resolver';
import { homeResolver } from './features/home/home.resolver';
import { previewResolver } from './features/preview/preview.resolver';
import { releasesResolver } from './features/releases/releases.resolver';
import { searchResolver } from './features/search/search.resolver';
import { latestTickerResolver } from './layout/latest-ticker/latest-ticker.resolver';

/**
 * Las categorías dejan de ser secciones públicas: Lanzamientos mantiene su
 * listado propio (con `page` 0-based convertido a `pagina` 1-based) y el resto
 * de secciones anteriores caen en Noticias, conservando sus parámetros.
 */
const legacyCategoryRedirect: RedirectFunction = (route): UrlTree => {
  const router = inject(Router);
  const params = route.queryParamMap;
  const queryParams: Record<string, string | number> = {};

  for (const key of params.keys) {
    if (key === 'page' || key === 'mes') {
      continue;
    }
    const value = params.get(key);
    if (value !== null) {
      queryParams[key] = value;
    }
  }

  if (route.paramMap.get('slug') === 'lanzamientos') {
    const page = Number(params.get('page'));
    if (Number.isInteger(page) && page > 0) {
      queryParams['pagina'] = page + 1;
    }
    return router.createUrlTree(['/lanzamientos'], { queryParams });
  }

  const page = params.get('page');
  if (page !== null) {
    queryParams['page'] = page;
  }
  return router.createUrlTree(['/articulos'], { queryParams });
};

export const routes: Routes = [
  {
    path: '',
    title: 'The Blast Beast — Noticias de heavy metal',
    resolve: { home: homeResolver },
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'articulos',
    title: 'Todas las noticias — The Blast Beast',
    resolve: { list: articleListResolver, ticker: latestTickerResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/articles/article-list-page').then((m) => m.ArticleListPage),
  },
  {
    path: 'articulos/:slug',
    title: 'Noticia — The Blast Beast',
    resolve: { detail: articleDetailResolver, ticker: latestTickerResolver },
    loadComponent: () =>
      import('./features/articles/article-detail-page').then(
        (m) => m.ArticleDetailPage,
      ),
  },
  {
    path: 'lanzamientos',
    title: 'Lanzamientos de heavy metal — The Blast Beast',
    resolve: { data: releasesResolver, ticker: latestTickerResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/releases/releases-page').then((m) => m.ReleasesPage),
  },
  {
    path: 'categorias/:slug',
    redirectTo: legacyCategoryRedirect,
  },
  {
    path: 'radar',
    pathMatch: 'full',
    redirectTo: 'lanzamientos',
  },
  {
    path: 'buscar',
    title: 'Buscar — The Blast Beast',
    resolve: { search: searchResolver, ticker: latestTickerResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/search/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'bandas/:slug',
    title: 'Banda — The Blast Beast',
    resolve: { band: bandResolver, ticker: latestTickerResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () => import('./features/bands/band-page').then((m) => m.BandPage),
  },
  {
    path: 'agenda',
    title: 'Agenda de conciertos — The Blast Beast',
    resolve: { agenda: agendaResolver, ticker: latestTickerResolver },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () =>
      import('./features/agenda/agenda-page').then((m) => m.AgendaPage),
  },
  {
    path: 'sobre',
    title: 'Sobre The Blast Beast — Quiénes somos',
    loadComponent: () =>
      import('./features/static/about-page').then((m) => m.AboutPage),
  },
  {
    path: 'contacto',
    title: 'Contacto — The Blast Beast',
    loadComponent: () =>
      import('./features/static/contact-page').then((m) => m.ContactPage),
  },
  {
    path: 'privacidad',
    title: 'Privacidad — The Blast Beast',
    loadComponent: () =>
      import('./features/static/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'aviso-legal',
    title: 'Aviso legal — The Blast Beast',
    loadComponent: () =>
      import('./features/static/legal-page').then((m) => m.LegalPage),
  },
  {
    path: 'previsualizacion/:token',
    title: 'Previsualización — The Blast Beast',
    resolve: { preview: previewResolver },
    loadComponent: () =>
      import('./features/preview/preview-page').then((m) => m.PreviewPage),
  },
  {
    path: 'admin/login',
    title: 'Acceso a redacción — The Blast Beast',
    loadComponent: () =>
      import('./features/admin/login-page').then((m) => m.AdminLoginPage),
  },
  {
    path: 'admin/invitar/:token',
    title: 'Aceptar invitación — The Blast Beast',
    loadComponent: () =>
      import('./features/admin/invitations/invitation-accept-page').then(
        (m) => m.InvitationAcceptPage,
      ),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Inicio — Redacción',
        loadComponent: () =>
          import('./features/admin/dashboard/admin-dashboard-page').then(
            (m) => m.AdminDashboardPage,
          ),
      },
      {
        path: 'articulos',
        title: 'Artículos — Redacción',
        loadComponent: () =>
          import('./features/admin/articles/admin-articles-page').then(
            (m) => m.AdminArticlesPage,
          ),
      },
      {
        path: 'articulos/nuevo',
        title: 'Nuevo artículo — Redacción',
        loadComponent: () =>
          import('./features/admin/articles/article-editor-page').then(
            (m) => m.ArticleEditorPage,
          ),
      },
      {
        path: 'articulos/:id',
        title: 'Editar artículo — Redacción',
        loadComponent: () =>
          import('./features/admin/articles/article-editor-page').then(
            (m) => m.ArticleEditorPage,
          ),
      },
      {
        path: 'radar',
        title: 'Radar de lanzamientos — Redacción',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/admin/releases/admin-release-page').then(
            (m) => m.AdminReleasePage,
          ),
      },
      {
        path: 'agenda',
        title: 'Agenda — Redacción',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/admin/agenda/admin-agenda-page').then(
            (m) => m.AdminAgendaPage,
          ),
      },
      {
        path: 'contactos',
        title: 'Contactos — Redacción',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/admin/press-contacts/admin-press-contacts-page').then(
            (m) => m.AdminPressContactsPage,
          ),
      },
      {
        path: 'redactores',
        title: 'Redactores — Redacción',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/admin/users/admin-users-page').then(
            (m) => m.AdminUsersPage,
          ),
      },
      {
        path: 'auditoria',
        title: 'Auditoría — Redacción',
        canActivate: [adminOnlyGuard],
        loadComponent: () =>
          import('./features/admin/audit/admin-audit-page').then(
            (m) => m.AdminAuditPage,
          ),
      },
      {
        path: 'cuenta',
        title: 'Cuenta — Redacción',
        loadComponent: () =>
          import('./features/admin/account/admin-account-page').then(
            (m) => m.AdminAccountPage,
          ),
      },
    ],
  },
  {
    path: '**',
    title: 'Página no encontrada — The Blast Beast',
    loadComponent: () =>
      import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
