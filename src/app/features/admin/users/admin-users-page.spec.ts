import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminInvitation,
  AdminUser,
  AdminUserPage,
  AuthUser,
  InvitationCreatedResponse,
} from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { AdminUsersPage } from './admin-users-page';

function editor(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 1,
    email: 'redactor@theblastbeast.com',
    displayName: 'Redactor Uno',
    role: 'EDITOR',
    status: 'ACTIVE',
    twoFactorEnabled: false,
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-02-11T10:00:00Z',
    ...overrides,
  };
}

function pendingInvitation(
  overrides: Partial<AdminInvitation> = {},
): AdminInvitation {
  return {
    id: 7,
    email: 'pendiente@theblastbeast.com',
    displayName: 'Redactora Pendiente',
    expiresAt: '2026-03-01T10:00:00Z',
    createdAt: '2026-02-26T10:00:00Z',
    createdByName: 'Redacción Blast Beast',
    ...overrides,
  };
}

function pageOf(
  content: AdminUser[],
  overrides: Partial<AdminUserPage> = {},
): AdminUserPage {
  return {
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
    first: true,
    last: true,
    ...overrides,
  };
}

describe('AdminUsersPage', () => {
  const adminUser = signal<AuthUser | null>({
    id: 99,
    email: 'redaccion@theblastbeast.com',
    displayName: 'Redacción Blast Beast',
    role: 'ADMIN',
  });

  const listUsers = vi.fn();
  const listInvitations = vi.fn();
  const createInvitation = vi.fn();
  const revokeInvitation = vi.fn();
  const updateUser = vi.fn();
  const resetUserPassword = vi.fn();
  const resetUserTwoFactor = vi.fn();
  const deleteUser = vi.fn();
  const originalClipboard = Object.getOwnPropertyDescriptor(
    navigator,
    'clipboard',
  );

  function setup(
    users: AdminUser[] = [editor()],
    invitations: AdminInvitation[] = [],
  ) {
    listUsers.mockReturnValue(of(pageOf(users)));
    listInvitations.mockReturnValue(of(invitations));
    return TestBed.createComponent(AdminUsersPage);
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    adminUser.set({
      id: 99,
      email: 'redaccion@theblastbeast.com',
      displayName: 'Redacción Blast Beast',
      role: 'ADMIN',
    });
    await TestBed.configureTestingModule({
      imports: [AdminUsersPage],
      providers: [
        {
          provide: AdminApiService,
          useValue: {
            listUsers,
            listInvitations,
            createInvitation,
            revokeInvitation,
            updateUser,
            resetUserPassword,
            resetUserTwoFactor,
            deleteUser,
          },
        },
        { provide: AuthService, useValue: { user: adminUser } },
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

  it('carga los redactores y las invitaciones pendientes con rol EDITOR por defecto', () => {
    const fixture = setup([editor()], [pendingInvitation()]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(listUsers).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      q: undefined,
      role: 'EDITOR',
      status: undefined,
    });
    expect(listInvitations).toHaveBeenCalledOnce();
    expect(root.textContent).toContain('Redactor Uno');
    expect(root.textContent).toContain('redactor@theblastbeast.com');
    expect(root.textContent).toContain('1 en total');
    expect(root.textContent).toContain('Invitaciones pendientes');
    expect(root.textContent).toContain('Redactora Pendiente');
    expect(root.textContent).toContain('pendiente@theblastbeast.com');
    expect(root.textContent).toContain('Caduca el');
    expect(root.textContent).toContain('Invitada por Redacción Blast Beast');
  });

  it('crea una invitación, muestra el enlace manual y recarga las pendientes', () => {
    const invitation = pendingInvitation({
      id: 12,
      displayName: 'Nueva Redactora',
      email: 'nueva@theblastbeast.com',
    });
    const response: InvitationCreatedResponse = {
      invitation,
      delivery: 'manual',
      invitationUrl: 'http://localhost:8088/admin/invitar/token-manual',
    };
    createInvitation.mockReturnValue(of(response));
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Invitar redactor');
    fixture.detectChanges();
    expect(root.querySelector('#new-password')).toBeNull();
    fill(root, '#new-display-name', '  Nueva Redactora  ');
    fill(root, '#new-email', 'Nueva@TheBlastBeast.com');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(createInvitation).toHaveBeenCalledWith({
      displayName: 'Nueva Redactora',
      email: 'nueva@theblastbeast.com',
    });
    expect(root.textContent).toContain('Invitación creada para Nueva Redactora');
    expect(root.querySelector<HTMLInputElement>('#invitation-url')?.value).toBe(
      'http://localhost:8088/admin/invitar/token-manual',
    );
    expect(listInvitations).toHaveBeenCalledTimes(2);
  });

  it('indica el envío por correo y no muestra enlace manual si no hace falta', () => {
    const invitation = pendingInvitation({
      id: 13,
      displayName: 'Redactor Correo',
      email: 'correo@theblastbeast.com',
    });
    createInvitation.mockReturnValue(
      of<InvitationCreatedResponse>({ invitation, delivery: 'email' }),
    );
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Invitar redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Correo');
    fill(root, '#new-email', 'correo@theblastbeast.com');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(root.textContent).toContain(
      'Invitación enviada por correo a correo@theblastbeast.com',
    );
    expect(root.querySelector('#invitation-url')).toBeNull();
  });

  it('no crea la invitación si el correo no es válido', () => {
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Invitar redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Inválido');
    fill(root, '#new-email', 'no-es-un-correo');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(createInvitation).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Introduce un correo válido.');
  });

  it('muestra el detalle del error de la API al invitar', () => {
    createInvitation.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'Ya existe un perfil con ese correo',
          code: 'USER-002',
        },
      })),
    );
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Invitar redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Duplicado');
    fill(root, '#new-email', 'duplicado@theblastbeast.com');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(root.textContent).toContain('Ya existe un perfil con ese correo');
  });

  it('copia el enlace manual de invitación al portapapeles', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const invitation = pendingInvitation({
      id: 14,
      displayName: 'Redactor Copia',
      email: 'copia@theblastbeast.com',
    });
    createInvitation.mockReturnValue(
      of<InvitationCreatedResponse>({
        invitation,
        delivery: 'manual',
        invitationUrl: 'http://localhost:8088/admin/invitar/token-copia',
      }),
    );
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Invitar redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Copia');
    fill(root, '#new-email', 'copia@theblastbeast.com');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    click(root, 'Copiar enlace');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(
      'http://localhost:8088/admin/invitar/token-copia',
    );
    expect(buttonTexts(root)).toContain('Enlace copiado');
  });

  it('revoca una invitación pendiente tras confirmar y avisa del resultado', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const invitation = pendingInvitation();
    revokeInvitation.mockReturnValue(of(void 0));
    const fixture = setup([editor()], [invitation]);
    fixture.detectChanges();
    listInvitations.mockReturnValue(of([]));
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Revocar');
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(revokeInvitation).toHaveBeenCalledWith(7);
    expect(root.textContent).toContain(
      'Invitación revocada: pendiente@theblastbeast.com',
    );
    expect(root.textContent).toContain('No hay invitaciones pendientes.');
  });

  it('no revoca la invitación si se cancela la confirmación', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = setup([editor()], [pendingInvitation()]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Revocar');
    fixture.detectChanges();

    expect(revokeInvitation).not.toHaveBeenCalled();
  });

  it('edita nombre y correo manteniendo el estado del perfil', () => {
    updateUser.mockReturnValue(of(editor({ displayName: 'Redactor Renombrado' })));
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Editar');
    fixture.detectChanges();
    fill(root, '#edit-name-1', '  Redactor Renombrado  ');
    fill(root, '#edit-email-1', 'Renombrado@TheBlastBeast.com');
    submit(formContaining(root, '#edit-name-1'));
    fixture.detectChanges();

    expect(updateUser).toHaveBeenCalledWith(1, {
      displayName: 'Redactor Renombrado',
      email: 'renombrado@theblastbeast.com',
      status: 'ACTIVE',
    });
    expect(root.textContent).toContain('Perfil actualizado');
  });

  it('desactiva un redactor tras confirmar y lo reactiva sin confirmar', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    updateUser.mockReturnValue(of(editor({ status: 'DISABLED' })));
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Desactivar');
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(updateUser).toHaveBeenCalledWith(1, {
      displayName: 'Redactor Uno',
      email: 'redactor@theblastbeast.com',
      status: 'DISABLED',
    });
    expect(root.textContent).toContain('Perfil desactivado: Redactor Uno');

    const disabled = editor({ status: 'DISABLED' });
    listUsers.mockReturnValue(of(pageOf([disabled])));
    updateUser.mockReturnValue(of(editor({ status: 'ACTIVE' })));
    (fixture.componentInstance as unknown as { load(): void }).load();
    fixture.detectChanges();
    click(root, 'Reactivar');
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(updateUser).toHaveBeenLastCalledWith(1, {
      displayName: 'Redactor Uno',
      email: 'redactor@theblastbeast.com',
      status: 'ACTIVE',
    });
    expect(root.textContent).toContain('Perfil reactivado: Redactor Uno');
  });

  it('no desactiva si se cancela la confirmación', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Desactivar');
    fixture.detectChanges();

    expect(updateUser).not.toHaveBeenCalled();
  });

  it('restablece la contraseña de un redactor', () => {
    resetUserPassword.mockReturnValue(of(void 0));
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Restablecer contraseña');
    fixture.detectChanges();
    fill(root, '#reset-password-1', 'NuevaClave2026!');
    submit(formContaining(root, '#reset-password-1'));
    fixture.detectChanges();

    expect(resetUserPassword).toHaveBeenCalledWith(1, {
      password: 'NuevaClave2026!',
    });
    expect(root.textContent).toContain('Contraseña restablecida para Redactor Uno');
  });

  it('muestra el estado 2FA de cada perfil y solo permite restablecerlo a terceros', () => {
    const selfAdmin = editor({
      id: 99,
      email: 'redaccion@theblastbeast.com',
      displayName: 'Redacción Blast Beast',
      role: 'ADMIN',
      twoFactorEnabled: true,
    });
    const withTwoFactor = editor({
      id: 2,
      email: 'con2fa@theblastbeast.com',
      displayName: 'Redactora 2FA',
      twoFactorEnabled: true,
    });
    const withoutTwoFactor = editor({
      id: 3,
      email: 'sin2fa@theblastbeast.com',
      displayName: 'Redactor Sin 2FA',
    });
    const fixture = setup([selfAdmin, withTwoFactor, withoutTwoFactor]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const rows = root.querySelectorAll('section > ul > li');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('2FA activo');
    expect(buttonTexts(rows[0])).not.toContain('Restablecer 2FA');
    expect(rows[1].textContent).toContain('2FA activo');
    expect(buttonTexts(rows[1])).toContain('Restablecer 2FA');
    expect(rows[2].textContent).toContain('Sin 2FA');
    expect(buttonTexts(rows[2])).not.toContain('Restablecer 2FA');
  });

  it('restablece la verificación en dos pasos de un redactor tras confirmar', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    resetUserTwoFactor.mockReturnValue(of(void 0));
    const fixture = setup([editor({ twoFactorEnabled: true })]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Restablecer 2FA');
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(resetUserTwoFactor).toHaveBeenCalledWith(1);
    expect(root.textContent).toContain(
      'Verificación en dos pasos restablecida para Redactor Uno',
    );
    expect(listUsers).toHaveBeenCalledTimes(2);
  });

  it('no restablece 2FA si se cancela la confirmación', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = setup([editor({ twoFactorEnabled: true })]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Restablecer 2FA');
    fixture.detectChanges();

    expect(resetUserTwoFactor).not.toHaveBeenCalled();
  });

  it('muestra el error de la API si no se puede restablecer 2FA', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    resetUserTwoFactor.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'No se puede restablecer la verificación propia',
          code: 'USER_SELF_ACTION',
        },
      })),
    );
    const fixture = setup([editor({ twoFactorEnabled: true })]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Restablecer 2FA');
    fixture.detectChanges();

    expect(root.textContent).toContain(
      'No se puede restablecer la verificación propia',
    );
  });

  it('elimina un redactor tras confirmar y muestra el error si tiene contenido', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    deleteUser.mockReturnValue(of(void 0));
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, 'Eliminar');
    fixture.detectChanges();
    expect(confirmSpy).toHaveBeenCalledOnce();
    expect(deleteUser).toHaveBeenCalledWith(1);
    expect(root.textContent).toContain('Perfil eliminado: Redactor Uno');

    deleteUser.mockReturnValue(
      throwError(() => ({
        error: {
          detail: 'El perfil tiene contenido asociado',
          code: 'USER-005',
        },
      })),
    );
    click(root, 'Eliminar');
    fixture.detectChanges();
    expect(root.textContent).toContain('El perfil tiene contenido asociado');
  });

  it('protege la fila del administrador actual y la de otros administradores', () => {
    const admin = editor({
      id: 99,
      email: 'redaccion@theblastbeast.com',
      displayName: 'Redacción Blast Beast',
      role: 'ADMIN',
    });
    const otherAdmin = editor({
      id: 100,
      email: 'otro@theblastbeast.com',
      displayName: 'Otro Admin',
      role: 'ADMIN',
    });
    const fixture = setup([admin, otherAdmin]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const rows = root.querySelectorAll('section > ul > li');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Tú');
    expect(buttonTexts(rows[0])).not.toContain('Desactivar');
    expect(buttonTexts(rows[0])).not.toContain('Eliminar');
    expect(buttonTexts(rows[1])).toContain('Desactivar');
    expect(buttonTexts(rows[1])).not.toContain('Eliminar');
  });
});

function buttonTexts(root: Element): string[] {
  return [...root.querySelectorAll('button')].map(
    (button) => button.textContent?.trim() ?? '',
  );
}

function buttonByText(root: Element, text: string): HTMLButtonElement {
  const match = [...root.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === text,
  );
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  return match;
}

function click(root: Element, text: string): void {
  buttonByText(root, text).click();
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
