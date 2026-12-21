import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
  Router,
  type UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from '../api/auth.service';
import { adminOnlyGuard } from './admin-only.guard';

describe('adminOnlyGuard', () => {
  function run(isAdmin: boolean): boolean | UrlTree {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isAdmin: signal(isAdmin) },
        },
      ],
    });
    return TestBed.runInInjectionContext(() =>
      adminOnlyGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  }

  it('permite el paso a un administrador', () => {
    expect(run(true)).toBe(true);
  });

  it('redirige a un redactor a sus artículos', () => {
    const result = run(false);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(result as UrlTree)).toBe('/admin/articulos');
  });
});
