import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type { AuditEntry } from '../../../core/api/admin.models';
import { problemMessage } from '../../../core/api/problem';
import { formatDateTime } from '../../../core/format';

const ACTION_LABELS: Record<string, string> = {
  'article.create': 'Crear artículo',
  'article.update': 'Editar artículo',
  'article.delete': 'Eliminar artículo',
  'article.submit_review': 'Enviar a revisión',
  'article.return_to_draft': 'Devolver a borrador',
  'article.publish': 'Publicar',
  'article.publish_scheduled': 'Publicación programada',
  'article.unpublish': 'Despublicar',
  'article.archive': 'Archivar',
  'article.schedule': 'Programar publicación',
  'article.cancel_schedule': 'Cancelar programación',
  'article.preview_link.create': 'Crear enlace de previsualización',
  'article.preview_link.revoke': 'Revocar enlace de previsualización',
  'article.cover.upload': 'Subir portada',
  'article.cover.update': 'Editar datos de portada',
  'article.cover.delete': 'Eliminar portada',
  'article.revision.restore': 'Restaurar revisión',
  'user.update': 'Editar perfil',
  'user.password.reset': 'Restablecer contraseña',
  'user.two-factor.reset': 'Restablecer verificación en dos pasos',
  'user.delete': 'Eliminar perfil',
  'two-factor.enable': 'Activar verificación en dos pasos',
  'two-factor.disable': 'Desactivar verificación en dos pasos',
  'two-factor.recovery_codes': 'Regenerar códigos de recuperación',
  'invitation.create': 'Crear invitación',
  'invitation.revoke': 'Revocar invitación',
  'invitation.accept': 'Aceptar invitación',
};

const PAGE_SIZE = 20;

@Component({
  selector: 'app-admin-audit-page',
  templateUrl: './admin-audit-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAuditPage implements OnInit {
  private readonly api = inject(AdminApiService);

  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly totalElements = signal(0);

  protected readonly hasPrev = computed(() => this.page() > 0);
  protected readonly hasNext = computed(() => this.page() + 1 < this.totalPages());

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.listAudit(this.page(), PAGE_SIZE).subscribe({
      next: (result) => {
        this.entries.set(result.content);
        this.totalPages.set(result.totalPages);
        this.totalElements.set(result.totalElements);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(
          problemMessage(error, 'No se pudo cargar el registro de auditoría'),
        );
      },
    });
  }

  protected go(page: number): void {
    if (page < 0 || (this.totalPages() > 0 && page >= this.totalPages())) {
      return;
    }
    this.page.set(page);
    this.load();
  }

  protected actionLabel(action: string): string {
    return ACTION_LABELS[action] ?? action;
  }

  protected date(value: string): string {
    return formatDateTime(value);
  }

  protected entity(entry: AuditEntry): string {
    return entry.entityId != null
      ? `${entry.entityType} #${entry.entityId}`
      : entry.entityType;
  }
}
