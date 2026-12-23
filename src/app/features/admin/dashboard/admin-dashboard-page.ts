import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminArticleSummary,
  AdminDashboard,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { problemMessage } from '../../../core/api/problem';
import { formatDateTime } from '../../../core/format';
import {
  formatReleaseDate,
  releaseTypeLabel,
} from '../../releases/release.utils';

interface DashboardStat {
  key: string;
  label: string;
  value: number;
  hint: string;
}

interface DashboardSection {
  key: string;
  title: string;
  status: string;
  total: number;
  empty: string;
  items: AdminArticleSummary[];
}

@Component({
  selector: 'app-admin-dashboard-page',
  imports: [RouterLink],
  templateUrl: './admin-dashboard-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPage implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AuthService);

  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly dashboard = signal<AdminDashboard | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly stats = computed<DashboardStat[]>(() => {
    const data = this.dashboard();
    if (!data) {
      return [];
    }
    return [
      {
        key: 'drafts',
        label: 'Borradores',
        value: data.draftsCount,
        hint: 'Pendientes de completar o enviar a revisión.',
      },
      {
        key: 'in-review',
        label: 'En revisión',
        value: data.inReviewCount,
        hint: 'Esperando revisión editorial.',
      },
      {
        key: 'scheduled',
        label: 'Programados',
        value: data.scheduledCount,
        hint: 'Se publicarán automáticamente.',
      },
      {
        key: 'missing-cover',
        label: 'Sin portada',
        value: data.missingCoverCount,
        hint: 'Artículos activos sin imagen de portada.',
      },
      {
        key: 'missing-alt',
        label: 'Sin texto alternativo',
        value: data.missingAltCount,
        hint: 'Portadas sin descripción accesible.',
      },
    ];
  });

  protected readonly sections = computed<DashboardSection[]>(() => {
    const data = this.dashboard();
    if (!data) {
      return [];
    }
    return [
      {
        key: 'drafts',
        title: 'Borradores pendientes',
        status: 'draft',
        total: data.draftsCount,
        empty: 'No hay borradores pendientes.',
        items: data.drafts,
      },
      {
        key: 'in-review',
        title: 'En revisión',
        status: 'in_review',
        total: data.inReviewCount,
        empty: 'No hay artículos en revisión.',
        items: data.inReview,
      },
      {
        key: 'scheduled',
        title: 'Programados próximamente',
        status: 'in_review',
        total: data.scheduledCount,
        empty: 'No hay publicaciones programadas.',
        items: data.scheduled,
      },
      {
        key: 'missing-cover',
        title: 'Sin portada',
        status: '',
        total: data.missingCoverCount,
        empty: 'Todos los artículos activos tienen portada.',
        items: data.missingCover,
      },
      {
        key: 'missing-alt',
        title: 'Sin texto alternativo',
        status: '',
        total: data.missingAltCount,
        empty: 'Todas las portadas tienen texto alternativo.',
        items: data.missingAlt,
      },
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getDashboard().subscribe({
      next: (dashboard) => {
        this.dashboard.set(dashboard);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(
          problemMessage(error, 'No se pudo cargar el resumen editorial'),
        );
      },
    });
  }

  protected scheduledLabel(article: AdminArticleSummary): string {
    return formatDateTime(article.scheduledAt);
  }

  protected updatedLabel(article: AdminArticleSummary): string {
    return formatDateTime(article.updatedAt);
  }

  protected releaseDate(date: string): string {
    return formatReleaseDate(date);
  }

  protected releaseType(type: Parameters<typeof releaseTypeLabel>[0]): string {
    return releaseTypeLabel(type);
  }
}
