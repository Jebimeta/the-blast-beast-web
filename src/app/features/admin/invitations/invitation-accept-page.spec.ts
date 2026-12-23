import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import type { AuthUser, InvitationInfo } from '../../../core/api/admin.models';
import { AuthService } from '../../../core/api/auth.service';
import { SITE_URL } from '../../../core/seo/site-url';
import { InvitationAcceptPage } from './invitation-accept-page';

const TOKEN = 'tok-invitacion-123';
const SITE = 'https://theblastbeast.test';

const info: InvitationInfo = {
  email: 'nueva@theblastbeast.com',
  displayName: 'Nueva Redactora',
  expiresAt: '2026-03-01T10:00:00Z',
};

const createdUser: AuthUser = {
  id: 10,
  email: info.email,
  displayName: info.displayName,
  role: 'EDITOR',
};

describe('InvitationAcceptPage', () => {
  const getInvitation = vi.fn();
  const acceptInvitation = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    getInvitation.mockReturnValue(of(info));
    await TestBed.configureTestingModule({
      imports: [InvitationAcceptPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ token: TOKEN }) },
          },
        },
        { provide: AuthService, useValue: { getInvitation, acceptInvitation } },
        { provide: SITE_URL, useValue: SITE },
      ],
    }).compileComponents();
  });

  it('carga la invitación, muestra sus datos y marca la página como no indexable', () => {
    const fixture = TestBed.createComponent(InvitationAcceptPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(getInvitation).toHaveBeenCalledWith(TOKEN);
    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Activa tu cuenta',
    );
    expect(root.textContent).toContain('Nueva Redactora');
    expect(root.textContent).toContain('nueva@theblastbeast.com');
    expect(root.textContent).toContain('El enlace caduca el 01 mar 2026, 11:00');
    expect(TestBed.inject(Title).getTitle()).toContain('Aceptar invitación');
    expect(
      document.head
        .querySelector('meta[name="robots"]')
        ?.getAttribute('content'),
    ).toBe('noindex,follow');
  });

  it('valida longitud y coincidencia de las contraseñas antes de enviar', () => {
    const fixture = TestBed.createComponent(InvitationAcceptPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#invitation-password', 'corta');
    fill(root, '#invitation-confirm', 'corta');
    submit(root);
    fixture.detectChanges();

    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(root.textContent).toContain(
      'La contraseña debe tener entre 12 y 200 caracteres.',
    );

    fill(root, '#invitation-password', 'ClaveSegura2026!');
    fill(root, '#invitation-confirm', 'OtraClave2026!');
    submit(root);
    fixture.detectChanges();

    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Las contraseñas no coinciden.');
  });

  it('acepta la invitación con la contraseña elegida y entra al panel', () => {
    acceptInvitation.mockReturnValue(of(createdUser));
    const fixture = TestBed.createComponent(InvitationAcceptPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = vi
      .spyOn(router, 'navigateByUrl')
      .mockResolvedValue(true);

    fill(root, '#invitation-password', 'ClaveSegura2026!');
    fill(root, '#invitation-confirm', 'ClaveSegura2026!');
    submit(root);
    fixture.detectChanges();

    expect(acceptInvitation).toHaveBeenCalledWith(TOKEN, 'ClaveSegura2026!');
    expect(navigateSpy).toHaveBeenCalledWith('/admin');
  });

  it('muestra el error de la API y permite reintentar', () => {
    acceptInvitation.mockReturnValue(
      throwError(() => ({
        error: { detail: 'La invitación ha caducado', code: 'INV-002' },
      })),
    );
    const fixture = TestBed.createComponent(InvitationAcceptPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    fill(root, '#invitation-password', 'ClaveSegura2026!');
    fill(root, '#invitation-confirm', 'ClaveSegura2026!');
    submit(root);
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La invitación ha caducado',
    );
    expect(button(root, 'Activar cuenta').disabled).toBe(false);
  });

  it('explica el fallo cuando el enlace no es válido o ha caducado', () => {
    getInvitation.mockReturnValue(
      throwError(() => ({
        error: { detail: 'La invitación ha caducado', code: 'INV-002' },
      })),
    );
    const fixture = TestBed.createComponent(InvitationAcceptPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent?.trim()).toBe(
      'Invitación no válida',
    );
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'La invitación ha caducado',
    );
    expect(root.textContent).toContain(
      'Pide a administración un enlace nuevo.',
    );
    expect(root.querySelector('form')).toBeNull();
  });
});

function fill(root: Element, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector);
  if (!input) {
    throw new Error(`No se encontró ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function submit(root: Element): void {
  const form = root.querySelector('form');
  if (!form) {
    throw new Error('No se encontró el formulario');
  }
  form.dispatchEvent(new Event('submit'));
}

function button(root: Element, text: string): HTMLButtonElement {
  const match = [...root.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  return match;
}
