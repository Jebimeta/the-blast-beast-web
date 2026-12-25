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
import { Router, RouterLink } from '@angular/router';
import type {
  TwoFactorRecoveryCodesResponse,
  TwoFactorSetupResponse,
  TwoFactorStatus,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { problemMessage } from '../../../core/api/problem';

type TwoFactorMode =
  | 'idle'
  | 'setupPassword'
  | 'setupVerify'
  | 'regenerate'
  | 'disable';

@Component({
  selector: 'app-admin-account-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './admin-account-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccountPage implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = this.formBuilder.group(
    {
      currentPassword: ['', [Validators.required, Validators.minLength(8)]],
      newPassword: [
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

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly twoFactorMode = signal<TwoFactorMode>('idle');
  protected readonly twoFactorStatus = signal<TwoFactorStatus | null>(null);
  protected readonly twoFactorLoading = signal(true);
  protected readonly twoFactorBusy = signal(false);
  protected readonly twoFactorError = signal<string | null>(null);
  protected readonly twoFactorNotice = signal<string | null>(null);
  protected readonly setupData = signal<TwoFactorSetupResponse | null>(null);
  protected readonly recoveryCodes =
    signal<TwoFactorRecoveryCodesResponse | null>(null);
  protected readonly recoveryCodesCopied = signal(false);

  protected readonly setupPasswordForm = this.formBuilder.group({
    password: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(200)],
    ],
  });
  protected readonly verifyForm = this.formBuilder.group({
    code: [
      '',
      [Validators.required, Validators.minLength(6), Validators.maxLength(32)],
    ],
  });
  protected readonly regenerateForm = this.formBuilder.group({
    password: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(200)],
    ],
    code: [
      '',
      [Validators.required, Validators.minLength(6), Validators.maxLength(64)],
    ],
  });
  protected readonly disableForm = this.formBuilder.group({
    password: [
      '',
      [Validators.required, Validators.minLength(8), Validators.maxLength(200)],
    ],
    code: [
      '',
      [Validators.required, Validators.minLength(6), Validators.maxLength(64)],
    ],
  });

  ngOnInit(): void {
    this.loadTwoFactorStatus();
  }

  protected submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        void this.router.navigate(['/admin/login'], {
          queryParams: { passwordChanged: '1' },
        });
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(
          problemMessage(error, 'No se pudo cambiar la contraseña'),
        );
      },
    });
  }

  protected loadTwoFactorStatus(): void {
    this.twoFactorLoading.set(true);
    this.twoFactorError.set(null);
    this.auth.getTwoFactorStatus().subscribe({
      next: (status) => {
        this.twoFactorStatus.set(status);
        this.twoFactorLoading.set(false);
      },
      error: (error: unknown) => {
        this.twoFactorLoading.set(false);
        this.twoFactorError.set(
          problemMessage(
            error,
            'No se pudo cargar el estado de la verificación en dos pasos',
          ),
        );
      },
    });
  }

  protected startSetup(): void {
    this.twoFactorMode.set('setupPassword');
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    this.setupData.set(null);
    this.setupPasswordForm.reset();
    this.setupPasswordForm.markAsUntouched();
  }

  protected submitSetupPassword(): void {
    if (this.setupPasswordForm.invalid || this.twoFactorBusy()) {
      this.setupPasswordForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    this.recoveryCodes.set(null);
    this.recoveryCodesCopied.set(false);
    const password = this.setupPasswordForm.controls.password.value;
    this.auth.setupTwoFactor(password).subscribe({
      next: (setup) => {
        this.twoFactorBusy.set(false);
        this.setupPasswordForm.reset();
        this.setupPasswordForm.markAsUntouched();
        this.setupData.set(setup);
        this.verifyForm.reset();
        this.verifyForm.markAsUntouched();
        this.updateStatus({
          enabled: false,
          pendingSetup: true,
          recoveryCodesRemaining: 0,
        });
        this.twoFactorMode.set('setupVerify');
      },
      error: (error: unknown) => {
        this.twoFactorBusy.set(false);
        this.twoFactorError.set(
          problemMessage(
            error,
            'No se pudo iniciar la configuración de la verificación en dos pasos',
          ),
        );
      },
    });
  }

  protected submitEnable(): void {
    if (this.verifyForm.invalid || this.twoFactorBusy()) {
      this.verifyForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    const code = this.verifyForm.controls.code.value.trim();
    this.auth.enableTwoFactor(code).subscribe({
      next: (response) => {
        this.twoFactorBusy.set(false);
        this.twoFactorMode.set('idle');
        this.setupData.set(null);
        this.verifyForm.reset();
        this.verifyForm.markAsUntouched();
        this.showRecoveryCodes(response);
        this.updateStatus({
          enabled: true,
          pendingSetup: false,
          recoveryCodesRemaining: response.remaining,
        });
        this.twoFactorNotice.set(
          'Verificación en dos pasos activada. Guarda los códigos de recuperación.',
        );
      },
      error: (error: unknown) => {
        this.twoFactorBusy.set(false);
        this.twoFactorError.set(
          problemMessage(error, 'No se pudo activar la verificación en dos pasos'),
        );
      },
    });
  }

  protected startRegenerate(): void {
    this.twoFactorMode.set('regenerate');
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    this.regenerateForm.reset();
    this.regenerateForm.markAsUntouched();
  }

  protected submitRegenerate(): void {
    if (this.regenerateForm.invalid || this.twoFactorBusy()) {
      this.regenerateForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    const { password, code } = this.regenerateForm.getRawValue();
    this.auth.regenerateTwoFactorRecoveryCodes(password, code.trim()).subscribe({
      next: (response) => {
        this.twoFactorBusy.set(false);
        this.twoFactorMode.set('idle');
        this.regenerateForm.reset();
        this.regenerateForm.markAsUntouched();
        this.showRecoveryCodes(response);
        this.updateStatus({
          enabled: true,
          pendingSetup: false,
          recoveryCodesRemaining: response.remaining,
        });
        this.twoFactorNotice.set(
          'Códigos de recuperación regenerados. Los anteriores ya no sirven.',
        );
      },
      error: (error: unknown) => {
        this.twoFactorBusy.set(false);
        this.twoFactorError.set(
          problemMessage(
            error,
            'No se pudieron regenerar los códigos de recuperación',
          ),
        );
      },
    });
  }

  protected startDisable(): void {
    this.twoFactorMode.set('disable');
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    this.disableForm.reset();
    this.disableForm.markAsUntouched();
  }

  protected submitDisable(): void {
    if (this.disableForm.invalid || this.twoFactorBusy()) {
      this.disableForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorError.set(null);
    this.twoFactorNotice.set(null);
    const { password, code } = this.disableForm.getRawValue();
    this.auth.disableTwoFactor(password, code.trim()).subscribe({
      next: () => {
        this.twoFactorBusy.set(false);
        this.twoFactorMode.set('idle');
        this.disableForm.reset();
        this.disableForm.markAsUntouched();
        this.recoveryCodes.set(null);
        this.recoveryCodesCopied.set(false);
        this.updateStatus({
          enabled: false,
          pendingSetup: false,
          recoveryCodesRemaining: 0,
        });
        this.twoFactorNotice.set('Verificación en dos pasos desactivada.');
      },
      error: (error: unknown) => {
        this.twoFactorBusy.set(false);
        this.twoFactorError.set(
          problemMessage(
            error,
            'No se pudo desactivar la verificación en dos pasos',
          ),
        );
      },
    });
  }

  protected cancelTwoFactorForm(): void {
    this.twoFactorMode.set('idle');
    this.twoFactorError.set(null);
    this.setupData.set(null);
    this.setupPasswordForm.reset();
    this.setupPasswordForm.markAsUntouched();
    this.verifyForm.reset();
    this.verifyForm.markAsUntouched();
    this.regenerateForm.reset();
    this.regenerateForm.markAsUntouched();
    this.disableForm.reset();
    this.disableForm.markAsUntouched();
  }

  protected dismissRecoveryCodes(): void {
    this.recoveryCodes.set(null);
    this.recoveryCodesCopied.set(false);
  }

  protected copyRecoveryCodes(): void {
    const codes = this.recoveryCodes()?.recoveryCodes ?? [];
    if (codes.length === 0) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      this.twoFactorError.set('Este navegador no permite copiar al portapapeles');
      return;
    }
    navigator.clipboard
      .writeText(codes.join('\n'))
      .then(() => {
        this.twoFactorError.set(null);
        this.recoveryCodesCopied.set(true);
      })
      .catch(() =>
        this.twoFactorError.set('No se pudieron copiar los códigos de recuperación'),
      );
  }

  private showRecoveryCodes(response: TwoFactorRecoveryCodesResponse): void {
    this.recoveryCodes.set(response);
    this.recoveryCodesCopied.set(false);
  }

  private updateStatus(patch: Partial<TwoFactorStatus>): void {
    const current = this.twoFactorStatus() ?? {
      enabled: false,
      pendingSetup: false,
      recoveryCodesRemaining: 0,
    };
    this.twoFactorStatus.set({ ...current, ...patch });
  }
}

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return newPassword === confirmPassword ? null : { passwordsMismatch: true };
}
