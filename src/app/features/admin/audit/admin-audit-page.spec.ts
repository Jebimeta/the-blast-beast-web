import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type { AuditEntry, AuditPage } from '../../../core/api/admin.models';
import { AdminAuditPage } from './admin-audit-page';

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    actorId: 1,
    actorName: 'Redacción Blast Beast',
    action: 'article.publish',
    entityType: 'article',
    entityId: 42,
    summary: 'Artículo publicado: Metallica anuncia gira',
    createdAt: '2026-03-01T09:00:00Z',
    ...overrides,
  };
}

function pageOf(
  content: AuditEntry[],
  overrides: Partial<AuditPage> = {},
): AuditPage {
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

function button(root: Element, text: string): HTMLButtonElement {
  const match = [...root.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!match) {
    throw new Error(`No se encontró el botón ${text}`);
  }
  return match;
}

describe('AdminAuditPage', () => {
  const listAudit = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    listAudit.mockReturnValue(of(pageOf([])));
    await TestBed.configureTestingModule({
      imports: [AdminAuditPage],
      providers: [{ provide: AdminApiService, useValue: { listAudit } }],
    }).compileComponents();
  });

  it('lista las entradas con etiquetas legibles, actor, entidad y fecha', () => {
    listAudit.mockReturnValue(
      of(
        pageOf([
          entry(),
          entry({
            id: 2,
            actorId: null,
            actorName: 'Sistema',
            action: 'article.publish_scheduled',
            entityId: 43,
            summary: 'Publicación programada: Gira de verano',
            createdAt: '2026-03-02T09:00:00Z',
          }),
          entry({
            id: 3,
            actorName: 'Redacción',
            action: 'custom.action',
            entityType: 'system',
            entityId: null,
            summary: 'Acción sin etiqueta',
            createdAt: '2026-03-03T09:00:00Z',
          }),
        ]),
      ),
    );
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(listAudit).toHaveBeenCalledWith(0, 20);
    expect(root.textContent).toContain('3 registros');
    const items = [...root.querySelectorAll('ol > li')];
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toContain('Publicar');
    expect(items[0].textContent).toContain('article.publish');
    expect(items[0].textContent).toContain(
      'Artículo publicado: Metallica anuncia gira',
    );
    expect(items[0].textContent).toContain(
      'Redacción Blast Beast · article #42',
    );
    expect(items[0].textContent).toContain('01 mar 2026, 10:00');
    expect(items[1].textContent).toContain('Publicación programada');
    expect(items[1].textContent).toContain('Sistema · article #43');
    expect(items[2].textContent).toContain('custom.action');
    expect(items[2].textContent).toContain('Redacción · system');
    expect(
      root.querySelector('nav[aria-label="Paginación de auditoría"]'),
    ).toBeNull();
  });

  it('pagina de 20 en 20 con Anterior y Siguiente', () => {
    listAudit.mockImplementation((page = 0) =>
      of(
        pageOf([entry({ id: page + 1, summary: `Resumen de la página ${page}` })], {
          page,
          totalElements: 45,
          totalPages: 3,
          first: page === 0,
          last: page === 2,
        }),
      ),
    );
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(listAudit).toHaveBeenLastCalledWith(0, 20);
    expect(root.textContent).toContain('1 / 3');
    expect(button(root, '← Anterior').disabled).toBe(true);
    expect(button(root, 'Siguiente →').disabled).toBe(false);

    button(root, 'Siguiente →').click();
    fixture.detectChanges();
    expect(listAudit).toHaveBeenLastCalledWith(1, 20);
    expect(root.textContent).toContain('Resumen de la página 1');
    expect(root.textContent).toContain('2 / 3');
    expect(button(root, '← Anterior').disabled).toBe(false);

    button(root, 'Siguiente →').click();
    fixture.detectChanges();
    expect(listAudit).toHaveBeenLastCalledWith(2, 20);
    expect(root.textContent).toContain('3 / 3');
    expect(button(root, 'Siguiente →').disabled).toBe(true);

    button(root, '← Anterior').click();
    fixture.detectChanges();
    expect(listAudit).toHaveBeenLastCalledWith(1, 20);
    expect(root.textContent).toContain('2 / 3');
  });

  it('muestra el estado vacío cuando no hay actividad', () => {
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Sin actividad registrada');
    expect(root.textContent).toContain('0 registros');
  });

  it('muestra el detalle del error si falla la carga', () => {
    listAudit.mockReturnValue(
      throwError(() => ({
        error: { detail: 'No se pudo leer el registro', code: 'AUD-001' },
      })),
    );
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo leer el registro',
    );
  });

  it('traduce las acciones de verificación en dos pasos', () => {
    listAudit.mockReturnValue(
      of(
        pageOf([
          entry({
            id: 1,
            action: 'two-factor.enable',
            entityType: 'user',
            entityId: 1,
            summary: '2FA activada',
          }),
          entry({
            id: 2,
            action: 'two-factor.recovery_codes',
            entityType: 'user',
            entityId: 1,
            summary: 'Códigos de recuperación regenerados',
          }),
          entry({
            id: 3,
            action: 'two-factor.disable',
            entityType: 'user',
            entityId: 1,
            summary: '2FA desactivada',
          }),
          entry({
            id: 4,
            action: 'user.two-factor.reset',
            entityType: 'user',
            entityId: 2,
            summary: '2FA restablecida',
          }),
        ]),
      ),
    );
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const items = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('ol > li'),
    ];

    expect(items[0].textContent).toContain('Activar verificación en dos pasos');
    expect(items[1].textContent).toContain(
      'Regenerar códigos de recuperación',
    );
    expect(items[2].textContent).toContain(
      'Desactivar verificación en dos pasos',
    );
    expect(items[3].textContent).toContain(
      'Restablecer verificación en dos pasos',
    );
  });

  it('recarga la página actual al pulsar Actualizar', () => {
    listAudit
      .mockReturnValueOnce(of(pageOf([entry()])))
      .mockReturnValueOnce(
        of(pageOf([entry({ id: 2, summary: 'Nueva entrada registrada' })])),
      );
    const fixture = TestBed.createComponent(AdminAuditPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    button(root, 'Actualizar').click();
    fixture.detectChanges();

    expect(listAudit).toHaveBeenCalledTimes(2);
    expect(listAudit).toHaveBeenLastCalledWith(0, 20);
    expect(root.textContent).toContain('Nueva entrada registrada');
  });
});
