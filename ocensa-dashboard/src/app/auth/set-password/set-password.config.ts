import { HttpErrorResponse } from '@angular/common/http';
import { ValidationErrors, ValidatorFn } from '@angular/forms';

/** Estados de la vista de contraseña. `error` = el backend no respondió (no es el enlace). */
export type EstadoVista = 'loading' | 'form' | 'expired' | 'success' | 'error';

/**
 * De qué correo viene el enlace: invitación (`/crear-contrasena`, el usuario aún no tiene
 * contraseña) o "¿Olvidó su contraseña?" (`/restablecer-contrasena`). Va en `data.modo` de la ruta;
 * cambia los textos y los endpoints, no el formulario.
 */
export type ModoContrasena = 'invitacion' | 'recuperacion';

export interface TextosVista {
  verificando: string;
  titulo: string;
  /** Va después de "Hola, {nombre}." */
  intro: string;
  etiquetaContrasena: string;
  botonGuardar: string;
  vencidoTexto: string;
  vencidoBoton: { texto: string; ruta: string };
  exitoTitulo: string;
  exitoTexto: string;
}

export const TEXTOS: Record<ModoContrasena, TextosVista> = {
  invitacion: {
    verificando: 'Verificando tu invitación…',
    titulo: 'Crea tu contraseña',
    intro: 'Define la contraseña con la que vas a ingresar a CIC Analytics.',
    etiquetaContrasena: 'Contraseña',
    botonGuardar: 'Guardar contraseña',
    vencidoTexto:
      'Puede que haya vencido, que ya se haya usado o que te hayan enviado uno más reciente. ' +
      'Pide al administrador que te envíe una nueva invitación.',
    vencidoBoton: { texto: 'Volver al inicio', ruta: '/login' },
    exitoTitulo: '¡Contraseña creada!',
    exitoTexto: 'Ya puedes iniciar sesión con tu correo y la contraseña que acabas de crear.',
  },
  recuperacion: {
    verificando: 'Verificando tu enlace…',
    titulo: 'Restablece tu contraseña',
    intro: 'Escribe la nueva contraseña con la que vas a ingresar a CIC Analytics.',
    etiquetaContrasena: 'Nueva contraseña',
    botonGuardar: 'Actualizar contraseña',
    vencidoTexto:
      'Puede que haya vencido, que ya se haya usado o que hayas pedido uno más reciente. ' +
      'Solicita un enlace nuevo para restablecer tu contraseña.',
    vencidoBoton: { texto: 'Solicitar un enlace nuevo', ruta: '/recuperar-contrasena' },
    exitoTitulo: '¡Contraseña actualizada!',
    exitoTexto: 'Ya puedes iniciar sesión con tu correo y tu nueva contraseña.',
  },
};

export const PASSWORD_MAX = 128;

export type ClaveRequisito = 'longitud' | 'mayuscula' | 'minuscula' | 'numero' | 'especial';

export interface Requisito {
  clave: ClaveRequisito;
  texto: string;
  cumple: (valor: string) => boolean;
}

/**
 * Las mismas reglas que valida el backend (`SetPasswordRequestDto` / `PasswordPolicyAttribute`):
 * mínimo 8, mayúscula, minúscula, número (0-9) y carácter especial (ni letra, ni número, ni espacio).
 */
export const REQUISITOS: readonly Requisito[] = [
  { clave: 'longitud', texto: 'Al menos 8 caracteres', cumple: (v) => v.length >= 8 },
  { clave: 'mayuscula', texto: 'Una letra mayúscula', cumple: (v) => /\p{Lu}/u.test(v) },
  { clave: 'minuscula', texto: 'Una letra minúscula', cumple: (v) => /\p{Ll}/u.test(v) },
  { clave: 'numero', texto: 'Un número', cumple: (v) => /[0-9]/.test(v) },
  {
    clave: 'especial',
    texto: 'Un carácter especial (!@#$%…)',
    cumple: (v) => /[^\p{L}\p{Nd}\s]/u.test(v),
  },
];

/** Error `{ requisitos: [claves que faltan] }`. El vacío se deja a `Validators.required`. */
export const requisitosContrasena: ValidatorFn = (control): ValidationErrors | null => {
  const valor = String(control.value ?? '');
  if (!valor) return null;
  const faltan = REQUISITOS.filter((r) => !r.cumple(valor)).map((r) => r.clave);
  return faltan.length ? { requisitos: faltan } : null;
};

/** Validador de grupo: `{ noCoinciden: true }` si ya se escribió la confirmación y no coincide. */
export const contrasenasCoinciden: ValidatorFn = (grupo): ValidationErrors | null => {
  const password = grupo.get('password')?.value ?? '';
  const confirmacion = grupo.get('confirmPassword')?.value ?? '';
  return confirmacion && password !== confirmacion ? { noCoinciden: true } : null;
};

export interface Fortaleza {
  /** Segmentos encendidos de la barra (0–4). */
  nivel: 0 | 1 | 2 | 3 | 4;
  etiqueta: '' | 'Débil' | 'Regular' | 'Buena' | 'Fuerte';
  /** Modificador CSS de color (ver `set-password.css`). */
  clase: 'vacia' | 'debil' | 'regular' | 'buena' | 'fuerte';
}

/**
 * Débil: ≤ 2 requisitos · Regular: 3–4 · Buena: los 5 · Fuerte: los 5 y 12+ caracteres.
 * Toda contraseña que acepta el backend queda en Buena o Fuerte.
 */
export function fortalezaDe(valor: string): Fortaleza {
  if (!valor) return { nivel: 0, etiqueta: '', clase: 'vacia' };
  const cumplidos = REQUISITOS.filter((r) => r.cumple(valor)).length;
  if (cumplidos <= 2) return { nivel: 1, etiqueta: 'Débil', clase: 'debil' };
  if (cumplidos < REQUISITOS.length) return { nivel: 2, etiqueta: 'Regular', clase: 'regular' };
  if (valor.length < 12) return { nivel: 3, etiqueta: 'Buena', clase: 'buena' };
  return { nivel: 4, etiqueta: 'Fuerte', clase: 'fuerte' };
}

const ERROR_GENERICO = 'No se pudo guardar la contraseña. Inténtalo de nuevo en unos minutos.';

/** Mensaje para un error del POST que no es "enlace inválido" (ese pasa al estado `expired`). */
export function mensajeErrorGuardado(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return ERROR_GENERICO;
  if (error.status === 429) return 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';

  // 400 del backend: ValidationProblemDetails con los mensajes en español por campo.
  const errores: unknown = error.error?.errors;
  if (error.status === 400 && errores && typeof errores === 'object') {
    const mensajes = Object.values(errores)
      .flatMap((m) => (Array.isArray(m) ? m : []))
      .filter((m): m is string => typeof m === 'string');
    if (mensajes.length) return mensajes.join(' ');
  }
  return ERROR_GENERICO;
}
