import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { INVITATION_INVALID_CODE, Invitation, SetPasswordRequest } from '../models/auth.model';

/** Cliente de `AuthController` (`/auth`, endpoints públicos con rate limiting). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  /** Valida el token de invitación. 410 (`INVITATION_INVALID`) si no sirve. */
  getInvitation(token: string): Observable<Invitation> {
    return this.http.get<Invitation>(`${this.apiUrl}/invitation`, { params: { token } });
  }

  /** 204 si quedó guardada; 400 si la contraseña no cumple las reglas; 410 si el token no sirve. */
  setPassword(request: SetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/set-password`, request);
  }
}

/** ¿El backend dijo que el enlace de invitación no es válido? */
export function esInvitacionInvalida(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    error.status === 410 &&
    error.error?.code === INVITATION_INVALID_CODE
  );
}
