import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ForgotPasswordRequest,
  INVITATION_INVALID_CODE,
  Invitation,
  LoginRequest,
  LoginResponse,
  PASSWORD_RESET_INVALID_CODE,
  PasswordReset,
  ResetPasswordRequest,
  SetPasswordRequest,
} from '../models/auth.model';

/** Cliente de `AuthController` (`/auth`, endpoints públicos con rate limiting). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  /** 200 con token y usuario; 401 si las credenciales no sirven; 429 si hubo demasiados intentos. */
  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, request);
  }

  /** Valida el token de invitación. 410 (`INVITATION_INVALID`) si no sirve. */
  getInvitation(token: string): Observable<Invitation> {
    return this.http.get<Invitation>(`${this.apiUrl}/invitation`, { params: { token } });
  }

  /** 204 si quedó guardada; 400 si la contraseña no cumple las reglas; 410 si el token no sirve. */
  setPassword(request: SetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/set-password`, request);
  }

  /**
   * "¿Olvidó su contraseña?". 202 si el correo es de un usuario activo o no está registrado (misma
   * respuesta; el enlace sale en segundo plano); 403 `USER_BLOCKED` si la cuenta está bloqueada;
   * 409 `PASSWORD_NOT_SET` si aún no creó su contraseña; 400 si el formato no es válido; 429 si
   * hubo demasiados intentos.
   */
  forgotPassword(request: ForgotPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/forgot-password`, request);
  }

  /** Valida el token del correo de recuperación. 410 (`PASSWORD_RESET_INVALID`) si no sirve. */
  getPasswordReset(token: string): Observable<PasswordReset> {
    return this.http.get<PasswordReset>(`${this.apiUrl}/reset-password`, { params: { token } });
  }

  /** Actualiza la contraseña. 204 si quedó; 400 si no cumple las reglas; 410 si el token no sirve. */
  resetPassword(request: ResetPasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/reset-password`, request);
  }
}

/** ¿El backend dijo que el enlace de invitación no es válido? */
export function esInvitacionInvalida(error: unknown): boolean {
  return esEnlaceInvalido(error, INVITATION_INVALID_CODE);
}

/** ¿El backend dijo que el enlace de recuperación de contraseña no es válido? */
export function esRecuperacionInvalida(error: unknown): boolean {
  return esEnlaceInvalido(error, PASSWORD_RESET_INVALID_CODE);
}

function esEnlaceInvalido(error: unknown, code: string): boolean {
  return error instanceof HttpErrorResponse && error.status === 410 && error.error?.code === code;
}
