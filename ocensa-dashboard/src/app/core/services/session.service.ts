import { Injectable, signal } from '@angular/core';

/** Clave en sessionStorage: la sesión dura lo que dure la pestaña. */
const SESSION_KEY = 'cic.session.correo';

/**
 * Usuario con la sesión iniciada: fuente única para el header (`layout/topbar`).
 *
 * PROVISIONAL: el backend aún no tiene endpoint de login, así que aquí solo se guarda el correo
 * escrito en el formulario, SIN validar. Cuando exista el login real, `iniciar` debe recibir lo
 * que devuelva el backend (token + datos del usuario) y `cerrar` borrarlo.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly _correo = signal<string | null>(sessionStorage.getItem(SESSION_KEY));

  /** Correo del usuario conectado; `null` si no hay sesión. */
  readonly correo = this._correo.asReadonly();

  iniciar(correo: string): void {
    sessionStorage.setItem(SESSION_KEY, correo);
    this._correo.set(correo);
  }

  cerrar(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this._correo.set(null);
  }
}
