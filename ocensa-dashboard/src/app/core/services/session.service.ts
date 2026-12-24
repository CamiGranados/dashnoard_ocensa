import { Injectable, computed, signal } from '@angular/core';
import { LoginResponse, ROLES } from '../models/auth.model';

/** Clave en sessionStorage: la sesión dura lo que dure la pestaña. */
const SESSION_KEY = 'cic.session';

/**
 * Sesión iniciada con `POST /auth/login`: token + usuario. Fuente única para el header
 * (`layout/topbar`), los guards (`core/guards/auth.guard.ts`), `auth.interceptor` y lo que se
 * muestra u oculta según el rol. El backend vuelve a comprobar el rol en cada endpoint.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly _sesion = signal<LoginResponse | null>(leerGuardada());

  /** Usuario conectado; `null` si no hay sesión. */
  readonly usuario = computed(() => this._sesion()?.user ?? null);
  readonly correo = computed(() => this.usuario()?.email ?? null);
  readonly rol = computed(() => this.usuario()?.roleName ?? null);
  readonly token = computed(() => this._sesion()?.token ?? null);

  /** Ve y gestiona usuarios y configura los límites operacionales. */
  readonly esAdmin = computed(() => this.rol() === ROLES.admin);
  /** Carga y actualiza datos (Admin u Operador; no Solo lectura). */
  readonly puedeEditarDatos = computed(
    () => this.rol() === ROLES.admin || this.rol() === ROLES.operador,
  );

  iniciar(sesion: LoginResponse): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
    this._sesion.set(sesion);
  }

  cerrar(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this._sesion.set(null);
  }

  /** ¿Hay sesión y el token aún no venció? Si venció, la cierra. */
  vigente(): boolean {
    const sesion = this._sesion();
    if (sesion && !vencida(sesion)) return true;
    if (sesion) this.cerrar();
    return false;
  }
}

function vencida(sesion: LoginResponse): boolean {
  return Date.parse(sesion.expiresAt) <= Date.now();
}

/** Sesión de la pestaña (sobrevive a un F5); se descarta si está dañada o ya venció. */
function leerGuardada(): LoginResponse | null {
  try {
    const guardada = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as LoginResponse | null;
    return guardada?.token && guardada.user && !vencida(guardada) ? guardada : null;
  } catch {
    return null;
  }
}
