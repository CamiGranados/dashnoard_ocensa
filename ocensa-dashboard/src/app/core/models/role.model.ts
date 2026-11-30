/** `RoleResponseDto`: opción del select "Rol" (`GET /roles`, solo roles activos). */
export interface Role {
  id: number;
  name: string;
}

/** Espejo de `RoleNames.cs`: nombres de los roles sembrados en el backend. */
export const ROLE_NAMES = {
  Admin: 'Admin',
  Operador: 'Operador',
  SoloLectura: 'Solo lectura',
} as const;
