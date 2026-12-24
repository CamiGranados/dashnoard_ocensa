/** Estado de una solicitud de actualización de datos (texto exacto del backend). */
export type DataChangeRequestStatus = 'Pendiente' | 'Aprobada' | 'Rechazada';

/**
 * "Actualización de datos" enviada por un Operador: no se aplica hasta que un Admin la aprueba
 * (`GET /LoadFile/solicitudes/{id}`). El Excel se baja aparte (`.../archivo`).
 */
export interface DataChangeRequest {
  id: number;
  fileName: string;
  /** "12 registro(s) a modificar y 0 a agregar" (calculado al enviarla). */
  summary: string;
  status: DataChangeRequestStatus;
  /** ISO en UTC. */
  requestedAt: string;
  requestedByName: string;
  requestedByEmail: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  /** Resultado al aprobar o motivo del rechazo. */
  reviewComment: string | null;
}

/**
 * "Antes → después" de una solicitud frente a los datos de hoy
 * (`GET /LoadFile/solicitudes/{id}/cambios`): solo las celdas que cambian.
 */
export interface DataChangeDiff {
  /** Cambios en total; `cambios` trae como máximo los primeros 5.000. */
  total: number;
  cambios: DataChange[];
}

export interface DataChange {
  origen: string;
  tanque: string;
  /** "dd/MM/yyyy" */
  fecha: string;
  /** Facilidad; vacío si el campo es del día (datos operativos). */
  punto: string;
  /** Columna del Excel, p. ej. "BSR (bact/ml)". */
  campo: string;
  /** Texto ya formateado (coma decimal); `null` = vacío. */
  antes: string | null;
  despues: string | null;
  /** Registro que no existía (punto de muestreo o fisicoquímico nuevo): no hay "antes". */
  agregado: boolean;
}

/** Respuesta 200 de `POST /LoadFile/solicitudes/{id}/rechazar`. */
export interface RejectResult {
  exito: true;
  mensaje: string;
}
