import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import type { AuthUser } from '../../core/api/admin.models';
import { AuthService, type LoginOutcome } from '../../core/api/auth.service';
import { AdminLoginPage } from './login-page';

const USER: AuthUser = {
  id: 1,
  email: 'redaccion@theblastbeast.com',
  displayName: 'Redacción Blast Beast',
  role: 'ADMIN',
};

const CHALLENGE: LoginOutcome = {
  twoFactorRequired: true,
  challengeToken: 'reto-2fa',
  challengeExpiresIn: 300,
};

describe('AdminLoginPage', () => {
  const isAuthenticated = vi.fn(() => false);
  const ensureSession = vi.fn(() => of(false));
  const login = vi.fn();
  const loginTwoFactor = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    isAuthenticated.mockReturnValue(false);
    ensureSession.mockReturnValue(of(false));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function configure(query: Record<string, string> = {}): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AdminLoginPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(query) },
          },
        },
        {
          provide: AuthService,
          useValue: { isAuthenticated, ensureSession, login, loginTwoFactor },
        },
      ],
    }).compileComponents();
  }

  it('inicia sesión sin 2FA y entra al panel respetando returnUrl', async () => {
    await configure({ returnUrl: '/admin/articulos' });
    login.mockReturnValue(of({ twoFactorRequired: false, user: USER }));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    expect(login).toHaveBeenCalledWith(
      'redaccion@theblastbeast.com',
      'Redaccion2026!',
    );
    expect(loginTwoFactor).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/admin/articulos');
  });

  it('pide el código 2FA, lo envía y entra al panel', async () => {
    await configure();
    login.mockReturnValue(of(CHALLENGE));
    loginTwoFactor.mockReturnValue(of(USER));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    expect(login).toHaveBeenCalledWith(
      'redaccion@theblastbeast.com',
      'Redaccion2026!',
    );
    expect(loginTwoFactor).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(root.querySelector('h1')?.textContent).toContain(
      'Verificación en dos pasos',
    );
    expect(root.textContent).toContain('Ente Auth');
    expect(root.querySelector('#email')).toBeNull();

    fill(root, '#code', ' 123456 ');
    submit(formContaining(root, '#code'));
    fixture.detectChanges();

    expect(loginTwoFactor).toHaveBeenCalledWith('reto-2fa', '123456');
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('muestra el error si el código es incorrecto y permite reintentar', async () => {
    await configure();
    login.mockReturnValue(of(CHALLENGE));
    loginTwoFactor
      .mockReturnValueOnce(
        throwError(() => ({
          error: {
            detail: 'Código de verificación incorrecto',
            code: 'AUTH-011',
          },
        })),
      )
      .mockReturnValueOnce(of(USER));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    fill(root, '#code', '000000');
    submit(formContaining(root, '#code'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Código de verificación incorrecto',
    );
    expect(root.querySelector('h1')?.textContent).toContain(
      'Verificación en dos pasos',
    );
    expect(navigate).not.toHaveBeenCalled();

    fill(root, '#code', '123456');
    submit(formContaining(root, '#code'));
    fixture.detectChanges();

    expect(loginTwoFactor).toHaveBeenLastCalledWith('reto-2fa', '123456');
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('vuelve al paso de credenciales si el reto 2FA ha caducado (AUTH-010)', async () => {
    await configure();
    login.mockReturnValue(of(CHALLENGE));
    loginTwoFactor.mockReturnValue(
      throwError(() => ({
        error: { detail: 'El reto ha caducado', code: 'AUTH-010' },
      })),
    );
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    fill(root, '#code', '123456');
    submit(formContaining(root, '#code'));
    fixture.detectChanges();

    expect(root.querySelector('h1')?.textContent).toContain('Acceso al panel');
    expect(root.querySelector('#code')).toBeNull();
    expect(root.querySelector('#email')).not.toBeNull();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La verificación en dos pasos ha caducado. Introduce de nuevo tus credenciales.',
    );
  });

  it('permite volver a credenciales con «Usar otra cuenta»', async () => {
    await configure();
    login.mockReturnValue(of(CHALLENGE));
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    click(root, '← Usar otra cuenta');
    fixture.detectChanges();

    expect(root.querySelector('h1')?.textContent).toContain('Acceso al panel');
    expect(root.querySelector('#email')).not.toBeNull();
    expect(root.querySelector('#code')).toBeNull();
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });

  it('muestra el error de credenciales de la API y no avanza', async () => {
    await configure();
    login.mockReturnValue(
      throwError(() => ({
        error: { detail: 'Credenciales incorrectas', code: 'AUTH-001' },
      })),
    );
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Incorrecta2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Credenciales incorrectas',
    );
    expect(root.querySelector('h1')?.textContent).toContain('Acceso al panel');
  });

  it('no envía credenciales inválidas', async () => {
    await configure();
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'no-es-correo');
    fill(root, '#password', 'corta');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    expect(login).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Introduce un correo válido.');
    expect(root.textContent).toContain(
      'La contraseña debe tener al menos 8 caracteres.',
    );
  });

  it('no envía un código 2FA demasiado corto', async () => {
    await configure();
    login.mockReturnValue(of(CHALLENGE));
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#email', 'redaccion@theblastbeast.com');
    fill(root, '#password', 'Redaccion2026!');
    submit(formContaining(root, '#email'));
    fixture.detectChanges();

    fill(root, '#code', '123');
    submit(formContaining(root, '#code'));
    fixture.detectChanges();

    expect(loginTwoFactor).not.toHaveBeenCalled();
    expect(root.textContent).toContain(
      'Introduce el código de 6 dígitos o uno de recuperación.',
    );
  });

  it('muestra el aviso tras cambiar la contraseña', async () => {
    await configure({ passwordChanged: '1' });
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Contraseña actualizada. Inicia sesión con la nueva.',
    );
  });

  it('redirige al panel si ya hay sesión iniciada', async () => {
    await configure();
    isAuthenticated.mockReturnValue(true);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLoginPage);
    fixture.detectChanges();

    expect(ensureSession).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/admin');
    expect(fixture.nativeElement.textContent).toContain('Acceso al panel');
  });

  it('redirige al panel si la cookie de refresco restaura la sesión', async () => {
    await configure();
    ensureSession.mockReturnValue(of(true));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    TestBed.createComponent(AdminLoginPage);

    expect(ensureSession).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/admin');
  });
});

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
