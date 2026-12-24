/**
 * Tipo de carga elegido en "Importar Datos" (`import-type-dialog`): `nuevos` va a
 * `POST /LoadFile/procesar` y `actualizacion` a `POST /LoadFile/actualizar`.
 */
export type ImportType = 'nuevos' | 'actualizacion';

/**
 * Respuesta de `POST /LoadFile/actualizar` (y de aprobar una solicitud). Un día del archivo que no
 * exista en la BD da 422 (`FileProcessingError`, un error por día) y no se guarda nada.
 * Si la envía un Operador no se aplica: 202 con `pendienteAprobacion` y los conteos de lo que
 * cambiaría, hasta que un Admin apruebe la solicitud.
 */
export interface UpdateResult {
  exito: true;
  mensaje: string;
  pendienteAprobacion?: true;
  solicitudId?: number;
  totalFilas: number;
  diasRevisados: number;
  registrosModificados: number;
  registrosAgregados: number;
  filasDuplicadas: number;
}

export interface FileSummary {
  nombreArchivo: string;
  filas: number;
  filasOmitidas: number;
}

export interface FileError {
  archivo: string;
  fila: number | null;
  columna: string | null;
  motivo: string;
  valorEncontrado: string | null;
}

export interface FileProcessingResult {
  exito: true;
  mensaje?: string;
  totalFilas: number;
  columnas: string[];
  datos: Record<string, string>[];
  archivos: FileSummary[];
  errores: FileError[];
}

export interface FileProcessingError {
  exito: false;
  mensaje?: string;
  errores: FileError[];
}

export interface FileTable {
  [columna: string]: any; // dynamic rows
}

export interface FinalTable {
  columnas: string[];
  filas: FileTable[];
}
