import { FormControl } from '@angular/forms';

import { correoValido } from './correo.validator';

describe('correoValido', () => {
  const errores = (valor: string) => new FormControl(valor, correoValido).errors;

  it('acepta cualquier dominio con formato usuario@dominio.tld', () => {
    expect(errores('ana@ocensa.com.co')).toBeNull();
    expect(errores('ana.perez@otra-empresa.com')).toBeNull();
    expect(errores('  Ana@Empresa.CO  ')).toBeNull();
  });

  it('rechaza formatos inválidos', () => {
    expect(errores('ana@ocensa')).toEqual({ correo: true });
    expect(errores('ana')).toEqual({ correo: true });
    expect(errores('ana @empresa.com')).toEqual({ correo: true });
  });

  it('deja el vacío a required', () => {
    expect(errores('')).toBeNull();
  });
});
