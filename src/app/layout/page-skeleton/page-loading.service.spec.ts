import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  type Event as RouterEvent,
} from '@angular/router';
import { Subject } from 'rxjs';
import { PageLoadingService } from './page-loading.service';

class RouterStub {
  readonly events = new Subject<RouterEvent>();
  navigated = true;
}

describe('PageLoadingService', () => {
  let router: RouterStub;
  let service: PageLoadingService;

  function setup(platformId = 'browser'): PageLoadingService {
    router = new RouterStub();
    TestBed.configureTestingModule({
      providers: [
        PageLoadingService,
        { provide: Router, useValue: router },
        { provide: PLATFORM_ID, useValue: platformId },
      ],
    });
    return TestBed.inject(PageLoadingService);
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('espera 180 ms antes de mostrar el esqueleto', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(179);
    expect(service.visible()).toBe(false);

    vi.advanceTimersByTime(1);
    expect(service.visible()).toBe(true);
  });

  it('no muestra nada si la navegación termina antes del retardo', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(100);
    router.events.next(new NavigationEnd(1, '/articulos', '/articulos'));
    vi.advanceTimersByTime(500);

    expect(service.visible()).toBe(false);
  });

  it('oculta el esqueleto al terminar la navegación', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(180);
    expect(service.visible()).toBe(true);

    router.events.next(new NavigationEnd(1, '/articulos', '/articulos'));
    expect(service.visible()).toBe(false);
  });

  const finishEvents: Array<[string, RouterEvent]> = [
    ['cancelada', new NavigationCancel(1, '/articulos', 'cancelada')],
    ['con error', new NavigationError(1, '/articulos', new Error('fallo'))],
    ['omitida', new NavigationSkipped(1, '/articulos', 'omitida')],
  ];

  for (const [label, event] of finishEvents) {
    it(`oculta el esqueleto cuando la navegación se queda ${label}`, () => {
      service = setup();

      router.events.next(new NavigationStart(1, '/articulos'));
      vi.advanceTimersByTime(180);
      expect(service.visible()).toBe(true);

      router.events.next(event);
      expect(service.visible()).toBe(false);
    });
  }

  it('ignora la navegación inicial, que ya viene resuelta del servidor', () => {
    service = setup();
    router.navigated = false;

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(500);

    expect(service.visible()).toBe(false);
  });

  it('no interfiere con las rutas de administración', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/admin/articulos'));
    vi.advanceTimersByTime(500);

    expect(service.visible()).toBe(false);
  });

  it('elige la forma del esqueleto según el destino', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/lanzamientos?pagina=2'));
    vi.advanceTimersByTime(180);
    expect(service.variant()).toBe('table');

    router.events.next(new NavigationEnd(1, '/lanzamientos?pagina=2', '/lanzamientos?pagina=2'));
    router.events.next(new NavigationStart(2, '/articulos/una-noticia'));
    vi.advanceTimersByTime(180);
    expect(service.variant()).toBe('article');

    router.events.next(new NavigationEnd(2, '/articulos/una-noticia', '/articulos/una-noticia'));
    router.events.next(new NavigationStart(3, '/buscar?q=metallica'));
    vi.advanceTimersByTime(180);
    expect(service.variant()).toBe('cards');
  });

  it('mantiene el esqueleto si una navegación antigua se cancela', () => {
    service = setup();

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(180);
    expect(service.visible()).toBe(true);

    // La segunda navegación sustituye a la primera; su cancelación llega
    // después y no debe apagar el esqueleto de la navegación vigente.
    router.events.next(new NavigationStart(2, '/agenda'));
    router.events.next(new NavigationCancel(1, '/articulos', 'sustituida'));

    expect(service.visible()).toBe(true);
    expect(service.variant()).toBe('table');

    router.events.next(new NavigationEnd(2, '/agenda', '/agenda'));
    expect(service.visible()).toBe(false);
  });

  it('no se suscribe a las navegaciones durante el renderizado en servidor', () => {
    service = setup('server');

    router.events.next(new NavigationStart(1, '/articulos'));
    vi.advanceTimersByTime(500);

    expect(service.visible()).toBe(false);
  });
});
