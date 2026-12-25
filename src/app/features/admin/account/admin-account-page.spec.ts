import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import type {
  TwoFactorRecoveryCodesResponse,
  TwoFactorSetupResponse,
  TwoFactorStatus,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { AdminAccountPage } from './admin-account-page';

const DISABLED: TwoFactorStatus = {
  enabled: false,
  pendingSetup: false,
  recoveryCodesRemaining: 0,
};

const ENABLED: TwoFactorStatus = {
  enabled: true,
  pendingSetup: false,
  recoveryCodesRemaining: 8,
};

const SETUP: TwoFactorSetupResponse = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauthUri:
    'otpauth://totp/The%20Blast%20Beast:redaccion@theblastbeast.com?secret=JBSWY3DPEHPK3PXP&issuer=The%20Blast%20Beast',
  qrDataUrl: 'data:image/png;base64,AAAA',
};

function codes(...values: string[]): TwoFactorRecoveryCodesResponse {
  return { recoveryCodes: values, remaining: values.length };
}

describe('AdminAccountPage', () => {
  const changePassword = vi.fn();
  const getTwoFactorStatus = vi.fn();
  const setupTwoFactor = vi.fn();
  const enableTwoFactor = vi.fn();
  const disableTwoFactor = vi.fn();
  const regenerateTwoFactorRecoveryCodes = vi.fn();
  const originalClipboard = Object.getOwnPropertyDescriptor(
    navigator,
    'clipboard',
  );

  beforeEach(async () => {
    vi.clearAllMocks();
    changePassword.mockReturnValue(of(void 0));
    getTwoFactorStatus.mockReturnValue(of(DISABLED));
    setupTwoFactor.mockReturnValue(of(SETUP));
    enableTwoFactor.mockReturnValue(of(codes('ABCDE-FGHJK', 'MNPQR-STUVW')));
    disableTwoFactor.mockReturnValue(of(void 0));
    regenerateTwoFactorRecoveryCodes.mockReturnValue(of(codes('ZZZZZ-YYYYY')));
    await TestBed.configureTestingModule({
      imports: [AdminAccountPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            changePassword,
            getTwoFactorStatus,
            setupTwoFactor,
            enableTwoFactor,
            disableTwoFactor,
            regenerateTwoFactorRecoveryCodes,
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  function mount(status: TwoFactorStatus = DISABLED): ComponentFixture<AdminAccountPage> {
    getTwoFactorStatus.mockReturnValue(of(status));
    const fixture = TestBed.createComponent(AdminAccountPage);
    fixture.detectChanges();
    return fixture;
  }

  it('envía la contraseña actual y la nueva, y vuelve al login', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#current-password', 'Actual2026!');
    fill(root, '#new-password', 'NuevaClave2026!');
    fill(root, '#confirm-password', 'NuevaClave2026!');
    submit(formContaining(root, '#current-password'));

    expect(changePassword).toHaveBeenCalledWith(
      'Actual2026!',
      'NuevaClave2026!',
    );
    expect(navigate).toHaveBeenCalledWith(['/admin/login'], {
      queryParams: { passwordChanged: '1' },
    });
  });

  it('no envía el formulario si las contraseñas no coinciden', () => {
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#current-password', 'Actual2026!');
    fill(root, '#new-password', 'NuevaClave2026!');
    fill(root, '#confirm-password', 'OtraClave2026!');
    submit(formContaining(root, '#current-password'));
    fixture.detectChanges();

    expect(changePassword).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Las contraseñas no coinciden');
  });

  it('muestra el error de la API si no se puede cambiar la contraseña', () => {
    changePassword.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'La contraseña actual no es correcta',
          code: 'AUTH-007',
        },
      })),
    );
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#current-password', 'Actual2026!');
    fill(root, '#new-password', 'NuevaClave2026!');
    fill(root, '#confirm-password', 'NuevaClave2026!');
    submit(formContaining(root, '#current-password'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La contraseña actual no es correcta',
    );
  });

  it('carga el estado de la verificación en dos pasos al iniciar', () => {
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    expect(getTwoFactorStatus).toHaveBeenCalledOnce();
    expect(root.textContent).toContain('Verificación en dos pasos');
    expect(root.textContent).toContain('Desactivada');
    expect(buttonTexts(root)).toContain('Activar verificación en dos pasos');
  });

  it('muestra el estado activado, los códigos restantes y el aviso si quedan pocos', () => {
    const fixture = mount({
      enabled: true,
      pendingSetup: false,
      recoveryCodesRemaining: 2,
    });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Activada');
    expect(root.textContent).toMatch(/Códigos de recuperación restantes:\s*2/);
    expect(root.textContent).toContain('Te quedan pocos códigos de recuperación');
    expect(buttonTexts(root)).toContain('Regenerar códigos de recuperación');
    expect(buttonTexts(root)).toContain('Desactivar');
  });

  it('indica una configuración pendiente y permite reiniciarla o cancelar', () => {
    const fixture = mount({
      enabled: false,
      pendingSetup: true,
      recoveryCodesRemaining: 0,
    });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Configuración pendiente');
    expect(root.textContent).toContain(
      'Hay una configuración pendiente sin verificar',
    );
    expect(buttonTexts(root)).toContain('Reiniciar configuración');

    click(root, 'Reiniciar configuración');
    fixture.detectChanges();
    expect(root.querySelector('#setup-password')).not.toBeNull();

    click(root, 'Cancelar');
    fixture.detectChanges();
    expect(root.querySelector('#setup-password')).toBeNull();
    expect(buttonTexts(root)).toContain('Reiniciar configuración');
  });

  it('activa la verificación en dos pasos con contraseña, QR, clave manual y código', () => {
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Activar verificación en dos pasos');
    fixture.detectChanges();
    fill(root, '#setup-password', 'Redaccion2026!');
    submit(formContaining(root, '#setup-password'));
    fixture.detectChanges();

    expect(setupTwoFactor).toHaveBeenCalledWith('Redaccion2026!');
    expect(root.textContent).toContain('Configuración pendiente');
    const qr = root.querySelector<HTMLImageElement>('img[alt^="Código QR"]');
    expect(qr?.getAttribute('src')).toBe(SETUP.qrDataUrl);
    expect(root.querySelector('code')?.textContent?.trim()).toBe(SETUP.secret);

    fill(root, '#verify-code', ' 123456 ');
    submit(formContaining(root, '#verify-code'));
    fixture.detectChanges();

    expect(enableTwoFactor).toHaveBeenCalledWith('123456');
    expect(root.textContent).toContain(
      'Verificación en dos pasos activada. Guarda los códigos de recuperación.',
    );
    expect(root.textContent).toContain('Activada');
    expect(root.textContent).toMatch(/Códigos de recuperación restantes:\s*2/);
    const recoveryList = root.querySelector(
      '[aria-label="Códigos de recuperación"]',
    );
    expect(recoveryList?.textContent).toContain('ABCDE-FGHJK');
    expect(recoveryList?.textContent).toContain('MNPQR-STUVW');
    expect(buttonTexts(root)).toContain('Regenerar códigos de recuperación');
    expect(buttonTexts(root)).toContain('Copiar códigos');
    expect(buttonTexts(root)).toContain('He guardado los códigos');
  });

  it('no pide el QR si la contraseña de confirmación es demasiado corta', () => {
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Activar verificación en dos pasos');
    fixture.detectChanges();
    fill(root, '#setup-password', 'corta');
    submit(formContaining(root, '#setup-password'));
    fixture.detectChanges();

    expect(setupTwoFactor).not.toHaveBeenCalled();
    expect(root.textContent).toContain(
      'Introduce tu contraseña actual (mínimo 8 caracteres).',
    );
  });

  it('muestra el error de la API si la contraseña no es correcta al iniciar la configuración', () => {
    setupTwoFactor.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'La contraseña actual no es correcta',
          code: 'AUTH-007',
        },
      })),
    );
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Activar verificación en dos pasos');
    fixture.detectChanges();
    fill(root, '#setup-password', 'Incorrecta2026!');
    submit(formContaining(root, '#setup-password'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La contraseña actual no es correcta',
    );
    expect(root.querySelector('#setup-password')).not.toBeNull();
  });

  it('muestra el error si el código de verificación no es válido y permite reintentar', () => {
    enableTwoFactor.mockReturnValueOnce(
      throwError(() => ({
        error: {
          detail: 'Código de verificación incorrecto',
          code: 'AUTH-011',
        },
      })),
    );
    const fixture = mount();
    const root = reachSetupVerify(fixture);

    fill(root, '#verify-code', '000000');
    submit(formContaining(root, '#verify-code'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Código de verificación incorrecto',
    );
    expect(root.querySelector('#verify-code')).not.toBeNull();
    expect(root.textContent).not.toContain('ABCDE-FGHJK');

    fill(root, '#verify-code', '123456');
    submit(formContaining(root, '#verify-code'));
    fixture.detectChanges();

    expect(enableTwoFactor).toHaveBeenLastCalledWith('123456');
    expect(root.textContent).toContain('ABCDE-FGHJK');
  });

  it('copia los códigos de recuperación y los oculta al confirmar que se han guardado', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const fixture = mount();
    const root = reachSetupVerify(fixture);
    fill(root, '#verify-code', '123456');
    submit(formContaining(root, '#verify-code'));
    fixture.detectChanges();

    click(root, 'Copiar códigos');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('ABCDE-FGHJK\nMNPQR-STUVW');
    expect(buttonTexts(root)).toContain('Códigos copiados');

    click(root, 'He guardado los códigos');
    fixture.detectChanges();

    expect(
      root.querySelector('[aria-label="Códigos de recuperación"]'),
    ).toBeNull();
    expect(root.textContent).not.toContain('ABCDE-FGHJK');
  });

  it('informa si el portapapeles no está disponible o falla al copiar', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    const fixture = mount();
    const root = reachSetupVerify(fixture);
    fill(root, '#verify-code', '123456');
    submit(formContaining(root, '#verify-code'));
    fixture.detectChanges();

    click(root, 'Copiar códigos');
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Este navegador no permite copiar al portapapeles',
    );

    const writeText = vi.fn().mockRejectedValue(new Error('denegado'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    click(root, 'Copiar códigos');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron copiar los códigos de recuperación',
    );
  });

  it('regenera los códigos de recuperación confirmando con contraseña y código', () => {
    regenerateTwoFactorRecoveryCodes.mockReturnValue(
      of(codes('ZZZZZ-YYYYY', 'WWWWW-VVVVV')),
    );
    const fixture = mount(ENABLED);
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Regenerar códigos de recuperación');
    fixture.detectChanges();
    fill(root, '#regenerate-password', 'Redaccion2026!');
    fill(root, '#regenerate-code', ' 654321 ');
    submit(formContaining(root, '#regenerate-password'));
    fixture.detectChanges();

    expect(regenerateTwoFactorRecoveryCodes).toHaveBeenCalledWith(
      'Redaccion2026!',
      '654321',
    );
    expect(root.textContent).toContain(
      'Códigos de recuperación regenerados. Los anteriores ya no sirven.',
    );
    expect(
      root.querySelector('[aria-label="Códigos de recuperación"]')?.textContent,
    ).toContain('ZZZZZ-YYYYY');
    expect(root.textContent).toMatch(/Códigos de recuperación restantes:\s*2/);
    expect(root.querySelector('#regenerate-password')).toBeNull();
  });

  it('muestra el error si falla la regeneración de códigos', () => {
    regenerateTwoFactorRecoveryCodes.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'Código de verificación incorrecto',
          code: 'AUTH-011',
        },
      })),
    );
    const fixture = mount(ENABLED);
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Regenerar códigos de recuperación');
    fixture.detectChanges();
    fill(root, '#regenerate-password', 'Redaccion2026!');
    fill(root, '#regenerate-code', '000000');
    submit(formContaining(root, '#regenerate-password'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Código de verificación incorrecto',
    );
    expect(root.querySelector('#regenerate-password')).not.toBeNull();
  });

  it('desactiva la verificación en dos pasos confirmando con contraseña y código', () => {
    const fixture = mount(ENABLED);
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Desactivar');
    fixture.detectChanges();
    fill(root, '#disable-password', 'Redaccion2026!');
    fill(root, '#disable-code', ' 123456 ');
    submit(formContaining(root, '#disable-password'));
    fixture.detectChanges();

    expect(disableTwoFactor).toHaveBeenCalledWith('Redaccion2026!', '123456');
    expect(root.textContent).toContain('Verificación en dos pasos desactivada.');
    expect(root.textContent).toContain('Desactivada');
    expect(buttonTexts(root)).toContain('Activar verificación en dos pasos');
    expect(
      root.querySelector('[aria-label="Códigos de recuperación"]'),
    ).toBeNull();
  });

  it('muestra el error si falla la desactivación', () => {
    disableTwoFactor.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'La contraseña actual no es correcta',
          code: 'AUTH-007',
        },
      })),
    );
    const fixture = mount(ENABLED);
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Desactivar');
    fixture.detectChanges();
    fill(root, '#disable-password', 'Incorrecta2026!');
    fill(root, '#disable-code', '123456');
    submit(formContaining(root, '#disable-password'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La contraseña actual no es correcta',
    );
    expect(root.querySelector('#disable-password')).not.toBeNull();
  });

  it('muestra el error si no se puede cargar el estado de la verificación en dos pasos', () => {
    getTwoFactorStatus.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'No se pudo cargar el estado 2FA',
          code: 'AUTH-010',
        },
      })),
    );
    const fixture = TestBed.createComponent(AdminAccountPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo cargar el estado 2FA',
    );
    expect(root.textContent).not.toContain(
      'Cargando estado de la verificación en dos pasos',
    );
  });
});

function reachSetupVerify(fixture: ComponentFixture<AdminAccountPage>): HTMLElement {
  const root = fixture.nativeElement as HTMLElement;
  click(root, 'Activar verificación en dos pasos');
  fixture.detectChanges();
  fill(root, '#setup-password', 'Redaccion2026!');
  submit(formContaining(root, '#setup-password'));
  fixture.detectChanges();
  return root;
}

function buttonTexts(root: Element): string[] {
  return [...root.querySelectorAll('button')].map(
    (button) => button.textContent?.trim() ?? '',
  );
}

function click(root: Element, text: string): void {
  const match = [...root.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === text,
  );
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  match.click();
}

function fill(root: Element, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector);
  if (!input) {
    throw new Error(`No se encontró ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function formContaining(root: Element, selector: string): HTMLFormElement {
  const form = root.querySelector(selector)?.closest('form');
  if (!form) {
    throw new Error(`No se encontró el formulario de ${selector}`);
  }
  return form as HTMLFormElement;
}

function submit(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit'));
}
