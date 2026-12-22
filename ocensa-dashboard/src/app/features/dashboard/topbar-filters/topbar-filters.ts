import { Component, inject, signal, viewChild, OnInit, OnDestroy} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { FileRemoveEvent, FileSelectEvent, FileUpload, FileUploadModule } from 'primeng/fileupload';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Spinner } from '../../../shared/components/spinner/spinner';
import { FilesStore } from '../../../core/services/file-store.service';
import { Router } from '@angular/router';
import { FiltersService } from '../../../core/services/filters.service';
import { FiltersStateService } from '../../../core/services/filters-state.service';
import { ChangeDetectorRef } from '@angular/core';
import { forkJoin, Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { MultiSelect } from 'primeng/multiselect';
import { ALL_MONTHS, normalizeMonthSelection, toMonthsFilter } from './month-selection';
import { ImportTypeDialog } from './components/import-type-dialog/import-type-dialog';
import { ImportType } from '../../../core/models/file-processing.model';
import { SessionService } from '../../../core/services/session.service';

interface FilterOption {
  label: string;
  value: string | null;
}

export interface fileError {
  file: string;
  error: string;
}

export interface Tank {
  id: string;
  name: string;
}

@Component({
  selector: 'app-topbar-filters',
  imports: [CommonModule, FormsModule, Select, Button, FileUploadModule, DialogModule, ToastModule, Spinner, MultiSelect, ImportTypeDialog],
  templateUrl: './topbar-filters.html',
  styleUrl: './topbar-filters.css',
  providers: [MessageService],
})

export class TopbarFilters implements OnInit, OnDestroy {
  excelUpload = viewChild.required<FileUpload>('excelUpload');

  readonly max_files = 5; // Maximum number of files allowed
  /** Paso 1 de "Importar Datos": ¿datos nuevos o actualización? */
  readonly displayImportType = signal(false);
  /** "Importar Datos" solo para Admin y Operador (Solo lectura no carga ni actualiza). */
  readonly puedeImportar = inject(SessionService).puedeEditarDatos;
  displayModalFiles: boolean = false;
  selectedFiles: File[] = [];
  firstFilterErrors = signal<fileError[]>([]);
  validating = signal(false);

  tankOptions: { label: string; value: any }[] = [];
  tank: any;

  yearOptions: { label: string; value: number }[] = [];
  selectedYears: number[] = [];

  monthOptions = [
    { label: 'Todos', value: ALL_MONTHS },
    { label: 'Enero', value: 1 },
    { label: 'Febrero', value: 2 },
    { label: 'Marzo', value: 3 },
    { label: 'Abril', value: 4 },
    { label: 'Mayo', value: 5 },
    { label: 'Junio', value: 6 },
    { label: 'Julio', value: 7 },
    { label: 'Agosto', value: 8 },
    { label: 'Septiembre', value: 9 },
    { label: 'Octubre', value: 10 },
    { label: 'Noviembre', value: 11 },
    { label: 'Diciembre', value: 12 },
  ];

  selectedMonths: number[] = [ALL_MONTHS];
  private filtrosChanged$ = new Subject<void>();

  constructor(private messageService: MessageService, private filesStore: FilesStore, private router: Router, private FiltersService:FiltersService, private cdr: ChangeDetectorRef, private filtersState: FiltersStateService) {}


  // --------------------------------------------------- SELECTS --------------------------------------
  ngOnInit(): void {
      forkJoin({
      years: this.FiltersService.getYears(),
      tanks: this.FiltersService.getTanks(),
      companies: this.FiltersService.getCompanies(),
    }).subscribe({
      next: ({ years, tanks, companies }) => {
        // años
        this.yearOptions = years.map(y => ({ label: y.toString(), value: y }));
        if (this.yearOptions.length) {
          this.selectedYears = [this.yearOptions[this.yearOptions.length - 1].value];
        }

        // tanques
        this.tankOptions = tanks.map(t => ({ label: t.name, value: t.id }));
        if (this.tankOptions.length) {
          this.tank = this.tankOptions[this.tankOptions.length - 1].value;
        }

        // compañías (select "Origen") — "Todos" por defecto, igual que el filtro de mes
        this.escalaOptions = [
          { label: 'Todos', value: null },
          ...companies.map(c => ({ label: c.name, value: c.id })),
        ];
        this.escala = null;

        // publica los defaults YA con ambos listos
        this.publishTankName();
        this.filtersState.setFilters({
          tank: this.tank,
          years: this.selectedYears,
          months: toMonthsFilter(this.selectedMonths),
          company: this.escala,
        });

        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando filtros', err),
    });

     this.filtrosChanged$.pipe(debounceTime(400)).subscribe(() => {
      this.filtersState.setFilters({
        tank: this.tank,
        years: this.selectedYears,
        months: toMonthsFilter(this.selectedMonths),
        company: this.escala,
      });
    });
  }

  private publishTankName(): void {
    const opt = this.tankOptions.find(o => o.value === this.tank);
    this.filtersState.setTankName(opt?.label ?? null);
  }

  onFiltersChange(): void {
    this.publishTankName();
    this.filtrosChanged$.next();
  }

  // -------------------------------------------------------------- Sets the file limit
  onFilesSelected(event: FileSelectEvent): void {
    const upload = this.excelUpload();
    const files = upload.files;

    if(files.length > this.max_files){
      upload.files = files.slice(0, this.max_files)
      this.messageService.add({
        severity: 'warn',
        summary: 'Límite de archivos',
        detail: `Solo se permiten ${this.max_files} archivos. Los archivos adicionales fueron descartados.`
      });
    }
  }

  onMonthsChange(selection: number[]): void {
    this.selectedMonths = normalizeMonthSelection(this.selectedMonths, selection);
    this.onFiltersChange();
  }

  onYearsChange(): void {
    this.filtrosChanged$.next();
  }

  ngOnDestroy(): void {
    this.filtrosChanged$.complete();
  }

  // ----------------------------------------------------------- Review of the files selected  -------------------------------
  private async readFirstBytes(file: File, numBytes:8): Promise<Uint8Array> {
    const blob = file.slice(0, numBytes);
    const arrayBuffer = await blob.arrayBuffer();
    return new Uint8Array(arrayBuffer);
  }

  private IdentifySecurityFile(bytes: Uint8Array): 'xlsx' | 'ole' | 'unknown' {
    if (bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return 'xlsx';
    }else if (bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0) {
      return 'ole';
    }
    return 'unknown';
  }

  private async validateFile(file: File): Promise<string | null> {
    if (!file.name.toLocaleLowerCase().endsWith('.xlsx')) {
      return 'El archivo no tiene la extensión .xlsx';
    }
    if(file.size === 0){
      return 'El archivo está vacío';
    }
    if (file.size < 1024){
      return 'El archivo es demasiado pequeño para ser un archivo Excel válido';
    }
    const firstBytes = await this.readFirstBytes(file, 8);
    const fileType = this.IdentifySecurityFile(firstBytes);
    if (fileType === 'ole') {
      return 'El archivo está protegido con contraseña o no es compatible. Guárdalo como .xlsx sin contraseña';
    } else if (fileType === 'unknown') {
      return 'El archivo no es un archivo Excel válido';
    }
    return null;
  }

  private validateDuplicates(files: File[]): fileError[] {
    const errors: fileError[] = [];
    const fileNames = new Map<string, string>();

    for (const file of files){
      const code = `${file.name.trim().toLowerCase()}|${file.size}`;

      if(fileNames.has(code)){
        errors.push({
          file: file.name,
          error: `Archivo duplicado (ya seleccionaste "${fileNames.get(code)}")`
        });
      } else{
        fileNames.set(code, file.name);
      }
    }
    return errors;
  }

  async loadFiles(): Promise<void>{
    const files = this.excelUpload().files;

    if (!files?.length){
      this.messageService.add({
        severity: 'warn',
        summary: 'Sin archivos',
        detail: 'Selecciona al menos un archivo antes de cargar'
      });
      return;
    }

    this.validating.set(true);
    this.firstFilterErrors.set([]);
    try{
      const errors: fileError[] = [];
      errors.push(...this.validateDuplicates(files));

      const results = await Promise.all(
        files.map(async (file) => ({
          file: file.name,
          error: await this.validateFile(file)
        }))
      );

      errors.push(
      ...results
        .filter((r): r is { file: string; error: string } => r.error !== null));

      if(errors.length > 0){
        this.firstFilterErrors.set(errors);
        this.messageService.add({
          severity: 'error',
          summary: 'Errores de validación',
          detail: `${errors.length} problema(s) encontrado(s). Revisa el detalle.`
        });
        return;
      }

      this.filesStore.setFiles([...files]);
      this.displayModalFiles = false;
      this.excelUpload().clear();
      this.router.navigate(['/carga-datos'])

    } finally{
      this.validating.set(false);
    }
  }


  onFileRemoved(event: FileRemoveEvent): void {
    this.selectedFiles = this.selectedFiles.filter((file) => file !== event.file);
  }

  showImportTypeDialog(): void {
    this.displayImportType.set(true);
  }

  onImportTypeSelected(tipo: ImportType): void {
    // Mismo modal de archivos para los dos tipos; data-upload envía al endpoint que corresponda.
    this.filesStore.setImportType(tipo);
    this.showAlertLoadedFiles();
  }

  showAlertLoadedFiles(): void {
    this.displayModalFiles = true;
  }


  // --------------------------------------------------    FILTRO ORIGEN (compañías)

  escalaOptions: FilterOption[] = [{ label: 'Todos', value: null }];
  escala: string | null = null;

  readonly periodOptions: FilterOption[] = [
    { label: 'Últimas 24 horas', value: '24h' },
    { label: 'Últimos 7 días', value: '7d' },
    { label: 'Últimos 30 días', value: '30d' },
  ];

  period = '24h';
  mostrarAlertas = true;
}
