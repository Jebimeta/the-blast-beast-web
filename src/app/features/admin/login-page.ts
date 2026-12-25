import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/api/auth.service';
import { problemMessage, readProblem } from '../../core/api/problem';

@Component({
  selector: 'app-admin-login-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLoginPage {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly step = signal<'credentials' | 'twoFactor'>('credentials');
  protected readonly challengeToken = signal<string | null>(null);

  protected readonly form = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });
  protected readonly codeForm = this.formBuilder.group({
    code: [
      '',
      [
        Validators.required,
        Validators.minLength(6),
        Validators.maxLength(64),
      ],
    ],
  });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(
    this.route.snapshot.queryParamMap.get('passwordChanged') === '1'
      ? 'Contraseña actualizada. Inicia sesión con la nueva.'
      : null,
  );

  constructor() {
    const returnUrl = this.returnUrl();
    if (this.auth.isAuthenticated()) {
      void this.router.navigateByUrl(returnUrl);
      return;
    }
    this.auth.ensureSession().subscribe((authenticated) => {
      if (authenticated) {
        void this.router.navigateByUrl(returnUrl);
      }
    });
  }

  protected submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: (outcome) => {
        if (outcome.twoFactorRequired) {
          this.challengeToken.set(outcome.challengeToken);
          this.codeForm.reset();
          this.codeForm.markAsUntouched();
          this.step.set('twoFactor');
          this.loading.set(false);
          return;
        }
        void this.router.navigateByUrl(this.returnUrl());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(problemMessage(error, 'No se pudo iniciar sesión'));
      },
    });
  }

  protected verifyCode(): void {
    if (this.codeForm.invalid || this.loading()) {
      this.codeForm.markAllAsTouched();
      return;
    }
    const token = this.challengeToken();
    if (!token) {
      this.backToCredentials(
        'La verificación en dos pasos ha caducado. Introduce de nuevo tus credenciales.',
      );
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const code = this.codeForm.controls.code.value.trim();
    this.auth.loginTwoFactor(token, code).subscribe({
      next: () => {
        void this.router.navigateByUrl(this.returnUrl());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        if (readProblem(error)?.code === 'AUTH-010') {
          this.backToCredentials(
            'La verificación en dos pasos ha caducado. Introduce de nuevo tus credenciales.',
          );
          return;
        }
        this.error.set(problemMessage(error, 'No se pudo verificar el código'));
      },
    });
  }

  protected backToCredentials(message: string | null = null): void {
    this.step.set('credentials');
    this.challengeToken.set(null);
    this.codeForm.reset();
    this.codeForm.markAsUntouched();
    this.loading.set(false);
    this.error.set(message);
  }

  private returnUrl(): string {
    return this.route.snapshot.queryParamMap.get('returnUrl') ?? '/admin';
  }
}
