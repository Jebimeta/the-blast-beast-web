import { provideHttpClient } from '@angular/common/http';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { PageLoadingService } from './layout/page-skeleton/page-loading.service';
import type { SkeletonVariant } from './layout/page-skeleton/page-loading.service';

describe('App', () => {
  let pageLoading: {
    visible: WritableSignal<boolean>;
    variant: WritableSignal<SkeletonVariant>;
  };

  beforeEach(async () => {
    pageLoading = {
      visible: signal(false),
      variant: signal<SkeletonVariant>('cards'),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: PageLoadingService, useValue: pageLoading },
      ],
    }).compileComponents();
  });

  it('se crea y monta el router con cabecera y pie', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-header')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-footer')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-page-skeleton')).toBeNull();
  });

  it('oculta el outlet y pinta el esqueleto mientras la página carga', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const content = fixture.nativeElement.querySelector('[data-page-content]') as HTMLElement;
    expect(content.hidden).toBe(false);

    pageLoading.visible.set(true);
    fixture.detectChanges();

    expect(content.hidden).toBe(true);
    expect(fixture.nativeElement.querySelector('app-page-skeleton')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('app-page-skeleton [data-skeleton="cards"]'),
    ).toBeTruthy();

    pageLoading.visible.set(false);
    fixture.detectChanges();

    expect(content.hidden).toBe(false);
    expect(fixture.nativeElement.querySelector('app-page-skeleton')).toBeNull();
  });
});
