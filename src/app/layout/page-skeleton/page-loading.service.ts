import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
} from '@angular/router';

/**
 * Tiempo que se espera antes de enseñar el esqueleto. Las navegaciones que
 * resuelven antes (la mayoría, con los datos en caché o cerca) no llegan a
 * mostrar ningún bloque de carga, así que no parpadea.
 */
const SHOW_DELAY_MS = 180;

export type SkeletonVariant = 'cards' | 'table' | 'article';

/**
 * Estado global de carga de las páginas públicas.
 *
 * El Router espera a los resolvers antes de activar la página, así que la
 * página anterior se queda en pantalla durante la petición. Este servicio
 * escucha la navegación y, si tarda más de `SHOW_DELAY_MS`, oculta el outlet
 * y deja que la shell pinte un esqueleto con la forma del destino.
 *
 * Queda fuera `/admin`: el panel es CSR y ya tiene sus propios estados de
 * carga por sección.
 */
@Injectable({ providedIn: 'root' })
export class PageLoadingService {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  private readonly visibleState = signal(false);
  private readonly pendingUrl = signal<string | null>(null);

  readonly visible = this.visibleState.asReadonly();
  readonly variant = computed<SkeletonVariant>(() => skeletonVariantFor(this.pendingUrl()));

  private showTimer: ReturnType<typeof setTimeout> | null = null;
  private currentNavigationId: number | null = null;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.onNavigationStart(event);
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError ||
        event instanceof NavigationSkipped
      ) {
        this.onNavigationFinished(event.id);
      }
    });

    this.destroyRef.onDestroy(() => {
      subscription.unsubscribe();
      this.clearShowTimer();
    });
  }

  private onNavigationStart(event: NavigationStart): void {
    if (isAdminUrl(event.url)) {
      this.currentNavigationId = event.id;
      this.clearShowTimer();
      this.visibleState.set(false);
      this.pendingUrl.set(null);
      return;
    }

    // La navegación inicial ya llega resuelta del servidor (o la resolvió el
    // navegador antes de hidratar). No hay nada que esqueletizar.
    if (!this.router.navigated) {
      return;
    }

    this.currentNavigationId = event.id;
    this.pendingUrl.set(event.url);

    if (this.visibleState()) {
      // Si ya hay un esqueleto en pantalla, se reutiliza y solo cambia su
      // forma para reflejar el nuevo destino.
      return;
    }

    this.clearShowTimer();
    const navigationId = event.id;
    this.showTimer = setTimeout(() => {
      this.showTimer = null;
      if (this.currentNavigationId === navigationId) {
        this.visibleState.set(true);
      }
    }, SHOW_DELAY_MS);
  }

  private onNavigationFinished(id: number): void {
    // Una navegación cancelada por otra más reciente no debe ocultar el
    // esqueleto de la navegación que sí sigue en curso.
    if (this.currentNavigationId !== id) {
      return;
    }

    this.currentNavigationId = null;
    this.clearShowTimer();
    this.visibleState.set(false);
    this.pendingUrl.set(null);
  }

  private clearShowTimer(): void {
    if (this.showTimer !== null) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
    }
  }
}

function isAdminUrl(url: string): boolean {
  const path = pathOf(url);
  return path === '/admin' || path.startsWith('/admin/');
}

function skeletonVariantFor(url: string | null): SkeletonVariant {
  if (!url) {
    return 'cards';
  }

  const path = pathOf(url);

  if (path === '/lanzamientos' || path === '/agenda') {
    return 'table';
  }

  if (
    /^\/articulos\/[^/]+$/.test(path) ||
    /^\/bandas\/[^/]+$/.test(path) ||
    path === '/sobre' ||
    path === '/contacto' ||
    path === '/privacidad' ||
    path === '/aviso-legal'
  ) {
    return 'article';
  }

  return 'cards';
}

/** Ruta sin query string ni hash, siempre con barra inicial. */
function pathOf(url: string): string {
  const queryIndex = url.indexOf('?');
  const hashIndex = url.indexOf('#');
  let end = url.length;

  if (queryIndex >= 0) {
    end = Math.min(end, queryIndex);
  }
  if (hashIndex >= 0) {
    end = Math.min(end, hashIndex);
  }

  const path = url.slice(0, end);
  return path.startsWith('/') ? path : `/${path}`;
}
