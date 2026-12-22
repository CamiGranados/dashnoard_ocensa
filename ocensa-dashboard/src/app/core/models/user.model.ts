// Espejo exacto de los DTO de usuarios del backend (DashboardApi/DTOs, UsersController).
// Ojo: un `DateTime` llega en el JSON como string ISO en UTC (con "Z"), no como `Date`.

/** `UserResponseDto`: listado y detalle. Nunca trae la contraseña. */
export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  companyId: number;
  companyName: string;
  roleId: number;
  roleName: string;
  /** `false` = bloqueado: no puede iniciar sesión. */
  isActive: boolean;
  /** `false` = todavía no definió su contraseña (invitación pendiente). */
  hasPassword: boolean;
  /** `null` = nunca ha iniciado sesión. */
  lastAccessAt: string | null;
  createdAt: string;
  /** `null` = nunca se ha editado. */
  updatedAt: string | null;
  createdBy: string | null;
}

/**
 * `CreateUserResponseDto`: respuesta de `POST /users`. El usuario queda creado aunque el correo
 * falle; `invitationSent = false` indica que hay que reenviar la invitación.
 */
export interface CreateUserResponse {
  user: User;
  invitationSent: boolean;
}

/** `UserRequestDto`: cuerpo de `POST /users` (alta) y `PUT /users/{id}` (edición). */
export interface UserRequest {
  firstName: string;
  lastName: string;
  email: string;
  companyId: number;
  roleId: number;
}

/**
 * `UpdateUserStatusRequestDto`: cuerpo de `PATCH /users/{id}/status`. `false` bloquea (no puede
 * iniciar sesión y sus sesiones abiertas dejan de servir); `true` desbloquea.
 */
export interface UpdateUserStatusRequest {
  isActive: boolean;
}

/** `UserAccessResponseDto`: un inicio de sesión de `GET /users/{id}/access-history`. */
export interface UserAccess {
  id: number;
  /** UTC (ISO con "Z"). */
  accessedAt: string;
  /** `null` si el servidor no la conoce. */
  ipAddress: string | null;
  /** Encabezado User-Agent tal cual (se resume con `resumirNavegador`). */
  userAgent: string | null;
}

/** `PageRequestDto`: query string de un listado paginado sin filtros. */
export interface PageRequest {
  /** 1-based. */
  page: number;
  /** 1–100. */
  pageSize: number;
}

/** `UserListRequestDto`: query string de `GET /users`. Los filtros ausentes no filtran. */
export interface UserListRequest {
  /** 1-based. */
  page: number;
  /** 1–100. */
  pageSize: number;
  companyId?: number;
  roleId?: number;
  isActive?: boolean;
  /** Busca en "nombres apellidos" y en el correo. */
  search?: string;
}
