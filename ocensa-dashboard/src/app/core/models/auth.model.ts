// Espejo de los DTO de AuthController (login, invitación y recuperación de contraseña; endpoints
// públicos).

import { User } from './user.model';

/** `LoginRequestDto`: cuerpo de `POST /auth/login`. */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * `LoginResponseDto`: respuesta 200 de `POST /auth/login`. Un 401 (mismo mensaje siempre) es
 * correo o contraseña incorrectos o sin contraseña definida; un 403 con `code` =
 * `USER_BLOCKED_CODE`, cuenta bloqueada (solo si la contraseña era correcta).
 */
export interface LoginResponse {
  /** Va en cada petición: `Authorization: Bearer {token}` (lo pone `auth.interceptor`). */
  token: string;
  /** UTC. Después de esta hora el backend responde 401 y hay que volver a iniciar sesión. */
  expiresAt: string;
  user: User;
}

/** `RoleNames` del backend: el texto exacto de `User.roleName`. */
export const ROLES = {
  admin: 'Admin',
  operador: 'Operador',
  soloLectura: 'Solo lectura',
} as const;

/** `InvitationResponseDto`: respuesta de `GET /auth/invitation` cuando el token es válido. */
export interface Invitation {
  firstName: string;
  email: string;
}

/** `SetPasswordRequestDto`: cuerpo de `POST /auth/set-password`. */
export interface SetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

/**
 * `AuthController.InvitationInvalidCode`: el backend responde 410 con `code` = este valor cuando
 * el token no sirve (no existe, ya se usó, venció o el usuario está inactivo), sin decir el motivo.
 */
export const INVITATION_INVALID_CODE = 'INVITATION_INVALID';

/** `ForgotPasswordRequestDto`: cuerpo de `POST /auth/forgot-password`. */
export interface ForgotPasswordRequest {
  email: string;
}

/** `PasswordResetResponseDto`: respuesta de `GET /auth/reset-password` cuando el token es válido. */
export interface PasswordReset {
  firstName: string;
  email: string;
}

/** `ResetPasswordRequestDto`: cuerpo de `PUT /auth/reset-password`. */
export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

/**
 * `AuthController.PasswordResetInvalidCode`: 410 con `code` = este valor cuando el enlace de
 * recuperación no sirve (no existe, ya se usó, venció o el usuario está inactivo).
 */
export const PASSWORD_RESET_INVALID_CODE = 'PASSWORD_RESET_INVALID';

/**
 * `AuthController.PasswordNotSetCode`: 409 de `POST /auth/forgot-password` cuando el usuario aún
 * no creó su contraseña (no terminó el registro de la invitación). Una cuenta bloqueada responde
 * 403 con `USER_BLOCKED_CODE`, como el login.
 */
export const PASSWORD_NOT_SET_CODE = 'PASSWORD_NOT_SET';

/**
 * `AuthController.UserBlockedCode`: 403 de `POST /auth/login` cuando la contraseña es correcta
 * pero un administrador bloqueó la cuenta. El texto para el usuario viene en `title`.
 */
export const USER_BLOCKED_CODE = 'USER_BLOCKED';
