/** "Fernando Duarte" → "FD"; "Sofía" → "S". */
export function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '';
  const primera = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primera + ultima).toUpperCase();
}

/**
 * Iniciales a partir del correo, para cuando no se conoce el nombre:
 * "ana.perez@x.com" → "AP"; "mgranados@x.com" → "MG" (inicial + apellido).
 */
export function inicialesDeCorreo(correo: string): string {
  const usuario = correo.split('@')[0];
  const partes = usuario.split(/[._-]+/).filter(Boolean);
  return partes.length > 1 ? inicialesDe(partes.join(' ')) : usuario.slice(0, 2).toUpperCase();
}
