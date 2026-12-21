import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { PageSkeleton } from './page-skeleton';

describe('PageSkeleton', () => {
  let fixture: ComponentFixture<PageSkeleton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageSkeleton],
    }).compileComponents();

    fixture = TestBed.createComponent(PageSkeleton);
  });

  function query(selector: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(selector) as HTMLElement | null;
  }

  it('anuncia la carga y pinta tarjetas por defecto', () => {
    fixture.detectChanges();

    const status = query('[role="status"]');
    expect(status).toBeTruthy();
    expect(status?.textContent).toContain('Cargando la página');
    expect(query('[data-skeleton="cards"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
  });

  it('cambia la forma según la variante', () => {
    fixture.componentRef.setInput('variant', 'table');
    fixture.detectChanges();
    expect(query('[data-skeleton="table"]')).toBeTruthy();
    expect(query('[data-skeleton="cards"]')).toBeNull();

    fixture.componentRef.setInput('variant', 'article');
    fixture.detectChanges();
    expect(query('[data-skeleton="article"]')).toBeTruthy();
    expect(query('[data-skeleton="table"]')).toBeNull();
  });
});
