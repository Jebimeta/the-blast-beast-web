import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { InvitationInfo } from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { problemMessage } from '../../../core/api/problem';
import { formatDateTime } from '../../../core/format';
import { SeoService } from '../../../core/seo/seo.service';

@Component({
  selector: 'app-invitation-accept-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './invitation-accept-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvitationAcceptPage implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  protected readonly form = this.formBuilder.group(
    {
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(12),
          Validators.maxLength(200),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  protected readonly info = signal<InvitationInfo | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  ngOnInit(): void {
    this.seo.apply({
      title: 'Aceptar invitación — The Blast Beast',
      description: 'Activa tu cuenta de redacción de The Blast Beast.',
      path: `/admin/invitar/${this.token}`,
      noIndex: true,
    });

    if (!this.token) {
      this.loading.set(false);
      this.loadError.set('El enlace de invitación está incompleto.');
      return;
    }

    this.auth.getInvitation(this.token).subscribe({
      next: (info) => {
        this.info.set(info);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(
          problemMessage(
            error,
            'La invitación no es válida o ha dejado de estar disponible',
          ),
        );
      },
    });
  }

  protected submit(): void {
    if (this.submitting() || !this.info()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.submitError.set(null);
    const { password } = this.form.getRawValue();
    this.auth.acceptInvitation(this.token, password).subscribe({
      next: () => {
        void this.router.navigateByUrl('/admin');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.submitError.set(
          problemMessage(error, 'No se pudo activar la cuenta'),
        );
      },
    });
  }

  protected expiryLabel(value: string): string {
    return formatDateTime(value);
  }
}

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordsMismatch: true };
}
