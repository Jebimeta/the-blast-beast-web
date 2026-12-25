import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import type {
  AuthResponse,
  AuthUser,
  ChangePasswordRequest,
  InvitationAcceptRequest,
  InvitationInfo,
  LoginRequest,
  LoginResponse,
  TwoFactorCodeRequest,
  TwoFactorConfirmRequest,
  TwoFactorLoginRequest,
  TwoFactorRecoveryCodesResponse,
  TwoFactorSetupRequest,
  TwoFactorSetupResponse,
  TwoFactorStatus,
} from './admin.models';

export type LoginOutcome =
  | { twoFactorRequired: false; user: AuthUser }
  | {
      twoFactorRequired: true;
      challengeToken: string;
      challengeExpiresIn: number;
    };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly userSignal = signal<AuthUser | null>(null);
  private refreshRequest?: Observable<AuthUser | null>;

  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.accessTokenSignal() !== null);
  readonly isAdmin = computed(() => this.userSignal()?.role === 'ADMIN');

  accessToken(): string | null {
    return this.accessTokenSignal();
  }

  login(email: string, password: string): Observable<LoginOutcome> {
    const body: LoginRequest = { email, password };
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/api/v1/auth/login`, body, {
        withCredentials: true,
      })
      .pipe(
        map((response): LoginOutcome => {
          if (response.twoFactorRequired) {
            if (!response.challengeToken) {
              throw new Error('La API no devolvió el reto de verificación');
            }
            return {
              twoFactorRequired: true,
              challengeToken: response.challengeToken,
              challengeExpiresIn: response.challengeExpiresIn ?? 300,
            };
          }
          if (!response.accessToken || !response.user) {
            throw new Error('La API no devolvió la sesión');
          }
          this.setSession({
            accessToken: response.accessToken,
            tokenType: response.tokenType ?? 'Bearer',
            expiresIn: response.expiresIn ?? 0,
            user: response.user,
          });
          return { twoFactorRequired: false, user: response.user };
        }),
      );
  }

  /** Completa el login cuando la cuenta tiene 2FA con un código TOTP o de recuperación. */
  loginTwoFactor(challengeToken: string, code: string): Observable<AuthUser> {
    const body: TwoFactorLoginRequest = { challengeToken, code };
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/api/v1/auth/login/2fa`, body, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.setSession(response)),
        map((response) => response.user),
      );
  }

  getTwoFactorStatus(): Observable<TwoFactorStatus> {
    return this.http.get<TwoFactorStatus>(`${this.baseUrl}/api/v1/auth/2fa`);
  }

  setupTwoFactor(password: string): Observable<TwoFactorSetupResponse> {
    const body: TwoFactorSetupRequest = { password };
    return this.http.post<TwoFactorSetupResponse>(
      `${this.baseUrl}/api/v1/auth/2fa/setup`,
      body,
    );
  }

  enableTwoFactor(code: string): Observable<TwoFactorRecoveryCodesResponse> {
    const body: TwoFactorCodeRequest = { code };
    return this.http.post<TwoFactorRecoveryCodesResponse>(
      `${this.baseUrl}/api/v1/auth/2fa/enable`,
      body,
    );
  }

  disableTwoFactor(
    password: string,
    code: string,
  ): Observable<void> {
    const body: TwoFactorConfirmRequest = { password, code };
    return this.http.post<void>(
      `${this.baseUrl}/api/v1/auth/2fa/disable`,
      body,
    );
  }

  regenerateTwoFactorRecoveryCodes(
    password: string,
    code: string,
  ): Observable<TwoFactorRecoveryCodesResponse> {
    const body: TwoFactorConfirmRequest = { password, code };
    return this.http.post<TwoFactorRecoveryCodesResponse>(
      `${this.baseUrl}/api/v1/auth/2fa/recovery-codes`,
      body,
    );
  }

  getInvitation(token: string): Observable<InvitationInfo> {
    return this.http.get<InvitationInfo>(
      `${this.baseUrl}/api/v1/auth/invitations/${encodeURIComponent(token)}`,
    );
  }

  /**
   * Acepta una invitación: la API crea el perfil, inicia sesión y escribe la
   * cookie de refresco, así que aquí se guarda también el access token.
   */
  acceptInvitation(token: string, password: string): Observable<AuthUser> {
    const body: InvitationAcceptRequest = { token, password };
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/api/v1/auth/invitations/accept`, body, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.setSession(response)),
        map((response) => response.user),
      );
  }

  refresh(): Observable<AuthUser | null> {
    if (this.refreshRequest) {
      return this.refreshRequest;
    }
    this.refreshRequest = this.http
      .post<AuthResponse>(`${this.baseUrl}/api/v1/auth/refresh`, {}, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.setSession(response)),
        map((response) => response.user),
        catchError(() => {
          this.clear();
          return of(null);
        }),
        finalize(() => {
          this.refreshRequest = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshRequest;
  }

  ensureSession(): Observable<boolean> {
    if (this.accessTokenSignal()) {
      return of(true);
    }
    return this.refresh().pipe(map((user) => user !== null));
  }

  logout(): Observable<void> {
    return this.http
      .post<void>(`${this.baseUrl}/api/v1/auth/logout`, {}, { withCredentials: true })
      .pipe(
        catchError(() => of(undefined)),
        finalize(() => this.clear()),
      );
  }

  /**
   * Cambia la contraseña del usuario autenticado. La API revoca los refrescos y
   * borra la cookie; aquí se limpia también la sesión en memoria para que el
   * usuario vuelva a entrar con la contraseña nueva.
   */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    const body: ChangePasswordRequest = { currentPassword, newPassword };
    return this.http
      .post<void>(`${this.baseUrl}/api/v1/auth/password`, body, {
        withCredentials: true,
      })
      .pipe(tap(() => this.clear()));
  }

  clear(): void {
    this.accessTokenSignal.set(null);
    this.userSignal.set(null);
  }

  private setSession(response: AuthResponse): void {
    this.accessTokenSignal.set(response.accessToken);
    this.userSignal.set(response.user);
  }
}
