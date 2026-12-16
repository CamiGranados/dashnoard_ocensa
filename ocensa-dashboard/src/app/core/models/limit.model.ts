// Espejo exacto de los DTO de límites operacionales del backend (DashboardApi/DTOs, LimitsController).

/** `LimitResponseDto`: límite operacional de una variable. */
export interface Limit {
  id: number;
  /**
   * Campo de `PhysicalChemistryRecord` al que aplica ("temperatureC", "h2S"…): así cada gráfica
   * encuentra su límite aunque se renombre la variable. `null` = agregada a mano, sin gráfica.
   */
  variableKey: string | null;
  variableName: string;
  minValue: number | null;
  maxValue: number | null;
  /** ISO en UTC: cuándo se registraron los valores vigentes (cambia al editar). */
  dateRegistered: string;
}

/** `LimitRequestDto`: cuerpo de `POST /limits` (alta) y `PUT /limits/{id}` (edición). */
export interface LimitRequest {
  variableName: string;
  minValue: number;
  maxValue: number;
}
