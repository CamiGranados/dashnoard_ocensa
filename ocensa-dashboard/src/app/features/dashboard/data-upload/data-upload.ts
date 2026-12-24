import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Message } from 'primeng/message';
import { firstValueFrom, map } from 'rxjs';
import * as XLSX from 'xlsx';
import { FilesStore } from '../../../core/services/file-store.service';
import { ProcessedDataStore } from '../../../core/services/processed-data-store.service';
import { FileProcessingError, UpdateResult } from '../../../core/models/file-processing.model';
import { DataChangeDiff, DataChangeRequest } from '../../../core/models/data-change-request.model';
import { BiocideControlService } from '../../../core/services/biocide-control.service';
import { BiocideEfficacyService } from '../../../core/services/biocide-efficacy.service';
import { DataChangeRequestsService } from '../../../core/services/data-change-requests.service';
import { MicrobiologyService } from '../../../core/services/microbiology.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { OverviewService } from '../../../core/services/overview.service';
import { PhysicochemistryService } from '../../../core/services/physicochemistry.service';
import { SessionService } from '../../../core/services/session.service';
import { ThpsReviewService } from '../../../core/services/thps-review.service';
import { FechaRelativaPipe } from '../../../shared/pipes/fecha-relativa.pipe';
import { Spinner } from '../../../shared/components/spinner/spinner';
import {
  PreviewColumn,
  categoryFromColumns,
  formatPreviewCell,
  keyColumns,
} from './preview-format';

type FileStatus = 'ok' | 'empty' | 'error';

interface FileDataset {
  id: string;
  fileName: string;
  category: string;
  sizeKb: number;
  status: FileStatus;
  errorMessage?: string;
  sheetName: string;
  columns: PreviewColumn[];
  rows: Record<string, string>[];
  totalRows: number;
}

interface RowsOption {
  label: string;
  value: number;
}

/** Diálogo de cierre: actualización aplicada, solicitud enviada, aprobada o rechazada. */
interface ResultadoFinal {
  titulo: string;
  mensaje: string;
  severidad: 'success' | 'info';
}

const CATEGORY_RULES: { pattern: RegExp; label: string }[] = [
  { pattern: /microbiolog/i, label: 'Microbiología' },
  { pattern: /fisicoqu[ií]m/i, label: 'Fisicoquímica' },
  { pattern: /corros/i, label: 'Corrosión' },
  { pattern: /agua.?libre/i, label: 'Agua libre' },
];

const DATA_SHEET_RE = /^datos$/i;

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function categoryFromFileName(fileName: string): string {
  return CATEGORY_RULES.find((rule) => rule.pattern.test(fileName))?.label ?? 'Archivo';
}

function datasetId(file: File): string {
  return `${file.name}__${file.size}__${file.lastModified}`;
}

/**
 * Vista previa de la carga (un solo archivo) y envío al backend. Dos modos:
 * - Normal: el archivo elegido en "Importar Datos" (`FilesStore`). La "Actualización de datos" de
 *   un Operador no se aplica: se envía para que un Admin la apruebe.
 * - Revisión (`?solicitud=ID`, desde la campana del Admin): el archivo de esa solicitud, con
 *   "Aprobar y aplicar cambios" y "Rechazar".
 */
