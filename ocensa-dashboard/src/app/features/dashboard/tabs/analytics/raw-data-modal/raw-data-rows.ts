import { MicroRecordDto } from '../../../../../core/models/microbiology.model';
import { formatFullDate } from '../../../../../shared/charts/chart-dates';
import { COMPLIANCE_THRESHOLD } from '../../microbiology/microbiology-compliance.transform';

/** Fila de la tabla de datos crudos (conteos en bact/ml, sin transformar). */
export interface RawDataRow {
  fecha: string;
  tipo: string;
  punto: string; // 'DO' | 'DC' | '' (sin registrar)
  bsr: number | null;
  bpa: number | null;
  bht: number | null;
  bant: number | null;
  thps: number | null; // residual en %, tal cual lo reporta el laboratorio
  controlado: boolean;
}

/** Mismos tipos de muestreo que usa el backend para calcular la eficacia. */
const TIPOS_VALIDOS: ReadonlySet<string> = new Set(['Prebache', 'Postbache', 'Seguimiento']);

/** Misma regla que el backend: ningún grupo con dato supera el umbral (sin dato no cuenta en contra). */
function estaControlada(r: MicroRecordDto): boolean {
  return [r.bsrPlanct, r.bpaPlanct, r.bhtPlanct, r.bAntPlanct].every(
    (valor) => valor == null || valor <= COMPLIANCE_THRESHOLD,
  );
}

/**
 * Registros de `/Tanks/mic` → filas de la más antigua a la más reciente (el backend las entrega
 * al revés). Se omiten otros tipos de muestreo y las muestras sin ningún conteo planctónico.
 */
export function buildRawDataRows(records: readonly MicroRecordDto[]): RawDataRow[] {
  return records
    .map((r) => ({
      fecha: formatFullDate(r.date),
      tipo: (r.standardSamplingType ?? '').trim(),
      punto: (r.samplingPoint ?? '').trim(),
      bsr: r.bsrPlanct,
      bpa: r.bpaPlanct,
      bht: r.bhtPlanct,
      bant: r.bAntPlanct,
      thps: r.thpsPercent,
      controlado: estaControlada(r),
    }))
    .filter(
      (f) =>
        TIPOS_VALIDOS.has(f.tipo) && [f.bsr, f.bpa, f.bht, f.bant].some((valor) => valor != null),
    )
    .reverse();
}
