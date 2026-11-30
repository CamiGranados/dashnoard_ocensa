// Espejo de los DTO de AuthController (flujo de invitación, endpoints públicos).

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