@Component({
  selector: 'app-data-upload',
  imports: [FormsModule, Button, Select, TableModule, Message, Spinner, DialogModule, FechaRelativaPipe],
  templateUrl: './data-upload.html',
  styleUrl: './data-upload.css',
})
export class DataUpload {
  private readonly filesStore = inject(FilesStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly processedDataStore = inject(ProcessedDataStore);
  private readonly solicitudes = inject(DataChangeRequestsService);
  private readonly notificaciones = inject(NotificationsService);
  private readonly session = inject(SessionService);
  // Servicios con httpResource en root: conservan la última respuesta, hay que recargarlos.
  private readonly resources = [
    inject(OverviewService).summary,
    inject(MicrobiologyService).review,
    inject(PhysicochemistryService).review,
    inject(ThpsReviewService).review,
    inject(BiocideControlService).review,
    inject(BiocideEfficacyService).review,
  ];

  readonly files = this.filesStore.validFiles;
  /** "Datos nuevos" → procesar; "Actualización de datos" → actualizar (lo elige import-type-dialog). */
  readonly esActualizacion = computed(() => this.filesStore.importType() === 'actualizacion');
  /** La actualización de un Operador no se aplica: queda pendiente de que un Admin la apruebe. */
  readonly requiereAprobacion = computed(() => this.esActualizacion() && !this.session.esAdmin());
  /** Mensaje final (antes de volver a la Vista Ejecutiva). */
  readonly resultado = signal<ResultadoFinal | null>(null);
  readonly datasets = signal<FileDataset[]>([]);
  readonly parsing = signal(false);
  readonly processing = signal(false);
  readonly processErrorModalVisible = signal(false);
  readonly processError = signal<FileProcessingError | null>(null);

  // --- Revisión de una solicitud (Admin) ---

  readonly solicitudId = toSignal(
    this.route.queryParamMap.pipe(map((params) => Number(params.get('solicitud')) || null)),
    { initialValue: null },
  );
  readonly enRevision = computed(() => this.solicitudId() !== null);
  readonly solicitud = signal<DataChangeRequest | null>(null);
  readonly errorSolicitud = signal(false);
  readonly pendiente = computed(() => this.solicitud()?.status === 'Pendiente');
  /** "Antes → después" frente a los datos de hoy (solo mientras esté pendiente). */
  readonly cambios = signal<DataChangeDiff | null>(null);
  readonly cargandoCambios = signal(false);
  /** Motivo por el que no se pudieron calcular (p. ej. 422: el archivo ya no se puede aplicar). */
  readonly errorCambios = signal<string | null>(null);
  readonly rechazoVisible = signal(false);
  motivoRechazo = '';

  readonly rowsOptions: RowsOption[] = [
    { label: '10', value: 10 },
    { label: '20', value: 20 },
    { label: '50', value: 50 },
  ];
  rowsToShow = 10;

  readonly detailDataset = signal<FileDataset | null>(null);

  readonly cards = computed(() =>
    this.datasets().map((dataset) => ({ dataset, columns: keyColumns(dataset.columns) })),
  );

  readonly okCount = computed(() => this.datasets().filter((d) => d.status === 'ok').length);
  readonly errorCount = computed(() => this.datasets().filter((d) => d.status === 'error').length);

  constructor() {
    effect(() => {
      const id = this.solicitudId();
      if (id !== null) {
        untracked(() => this.cargarSolicitud(id));
        return;
      }
      const files = this.files();
      untracked(() => this.parseFiles(files));
    });
  }

  private async parseFiles(files: File[]): Promise<void> {
    if (!files.length) {
      this.datasets.set([]);
      return;
    }

    this.parsing.set(true);
    try {
      const parsed = await Promise.all(files.map((file) => this.parseFile(file)));
      this.datasets.set(parsed);
    } finally {
      this.parsing.set(false);
    }
  }

  /** Datos de la solicitud y su Excel; el Excel pasa por la misma vista previa que una carga. */
  private async cargarSolicitud(id: number): Promise<void> {
    this.solicitud.set(null);
    this.errorSolicitud.set(false);
    this.cambios.set(null);
    this.errorCambios.set(null);
    this.datasets.set([]);
    this.parsing.set(true);
    try {
      const [solicitud, contenido] = await Promise.all([
        firstValueFrom(this.solicitudes.get(id)),
        firstValueFrom(this.solicitudes.archivo(id)),
      ]);
      this.solicitud.set(solicitud);
      if (solicitud.status === 'Pendiente') this.cargarCambios(id);
      const archivo = new File([contenido], solicitud.fileName, { type: XLSX_MIME });
      this.datasets.set([await this.parseFile(archivo)]);
    } catch {
      this.errorSolicitud.set(true);
    } finally {
      this.parsing.set(false);
    }
  }

  private cargarCambios(id: number): void {
    this.cargandoCambios.set(true);
    this.solicitudes.cambios(id).subscribe({
      next: (cambios) => {
        this.cambios.set(cambios);
        this.cargandoCambios.set(false);
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as Partial<FileProcessingError> | null | undefined;
        this.errorCambios.set(body?.mensaje ?? 'No se pudieron calcular los cambios de la solicitud.');
        this.cargandoCambios.set(false);
      },
    });
  }

  private async parseFile(file: File): Promise<FileDataset> {
    const base = {
      id: datasetId(file),
      fileName: file.name,
      category: categoryFromFileName(file.name),
      sizeKb: Math.round(file.size / 1024),
    };

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName =
        workbook.SheetNames.find((name) => DATA_SHEET_RE.test(name.trim())) ??
        workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        raw: false,
      });
      // La plantilla trae un título en la fila 1: el encabezado es la primera fila con ≥3 celdas.
      const headerIndex = Math.max(
        0,
        matrix.findIndex((row) => row.filter((cell) => String(cell).trim() !== '').length >= 3),
      );
      const headerRow = matrix[headerIndex] ?? [];

      const columns: PreviewColumn[] = [];
      const columnIndexes: number[] = [];
      headerRow.forEach((cell, index) => {
        const header = String(cell ?? '').trim();
        if (!header) return;
        columns.push({ field: header, header });
        columnIndexes.push(index);
      });

      const dataRows = matrix
        .slice(headerIndex + 1)
        .map((row) =>
          Object.fromEntries(
            columns.map((col, i) => [col.field, String(row[columnIndexes[i]] ?? '')]),
          ),
        )
        .filter((row) => Object.values(row).some((value) => value.trim() !== ''));

