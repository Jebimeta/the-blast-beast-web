import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type { AdminUser, AdminUserPage, AuthUser } from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { AdminUsersPage } from './admin-users-page';

function editor(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 1,
    email: 'redactor@theblastbeast.com',
    displayName: 'Redactor Uno',
    role: 'EDITOR',
    status: 'ACTIVE',
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-02-11T10:00:00Z',
    ...overrides,
  };
}

function pageOf(content: AdminUser[], overrides: Partial<AdminUserPage> = {}): AdminUserPage {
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
  const createUser = vi.fn();
  const updateUser = vi.fn();
  const resetUserPassword = vi.fn();
  const deleteUser = vi.fn();

  function setup(users: AdminUser[] = [editor()]) {
    listUsers.mockReturnValue(of(pageOf(users)));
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
            createUser,
            updateUser,
            resetUserPassword,
            deleteUser,
          },
        },
        { provide: AuthService, useValue: { user: adminUser } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('carga los redactores y pide el rol EDITOR por defecto', () => {
    const fixture = setup();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(listUsers).toHaveBeenCalledWith({
      page: 0,
      size: 20,
      q: undefined,
      role: 'EDITOR',
      status: undefined,
    });
    expect(root.textContent).toContain('Redactor Uno');
    expect(root.textContent).toContain('redactor@theblastbeast.com');
    expect(root.textContent).toContain('1 en total');
  });

  it('crea un redactor y vuelve a cargar la primera página de redactores', () => {
    const created = editor({
      id: 12,
      displayName: 'Nueva Redactora',
      email: 'nueva@theblastbeast.com',
    });
    createUser.mockReturnValue(of(created));
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Nuevo redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', '  Nueva Redactora  ');
    fill(root, '#new-email', 'Nueva@TheBlastBeast.com');
    fill(root, '#new-password', 'ClaveSegura2026!');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(createUser).toHaveBeenCalledWith({
      displayName: 'Nueva Redactora',
      email: 'nueva@theblastbeast.com',
      password: 'ClaveSegura2026!',
    });
    expect(root.textContent).toContain('Redactor creado: Nueva Redactora');
    expect(listUsers).toHaveBeenLastCalledWith({
      page: 0,
      size: 20,
      q: undefined,
      role: 'EDITOR',
      status: undefined,
    });
  });

  it('no crea el perfil si la contraseña es demasiado corta', () => {
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Nuevo redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Corto');
    fill(root, '#new-email', 'corto@theblastbeast.com');
    fill(root, '#new-password', 'corta');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(createUser).not.toHaveBeenCalled();
    expect(root.textContent).toContain('La contraseña debe tener entre 12 y 200 caracteres.');
  });

  it('muestra el detalle del error de la API al crear', () => {
    createUser.mockReturnValue(
      throwError(() => ({
        error: { detail: 'Ya existe un perfil con ese correo', code: 'USER-002' },
      })),
    );
    const fixture = setup([]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    click(root, '+ Nuevo redactor');
    fixture.detectChanges();
    fill(root, '#new-display-name', 'Redactor Duplicado');
    fill(root, '#new-email', 'duplicado@theblastbeast.com');
    fill(root, '#new-password', 'ClaveSegura2026!');
    submit(formContaining(root, '#new-display-name'));
    fixture.detectChanges();

    expect(root.textContent).toContain('Ya existe un perfil con ese correo');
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
        error: { detail: 'El perfil tiene contenido asociado', code: 'USER-005' },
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

    const rows = root.querySelectorAll('ul > li');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Tú');
    expect(buttonTexts(rows[0])).not.toContain('Desactivar');
    expect(buttonTexts(rows[0])).not.toContain('Eliminar');
    expect(buttonTexts(rows[1])).toContain('Desactivar');
    expect(buttonTexts(rows[1])).not.toContain('Eliminar');
  });
});

function buttonTexts(root: Element): string[] {
  return [...root.querySelectorAll('button')].map((button) => button.textContent?.trim() ?? '');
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
