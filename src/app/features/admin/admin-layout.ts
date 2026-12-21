import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { AdminRole } from '../../core/api/admin.models';
import { AuthService } from '../../core/api/auth.service';

const ROLE_LABELS: Record<AdminRole, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Redactor',
};

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly user = this.auth.user;
  protected readonly isAdmin = this.auth.isAdmin;

  protected roleLabel(role: AdminRole): string {
    return ROLE_LABELS[role];
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigate(['/admin/login']);
    });
  }
}