      return {
        ...base,
        category: base.category === 'Archivo' ? (categoryFromColumns(columns) ?? 'Archivo') : base.category,
        status: dataRows.length ? 'ok' : 'empty',
        sheetName,
        columns,
        rows: dataRows,
        totalRows: dataRows.length,
      };
    } catch (err) {
      console.error('Error leyendo', file.name, err);
      return {
        ...base,
        status: 'error',
        errorMessage: 'No se pudo leer el archivo. Verifique que no esté dañado o protegido con contraseña.',
        sheetName: '',
        columns: [],
        rows: [],
        totalRows: 0,
      };
    }
  }

  visibleRows(dataset: FileDataset): Record<string, string>[] {
    return dataset.rows.slice(0, this.rowsToShow);
  }

  formatCell(field: string, value: unknown): string {
    return formatPreviewCell(field, value);
  }

  openDetail(dataset: FileDataset): void {
    this.detailDataset.set(dataset);
  }

  onDetailVisibleChange(visible: boolean): void {
    if (!visible) this.detailDataset.set(null);
  }

  clearFiles(): void {
    this.filesStore.clear();
  }

  chooseFile(input: HTMLInputElement): void {
    input.value = '';
    input.click();
  }

  /** Un solo archivo por carga: el elegido reemplaza al actual. */
  onFilePicked(event: Event): void {
    const archivo = (event.target as HTMLInputElement).files?.[0];
    if (archivo) this.filesStore.setFiles([archivo]);
  }

  cancel(): void {
    this.router.navigate(['/overview']);
  }

  async proceed(): Promise<void> {
    this.processing.set(true);
    try {
      this.processedDataStore.fileProcessor(this.files(), this.filesStore.importType()).subscribe({
        next: (data) => {
          if (this.esActualizacion()) {
            const actualizacion = data as UpdateResult;
            const pendiente = actualizacion.pendienteAprobacion === true;
            if (!pendiente) this.resources.forEach((resource) => resource.reload());
            const huboCambios =
              actualizacion.registrosModificados + actualizacion.registrosAgregados > 0;
            this.resultado.set({
              titulo: pendiente ? 'Solicitud enviada' : 'Actualización de datos',
              mensaje: actualizacion.mensaje,
              severidad: !pendiente && huboCambios ? 'success' : 'info',
            });
            return;
          }
          this.resources.forEach((resource) => resource.reload());
          this.router.navigate(['/overview']);
        },
        error: (err) => {
          this.processing.set(false);
          this.mostrarError(
            err,
            'Archivo no válido. Por favor, verifique el contenido de los datos y asegúrese de que cumpla con el formato esperado.',
          );
        },
        complete: () => {
          this.processing.set(false);
        },
      });
    } catch (err) {
      this.processing.set(false);
    }
  }

  /** Aplica la solicitud. Si falla (422, 409...) se muestra el motivo y sigue como estaba. */
  aprobar(): void {
    const id = this.solicitudId();
    if (id === null) return;

    this.processing.set(true);
    this.solicitudes.aprobar(id).subscribe({
      next: (resultado) => {
        this.processing.set(false);
        this.resources.forEach((resource) => resource.reload());
        this.notificaciones.bandeja.reload();
        this.resultado.set({ titulo: 'Solicitud aprobada', mensaje: resultado.mensaje, severidad: 'success' });
      },
      error: (err) => {
        this.processing.set(false);
        this.mostrarError(err, 'No se pudo aplicar la solicitud. Intente de nuevo en unos minutos.');
        this.recargarSiYaResuelta(err, id);
      },
    });
  }

  abrirRechazo(): void {
    this.motivoRechazo = '';
    this.rechazoVisible.set(true);
  }

  confirmarRechazo(): void {
    const id = this.solicitudId();
    if (id === null) return;

    this.processing.set(true);
    this.solicitudes.rechazar(id, this.motivoRechazo.trim() || null).subscribe({
      next: (respuesta) => {
        this.processing.set(false);
        this.rechazoVisible.set(false);
        this.notificaciones.bandeja.reload();
        this.resultado.set({ titulo: 'Solicitud rechazada', mensaje: respuesta.mensaje, severidad: 'info' });
      },
      error: (err) => {
        this.processing.set(false);
        this.rechazoVisible.set(false);
        this.mostrarError(err, 'No se pudo rechazar la solicitud. Intente de nuevo en unos minutos.');
        this.recargarSiYaResuelta(err, id);
      },
    });
  }

  /** 409: otro Admin la resolvió; se muestra su estado actual (y ya no hay cambios por revisar). */
  private recargarSiYaResuelta(err: unknown, id: number): void {
    if ((err as HttpErrorResponse).status !== 409) return;
    this.solicitudes.get(id).subscribe({
      next: (solicitud) => {
        this.solicitud.set(solicitud);
        this.cambios.set(null);
        this.errorCambios.set(null);
      },
    });
  }

  /** Errores de LoadFile traen `mensaje`/`errores`; los de solicitudes, ProblemDetails (`title`). */
  private mostrarError(err: unknown, porDefecto: string): void {
    const body = (err as HttpErrorResponse).error as
      | (Partial<FileProcessingError> & { title?: string })
      | null
      | undefined;
    this.processError.set({
      exito: false,
      mensaje: body?.mensaje ?? body?.title ?? porDefecto,
      errores: body?.errores ?? [],
    });
    this.processErrorModalVisible.set(true);
  }

  closeResultado(): void {
    this.resultado.set(null);
    this.router.navigate(['/overview']);
  }

  closeProcessErrorModal(): void {
    this.processErrorModalVisible.set(false);
  }
}
