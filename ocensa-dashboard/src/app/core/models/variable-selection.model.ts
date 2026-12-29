// variable-selection.model.ts
// Coincide con VariableSelectionResponseDto (backend). Endpoint: /Analysis/variable-selection.

/** Comparación de una variable del boxplot entre ventanas controladas y no controladas. */
export interface VariableSignificance {
  /** Misma clave y etiqueta que BiocideControlVariable. */
  variable: string;
  label: string;
  controlledCount: number;
  notControlledCount: number;
  controlledMean: number | null;
  notControlledMean: number | null;
  /** controlledMean - notControlledMean. */
  difference: number | null;
  /** U de Mann-Whitney del grupo controlado y su p bilateral; null si faltan datos para la prueba. */
  uStatistic: number | null;
  pValue: number | null;
  significant: boolean | null;
}

export interface VariableSelectionResponse {
  controlledWindows: number;
  notControlledWindows: number;
  /** Significativa = pValue menor que este valor. */
  significanceLevel: number;
  /** Mínimo de datos por grupo para calcular el pValue. */
  minGroupSize: number;
  /** De mayor a menor evidencia (pValue ascendente); las no evaluables, al final. */
  variables: VariableSignificance[];
}
