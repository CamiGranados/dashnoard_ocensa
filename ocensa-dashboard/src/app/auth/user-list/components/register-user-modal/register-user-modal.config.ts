import { HttpErrorResponse } from '@angular/common/http';
import { ValidationErrors, ValidatorFn } from '@angular/forms';
import { UserRequest } from '../../../../core/models/user.model';

/** Controles del formulario (UI en español); al enviar se traducen a `UserRequest`. */
export type CampoRegistro = 'nombres' | 'apellidos' | 'correo' | 'empresa' | 'rol';

/** Opción de un `<select>` del modal: `value` es el Id que espera el backend. */
export interface OpcionSelect {
  value: number;
  label: string;
}

/** Campos de texto libre que se pintan con el mismo bloque del template (`@for`). */
export interface CampoTexto {
  key: Extract<CampoRegistro, 'nombres' | 'apellidos' | 'correo'>;
  label: string;
  type: 'text' | 'email';
  icon: string;
  placeholder: string;
  autocomplete: string;
}

export const CAMPOS_TEXTO: readonly CampoTexto[] = [
  {
    key: 'nombres',
    label: 'Nombres',
    type: 'text',
    icon: 'pi pi-user',
    placeholder: 'Ej. Fernando',
    autocomplete: 'given-name',
  },
  {
    key: 'apellidos',
    label: 'Apellidos',
    type: 'text',
    icon: 'pi pi-user',
    placeholder: 'Ej. Duarte Gómez',
    autocomplete: 'family-name',
  },
  {
    key: 'correo',
    label: 'Correo',
    type: 'email',
    icon: 'fa-solid fa-at',
    placeholder: 'usuario@empresa.com',
    autocomplete: 'email',
  },
];

/** Orden visual de los campos: el envío inválido enfoca el primero con error. */
export const ORDEN_CAMPOS: readonly CampoRegistro[] = [
  'nombres',
  'apellidos',
  'correo',
  'empresa',
  'rol',
];

// --- Validadores: las mismas reglas de `UserRequestDto` en el backend ---

/** Longitudes máximas de `Users.FirstName` / `LastName` / `Email`. */
export const MAX_LONGITUD = { nombres: 100, apellidos: 100, correo: 150 } as const;

/** Como `Validators.required`, pero un valor de sólo espacios también cuenta como vacío. */
export const textoRequerido: ValidatorFn = (control): ValidationErrors | null =>
  String(control.value ?? '').trim() ? null : { required: true };

/** Texto del error que se muestra debajo de un campo. */
export function mensajeDeError(campo: CampoRegistro, errores: ValidationErrors): string {
  // Mensaje que devolvió el backend (400/409), p.ej. "Ya existe un usuario con este correo."
  if (typeof errores['servidor'] === 'string') return errores['servidor'];
  if (errores['required']) {
    if (campo === 'empresa') return 'Seleccione una empresa.';
    if (campo === 'rol') return 'Seleccione un rol.';
    return 'Este campo es obligatorio.';
  }
  if (errores['maxlength']) return `Máximo ${errores['maxlength'].requiredLength} caracteres.`;
  if (errores['correo']) return 'Ingrese un correo válido (usuario@empresa.com).';
  return 'Valor no válido.';
}

// --- Normalización ---

/** Recorta y colapsa espacios repetidos ("  Ana   María " → "Ana María"). */
function limpiar(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

export interface ValoresRegistro {
  nombres: string;
  apellidos: string;
  correo: string;
  empresa: number;
  rol: number;
}

/** Valores ya validados del formulario → cuerpo de `POST /users` (trim, correo en minúsculas). */
export function aUserRequest(valores: ValoresRegistro): UserRequest {
  return {
    firstName: limpiar(valores.nombres),
    lastName: limpiar(valores.apellidos),
    email: valores.correo.trim().toLowerCase(),
    companyId: valores.empresa,
    roleId: valores.rol,
  };
}

// --- Errores del backend ---

/** Propiedad del DTO C# (clave de `errors` en ValidationProblemDetails) → control del formulario. */
const CAMPO_POR_PROPIEDAD: Record<string, CampoRegistro> = {
  firstname: 'nombres',
  lastname: 'apellidos',
  email: 'correo',
  companyid: 'empresa',
  roleid: 'rol',
};

/**
 * Errores por campo de una respuesta 400/409 del backend (ValidationProblemDetails). P.ej. el
 * 409 de correo duplicado → `{ correo: 'Ya existe un usuario con este correo.' }`.
 * Objeto vacío si el error no trae errores de campo reconocibles.
 */
export function erroresDelServidor(error: unknown): Partial<Record<CampoRegistro, string>> {
  if (!(error instanceof HttpErrorResponse) || (error.status !== 400 && error.status !== 409)) {
    return {};
  }
  const errores: unknown = error.error?.errors;
  if (!errores || typeof errores !== 'object') return {};

  const resultado: Partial<Record<CampoRegistro, string>> = {};
  for (const [propiedad, mensajes] of Object.entries(errores)) {
    // Los errores de deserialización del JSON llegan como "$.companyId".
    const campo = CAMPO_POR_PROPIEDAD[propiedad.replace(/^\$\./, '').toLowerCase()];
    const mensaje: unknown = Array.isArray(mensajes) ? mensajes[0] : undefined;
    if (campo && typeof mensaje === 'string') resultado[campo] = mensaje;
  }
  return resultado;
}
