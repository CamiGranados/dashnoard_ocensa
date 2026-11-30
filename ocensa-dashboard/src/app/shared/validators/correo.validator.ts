import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Formato `usuario@dominio.tld`, sin restringir el dominio (hay usuarios de varias empresas).
 * Es el mismo patrón que valida el backend (`UserRequestDto.EmailPattern`): si cambia uno,
 * cambiar el otro.
 */
export const CORREO_REGEX = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

/** Error `{ correo: true }`. Ignora espacios alrededor; el vacío se deja a `required`. */
export const correoValido: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = String(control.value ?? '').trim();
  return !valor || CORREO_REGEX.test(valor) ? null : { correo: true };
};
