import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { ConcertApiService } from '../../../core/api/concert-api.service';
import type {
  AdminConcertStatus,
  AdminConcertSummary,
  ConcertCurationRequest,
  ConcertSyncResult,
  ConcertSyncRunSummary,
  ConcertSyncRunStatus,
} from '../../../core/api/concert.models';
import { problemMessage } from '../../../core/api/problem';
import { formatEventShortDate, formatEventTime } from '../../../core/format';

const STATUS_LABELS: Record<AdminConcertStatus, string> = {
  ON_SALE: 'En venta',
  OFF_SALE: 'Sin venta',
  POSTPONED: 'Aplazado',
  RESCHEDULED: 'Reprogramado',
  CANCELLED: 'Cancelado',
  ARCHIVED: 'Archivado',
};

const STATUS_CLASSES: Record<AdminConcertStatus, string> = {
  ON_SALE: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  OFF_SALE: 'border-line bg-surface-2 text-muted',
  POSTPONED: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  RESCHEDULED: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  CANCELLED: 'border-blood/40 bg-blood/10 text-blood-soft',
  ARCHIVED: 'border-line bg-surface-2 text-muted',
};

const SYNC_LABELS: Record<ConcertSyncRunStatus, string> = {
  RUNNING: 'En curso',
  SUCCESS: 'Correcta',
  FAILED: 'Fallida',
};

const SYNC_CLASSES: Record<ConcertSyncRunStatus, string> = {
  RUNNING: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  SUCCESS: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  FAILED: 'border-blood/40 bg-blood/10 text-blood-soft',
};

@Component({
  selector: 'app-admin-agenda-page',
  imports: [ReactiveFormsModule],
  templateUrl: './admin-agenda-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAgendaPage implements OnInit {
  private readonly api = inject(ConcertApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly hidden = signal<'' | 'true' | 'false'>('');
  protected readonly featured = signal(false);
  protected readonly includePast = signal(false);

  protected readonly concerts = signal<AdminConcertSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly busyId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly totalElements = signal(0);

  protected readonly syncRuns = signal<ConcertSyncRunSummary[]>([]);
  protected readonly syncRunsLoading = signal(true);
  protected readonly syncRunning = signal(false);
  protected readonly syncResult = signal<ConcertSyncResult | null>(null);

  protected readonly hasPrev = computed(() => this.page() > 0);
  protected readonly hasNext = computed(() => this.page() + 1 < this.totalPages());

  constructor() {
    this.search.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(0);
        this.load();
      });
  }

  ngOnInit(): void {
    this.load();
    this.loadSyncRuns();
  }

  protected changeHidden(event: Event): void {
    this.hidden.set((event.target as HTMLSelectElement).value as '' | 'true' | 'false');
    this.page.set(0);
    this.load();
  }

  protected changeFeatured(event: Event): void {
    this.featured.set((event.target as HTMLInputElement).checked);
    this.page.set(0);
    this.load();
  }

  protected changeIncludePast(event: Event): void {
    this.includePast.set((event.target as HTMLInputElement).checked);
    this.page.set(0);
    this.load();
  }

  protected go(page: number): void {
    if (page < 0 || (this.totalPages() > 0 && page >= this.totalPages())) {
      return;
    }
    this.page.set(page);
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .listAdminConcerts({
        page: this.page(),
        size: 20,
        q: this.search.value.trim() || undefined,
        hidden: this.hidden() === '' ? undefined : this.hidden() === 'true',
        featured: this.featured() ? true : undefined,
        includePast: this.includePast(),
      })
      .subscribe({
        next: (result) => {
          this.concerts.set(result.content);
          this.totalPages.set(result.totalPages);
          this.totalElements.set(result.totalElements);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.error.set(
            problemMessage(error, 'No se pudo cargar la agenda de conciertos.'),
          );
        },
      });
  }

  protected loadSyncRuns(): void {
    this.syncRunsLoading.set(true);
    this.api.listConcertSyncRuns(5).subscribe({
      next: (runs) => {
        this.syncRuns.set(runs);
        this.syncRunsLoading.set(false);
      },
      error: () => {
        this.syncRuns.set([]);
        this.syncRunsLoading.set(false);
      },
    });
  }

  protected sync(): void {
    if (this.syncRunning()) {
      return;
    }
    this.syncRunning.set(true);
    this.syncResult.set(null);
    this.error.set(null);
    this.notice.set(null);

    this.api.syncConcerts().subscribe({
      next: (result) => {
        this.syncRunning.set(false);
        this.syncResult.set(result);
        if (result.status === 'FAILED') {
          this.error.set(result.message ?? 'La sincronización con Ticketmaster falló.');
        } else {
          this.notice.set(this.syncMessage(result));
        }
        this.load();
        this.loadSyncRuns();
      },
      error: (error: unknown) => {
        this.syncRunning.set(false);
        this.error.set(
          problemMessage(error, 'No se pudo sincronizar la agenda con Ticketmaster.'),
        );
      },
    });
  }

  protected toggleHidden(concert: AdminConcertSummary): void {
    this.runCuration(
      concert,
      { hidden: !concert.hidden },
      concert.hidden ? 'Concierto visible en la agenda.' : 'Concierto oculto en la agenda.',
    );
  }

  protected toggleFeatured(concert: AdminConcertSummary): void {
    this.runCuration(
      concert,
      { featured: !concert.featured },
      concert.featured ? 'Concierto quitado de destacados.' : 'Concierto destacado.',
    );
  }

  protected statusLabel(status: AdminConcertStatus): string {
    return STATUS_LABELS[status];
  }

  protected statusClass(status: AdminConcertStatus): string {
    return STATUS_CLASSES[status];
  }

  protected syncStatusLabel(status: ConcertSyncRunStatus): string {
    return SYNC_LABELS[status];
  }

  protected syncStatusClass(status: ConcertSyncRunStatus): string {
    return SYNC_CLASSES[status];
  }

  protected date(value: string | null | undefined): string {
    return formatEventShortDate(value);
  }

  protected time(value: string | null | undefined): string {
    return formatEventTime(value);
  }

  protected syncSummary(run: ConcertSyncRunSummary): string {
    return `${run.fetched} leídos · ${run.created} nuevos · ${run.updated} actualizados · ${run.archived} archivados`;
  }

  protected artistsLabel(concert: AdminConcertSummary): string {
    return concert.artists.map((artist) => artist.name).join(' · ');
  }

  private syncMessage(result: ConcertSyncResult): string {
    if (result.status === 'SKIPPED') {
      const detail =
        result.message ?? 'Ticketmaster no está configurado o hay un sync en curso.';
      return `Sincronización omitida. ${detail}`;
    }
    return `Sincronización completada: ${result.fetched} leídos, ${result.created} nuevos, ${result.updated} actualizados y ${result.archived} archivados.`;
  }

  private runCuration(
    concert: AdminConcertSummary,
    request: ConcertCurationRequest,
    successMessage: string,
  ): void {
    if (this.busyId() !== null) {
      return;
    }
    this.busyId.set(concert.id);
    this.error.set(null);
    this.notice.set(null);
    this.api.curateConcert(concert.id, request).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notice.set(successMessage);
        this.load();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.error.set(
          problemMessage(error, 'No se pudo actualizar el concierto.'),
        );
      },
    });
  }
}
