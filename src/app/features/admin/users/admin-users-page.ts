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
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminInvitation,
  AdminRole,
  AdminUser,
  AdminUserStatus,
  InvitationCreatedResponse,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { problemMessage } from '../../../core/api/problem';
import { formatDateTime, formatShortDate } from '../../../core/format';

const ROLE_LABELS: Record<AdminRole, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Redactor',
};

const STATUS_LABELS: Record<AdminUserStatus, string> = {
  ACTIVE: 'Activo',
  DISABLED: 'Desactivado',
};

const STATUS_CLASSES: Record<AdminUserStatus, string> = {
  ACTIVE: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  DISABLED: 'border-line bg-surface-2 text-muted',
};

@Component({
  selector: 'app-admin-users-page',
  imports: [ReactiveFormsModule],
  templateUrl: './admin-users-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsersPage implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currentUserId = computed(() => this.auth.user()?.id ?? null);

  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly searchTerm = signal('');
  protected readonly role = signal<AdminRole | ''>('EDITOR');
  protected readonly status = signal<AdminUserStatus | ''>('');
  protected readonly users = signal<AdminUser[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly totalElements = signal(0);
  protected readonly busyId = signal<number | null>(null);

  protected readonly showCreate = signal(false);
  protected readonly creating = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly resetId = signal<number | null>(null);
  protected readonly invitations = signal<AdminInvitation[]>([]);
  protected readonly invitationsLoading = signal(true);
  protected readonly invitationsError = signal<string | null>(null);
  protected readonly inviteBusyId = signal<number | null>(null);
  protected readonly createdInvitation = signal<InvitationCreatedResponse | null>(null);
  protected readonly inviteCopied = signal(false);

  protected readonly createForm = this.formBuilder.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly editForm = this.formBuilder.group({
    displayName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly resetForm = this.formBuilder.group({
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(200)]],
  });

  protected readonly hasPrev = computed(() => this.page() > 0);
  protected readonly hasNext = computed(() => this.page() + 1 < this.totalPages());
  protected readonly hasFilters = computed(
    () => this.searchTerm().trim().length > 0 || this.role() !== 'EDITOR' || this.status() !== '',
  );

  constructor() {
    this.search.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.searchTerm.set(value);
        this.page.set(0);
        this.load();
      });
  }

  ngOnInit(): void {
    this.load();
    this.loadInvitations();
  }

  protected changeRole(event: Event): void {
    this.role.set((event.target as HTMLSelectElement).value as AdminRole | '');
    this.page.set(0);
    this.load();
  }

  protected changeStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as AdminUserStatus | '');
    this.page.set(0);
    this.load();
  }

  protected clearFilters(): void {
    this.search.setValue('', { emitEvent: false });
    this.searchTerm.set('');
    this.role.set('EDITOR');
    this.status.set('');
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
      .listUsers({
        page: this.page(),
        size: 20,
        q: this.search.value.trim() || undefined,
        role: this.role() || undefined,
        status: this.status() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.users.set(result.content);
          this.totalPages.set(result.totalPages);
          this.totalElements.set(result.totalElements);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.error.set(problemMessage(error, 'No se pudieron cargar los perfiles'));
        },
      });
  }

  protected toggleCreate(): void {
    this.showCreate.update((visible) => !visible);
    this.creating.set(false);
    this.createForm.reset();
    this.createForm.markAsUntouched();
    this.editingId.set(null);
    this.resetId.set(null);
    this.createdInvitation.set(null);
    this.inviteCopied.set(false);
    this.error.set(null);
    this.notice.set(null);
  }

  protected cancelCreate(): void {
    this.showCreate.set(false);
    this.creating.set(false);
    this.createForm.reset();
    this.createForm.markAsUntouched();
  }

  protected submitCreate(): void {
    if (this.creating()) {
      return;
    }
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    const value = this.createForm.getRawValue();
    this.creating.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.createdInvitation.set(null);
    this.inviteCopied.set(false);
    this.api
      .createInvitation({
        displayName: value.displayName.trim(),
        email: value.email.trim().toLowerCase(),
      })
      .subscribe({
        next: (result) => {
          this.creating.set(false);
          this.showCreate.set(false);
          this.createForm.reset();
          this.createForm.markAsUntouched();
          this.createdInvitation.set(result);
          this.notice.set(
            result.delivery === 'email'
              ? `Invitación enviada por correo a ${result.invitation.email}`
              : `Invitación creada para ${result.invitation.displayName}`,
          );
          this.loadInvitations();
        },
        error: (error: unknown) => {
          this.creating.set(false);
          this.error.set(
            problemMessage(error, 'No se pudo crear la invitación'),
          );
        },
      });
  }

  protected loadInvitations(): void {
    this.invitationsLoading.set(true);
    this.invitationsError.set(null);
    this.api.listInvitations().subscribe({
      next: (invitations) => {
        this.invitations.set(invitations);
        this.invitationsLoading.set(false);
      },
      error: (error: unknown) => {
        this.invitationsLoading.set(false);
        this.invitationsError.set(
          problemMessage(error, 'No se pudieron cargar las invitaciones'),
        );
      },
    });
  }

  protected copyInvitationUrl(): void {
    const url = this.createdInvitation()?.invitationUrl;
    if (!url) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      this.error.set('Este navegador no permite copiar al portapapeles');
      return;
    }
    navigator.clipboard
      .writeText(url)
      .then(() => {
        this.error.set(null);
        this.inviteCopied.set(true);
      })
      .catch(() => this.error.set('No se pudo copiar el enlace de invitación'));
  }

  protected revokeInvitation(invitation: AdminInvitation): void {
    if (this.inviteBusyId() !== null) {
      return;
    }
    if (
      !confirm(
        `¿Revocar la invitación de ${invitation.email}? El enlace dejará de funcionar.`,
      )
    ) {
      return;
    }
    this.inviteBusyId.set(invitation.id);
    this.error.set(null);
    this.notice.set(null);
    this.api.revokeInvitation(invitation.id).subscribe({
      next: () => {
        this.inviteBusyId.set(null);
        this.notice.set(`Invitación revocada: ${invitation.email}`);
        if (this.createdInvitation()?.invitation.id === invitation.id) {
          this.createdInvitation.set(null);
          this.inviteCopied.set(false);
        }
        this.loadInvitations();
      },
      error: (error: unknown) => {
        this.inviteBusyId.set(null);
        this.error.set(
          problemMessage(error, 'No se pudo revocar la invitación'),
        );
      },
    });
  }

  protected startEdit(user: AdminUser): void {
    this.editingId.set(user.id);
    this.resetId.set(null);
    this.editForm.reset({
      displayName: user.displayName,
      email: user.email,
    });
    this.editForm.markAsUntouched();
    this.error.set(null);
    this.notice.set(null);
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.editForm.reset();
    this.editForm.markAsUntouched();
  }

  protected saveEdit(user: AdminUser): void {
    if (this.busyId() !== null) {
      return;
    }
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    const value = this.editForm.getRawValue();
    this.busyId.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api
      .updateUser(user.id, {
        displayName: value.displayName.trim(),
        email: value.email.trim().toLowerCase(),
        status: user.status,
      })
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.editingId.set(null);
          this.editForm.reset();
          this.notice.set('Perfil actualizado');
          this.load();
        },
        error: (error: unknown) => {
          this.busyId.set(null);
          this.error.set(problemMessage(error, 'No se pudo actualizar el perfil'));
        },
      });
  }

  protected toggleStatus(user: AdminUser): void {
    if (this.busyId() !== null) {
      return;
    }
    const nextStatus: AdminUserStatus = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    if (
      nextStatus === 'DISABLED' &&
      !confirm(`¿Desactivar a ${user.displayName}? No podrá iniciar sesión hasta que lo reactives.`)
    ) {
      return;
    }
    this.busyId.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api
      .updateUser(user.id, {
        displayName: user.displayName,
        email: user.email,
        status: nextStatus,
      })
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.notice.set(
            nextStatus === 'DISABLED'
              ? `Perfil desactivado: ${user.displayName}`
              : `Perfil reactivado: ${user.displayName}`,
          );
          this.load();
        },
        error: (error: unknown) => {
          this.busyId.set(null);
          this.error.set(problemMessage(error, 'No se pudo cambiar el estado del perfil'));
        },
      });
  }

  protected startReset(user: AdminUser): void {
    this.resetId.set(user.id);
    this.editingId.set(null);
    this.resetForm.reset();
    this.resetForm.markAsUntouched();
    this.error.set(null);
    this.notice.set(null);
  }

  protected cancelReset(): void {
    this.resetId.set(null);
    this.resetForm.reset();
    this.resetForm.markAsUntouched();
  }

  protected submitReset(user: AdminUser): void {
    if (this.busyId() !== null) {
      return;
    }
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.busyId.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api
      .resetUserPassword(user.id, {
        password: this.resetForm.controls.password.value,
      })
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.resetId.set(null);
          this.resetForm.reset();
          this.notice.set(`Contraseña restablecida para ${user.displayName}`);
        },
        error: (error: unknown) => {
          this.busyId.set(null);
          this.error.set(problemMessage(error, 'No se pudo restablecer la contraseña'));
        },
      });
  }

  protected resetTwoFactor(user: AdminUser): void {
    if (this.busyId() !== null) {
      return;
    }
    if (
      !confirm(
        `¿Restablecer la verificación en dos pasos de ${user.displayName}? Se borrarán su clave TOTP y sus códigos de recuperación; podrá entrar solo con contraseña hasta que la vuelva a activar.`,
      )
    ) {
      return;
    }
    this.busyId.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api.resetUserTwoFactor(user.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notice.set(
          `Verificación en dos pasos restablecida para ${user.displayName}`,
        );
        this.load();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.error.set(
          problemMessage(
            error,
            'No se pudo restablecer la verificación en dos pasos',
          ),
        );
      },
    });
  }

  protected remove(user: AdminUser): void {
    if (this.busyId() !== null) {
      return;
    }
    if (!confirm(`¿Eliminar el perfil de ${user.displayName}? Esta acción no se puede deshacer.`)) {
      return;
    }
    this.busyId.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api.deleteUser(user.id).subscribe({
      next: () => {
        this.busyId.set(null);
        if (this.editingId() === user.id) {
          this.editingId.set(null);
        }
        if (this.resetId() === user.id) {
          this.resetId.set(null);
        }
        this.notice.set(`Perfil eliminado: ${user.displayName}`);
        this.load();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.error.set(problemMessage(error, 'No se pudo eliminar el perfil'));
      },
    });
  }

  protected isSelf(user: AdminUser): boolean {
    return this.currentUserId() === user.id;
  }

  protected roleLabel(role: AdminRole): string {
    return ROLE_LABELS[role];
  }

  protected statusLabel(status: AdminUserStatus): string {
    return STATUS_LABELS[status];
  }

  protected statusClass(status: AdminUserStatus): string {
    return STATUS_CLASSES[status];
  }

  protected date(value: string | null | undefined): string {
    return formatShortDate(value);
  }

  protected dateTime(value: string | null | undefined): string {
    return formatDateTime(value);
  }
}
