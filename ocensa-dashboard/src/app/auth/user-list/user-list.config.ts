import { ROLE_NAMES } from '../../core/models/role.model';

/** Cómo se pinta la píldora de un rol (ver `user-list.css`). El texto es el nombre del backend. */
export interface RolEstilo {
  icon: string;
  cssClass: string;
}

/** Estilo por nombre de rol (`User.roleName`). Fuente única: el template sólo lee de aquí. */
const ROL_ESTILO: Record<string, RolEstilo> = {
  [ROLE_NAMES.Admin]: { icon: 'pi pi-shield', cssClass: 'user-list__rol--admin' },
  [ROLE_NAMES.Operador]: { icon: 'pi pi-sliders-h', cssClass: 'user-list__rol--operacion' },
  [ROLE_NAMES.SoloLectura]: { icon: 'pi pi-eye', cssClass: 'user-list__rol--lectura' },
};

/** Para un rol que se agregue en BD y aún no tenga estilo propio. */
const ROL_ESTILO_POR_DEFECTO: RolEstilo = { icon: 'pi pi-id-card', cssClass: 'user-list__rol--otro' };

export function estiloDeRol(nombre: string): RolEstilo {
  return ROL_ESTILO[nombre] ?? ROL_ESTILO_POR_DEFECTO;
}

export interface EstadoVista {
  label: string;
  cssClass: string;
}

const ESTADO_ACTIVO: EstadoVista = { label: 'Activo', cssClass: 'user-list__estado--activo' };
const ESTADO_BLOQUEADO: EstadoVista = {
  label: 'Bloqueado',
  cssClass: 'user-list__estado--bloqueado',
};

/** `User.isActive = false` es un usuario bloqueado: no puede iniciar sesión. */
export function estadoDe(isActive: boolean): EstadoVista {
  return isActive ? ESTADO_ACTIVO : ESTADO_BLOQUEADO;
}

export const FILAS_POR_PAGINA = [10, 25, 50] as const;

/** Espera tras la última tecla antes de buscar en el servidor. */
export const DEBOUNCE_BUSQUEDA_MS = 300;
