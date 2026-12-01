import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ConcertApiService } from '../../../core/api/concert-api.service';
import type {
  AdminConcertPage,
  AdminConcertSummary,
  ConcertSyncResult,
  ConcertSyncRunSummary,
} from '../../../core/api/concert.models';
import { AdminAgendaPage } from './admin-agenda-page';

const CONCERT: AdminConcertSummary = {
  id: 1,
  slug: 'metallica-madrid',
  title: 'Metallica en Madrid',
  startAt: '2026-06-20T21:00:00+02:00',
  status: 'ON_SALE',
  genre: 'metal',
  genreLabel: 'Metal',
  venue: {
    id: 1,
    name: 'Movistar Arena',
    city: 'Madrid',
    citySlug: 'madrid',
  },
  artists: [{ slug: 'metallica', name: 'Metallica' }],
  featured: false,
  hidden: false,
};

const SYNC_RUN: ConcertSyncRunSummary = {
  id: 7,
  status: 'SUCCESS',
  fetched: 20,
  created: 3,
  updated: 1,
  archived: 0,
  startedAt: '2026-11-29T06:00:00+01:00',
};

const SYNC_RESULT: ConcertSyncResult = {
  status: 'SUCCESS',
  fetched: 12,
  created: 4,
  updated: 2,
  archived: 1,
};

function page(content: AdminConcertSummary[]): AdminConcertPage {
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

describe('AdminAgendaPage', () => {
  const listAdminConcerts = vi.fn(() => of(page([CONCERT])));
  const listConcertSyncRuns = vi.fn(() => of([SYNC_RUN]));
  const curateConcert = vi.fn(() => of({ ...CONCERT, hidden: true }));
  const syncConcerts = vi.fn(() => of(SYNC_RESULT));

  beforeEach(async () => {
    listAdminConcerts.mockClear();
    listConcertSyncRuns.mockClear();
    curateConcert.mockClear();
    syncConcerts.mockClear();
    listAdminConcerts.mockReturnValue(of(page([CONCERT])));
    listConcertSyncRuns.mockReturnValue(of([SYNC_RUN]));
    curateConcert.mockReturnValue(of({ ...CONCERT, hidden: true }));
    syncConcerts.mockReturnValue(of(SYNC_RESULT));

    await TestBed.configureTestingModule({
      imports: [AdminAgendaPage],
      providers: [
        {
          provide: ConcertApiService,
          useValue: {
            listAdminConcerts,
            listConcertSyncRuns,
            curateConcert,
            syncConcerts,
          },
        },
      ],
    }).compileComponents();
  });

  it('carga los conciertos y el historial de sincronizaciones', () => {
    const fixture = TestBed.createComponent(AdminAgendaPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Metallica en Madrid');
    expect(text).toContain('Movistar Arena');
    expect(text).toContain('Correcta');
    expect(text).toContain('20 leídos · 3 nuevos · 1 actualizados · 0 archivados');
    expect(listAdminConcerts).toHaveBeenCalledWith(
      expect.objectContaining({ page: 0, size: 20 }),
    );
  });

  it('filtra por conciertos ocultos', () => {
    const fixture = TestBed.createComponent(AdminAgendaPage);
    fixture.detectChanges();

    const select: HTMLSelectElement =
      fixture.nativeElement.querySelector('#agenda-hidden');
    select.value = 'true';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(listAdminConcerts).toHaveBeenLastCalledWith(
      expect.objectContaining({ hidden: true, page: 0 }),
    );
  });

  it('oculta un concierto y refresca el listado', () => {
    const fixture = TestBed.createComponent(AdminAgendaPage);
    fixture.detectChanges();

    buttonByText(fixture.nativeElement, 'Ocultar').click();
    fixture.detectChanges();

    expect(curateConcert).toHaveBeenCalledWith(1, { hidden: true });
    expect(fixture.nativeElement.textContent).toContain(
      'Concierto oculto en la agenda.',
    );
    expect(listAdminConcerts).toHaveBeenCalledTimes(2);
  });

  it('lanza la sincronización y muestra el resultado', () => {
    const fixture = TestBed.createComponent(AdminAgendaPage);
    fixture.detectChanges();

    buttonByText(fixture.nativeElement, 'Sincronizar Ticketmaster').click();
    fixture.detectChanges();

    expect(syncConcerts).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Sincronización completada: 12 leídos, 4 nuevos, 2 actualizados y 1 archivados.',
    );
    expect(listConcertSyncRuns).toHaveBeenCalledTimes(2);
  });
});

function buttonByText(element: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(element.querySelectorAll('button')).find((candidate) =>
    candidate.textContent?.includes(text),
  );
  if (!button) {
    throw new Error(`No se encontró el botón «${text}»`);
  }
  return button;
}
