import { inicialesDe, inicialesDeCorreo } from './iniciales';

describe('inicialesDe', () => {
  it('toma la primera letra del nombre y del último apellido, en mayúscula', () => {
    expect(inicialesDe('Fernando Duarte')).toBe('FD');
    expect(inicialesDe('Sofía Alarcón')).toBe('SA');
    expect(inicialesDe('  Óscar  ')).toBe('Ó');
    expect(inicialesDe('')).toBe('');
  });
});

describe('inicialesDeCorreo', () => {
  it('usa las partes separadas del correo o, si no hay, sus dos primeras letras', () => {
    expect(inicialesDeCorreo('ana.perez@empresa.com')).toBe('AP');
    expect(inicialesDeCorreo('mgranados@empresa.com')).toBe('MG');
    expect(inicialesDeCorreo('a@empresa.com')).toBe('A');
  });
});
