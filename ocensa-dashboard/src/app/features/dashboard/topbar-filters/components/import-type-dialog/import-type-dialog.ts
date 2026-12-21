import { ChangeDetectionStrategy, Component, model, output, signal } from '@angular/core';
import { DialogModule } from 'primeng/dialog';

/** Tipo de carga elegido antes de abrir el modal de archivos. */
export type ImportType = 'nuevos' | 'actualizacion';

interface ImportTypeOption {
  value: ImportType;
  title: string;
  description: string;
  icon: string;
}

/**
 * Primer paso de "Importar Datos": pregunta si los archivos traen datos nuevos o actualizan
 * datos ya cargados. Sólo informa la elección (`selected`); el padre decide qué flujo abrir.
 */
@Component({
  selector: 'app-import-type-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogModule],
  templateUrl: './import-type-dialog.html',
  styleUrl: './import-type-dialog.css',
})
export class ImportTypeDialog {
  readonly visible = model(false);
  readonly selected = output<ImportType>();

  protected readonly tipo = signal<ImportType | null>(null);

  protected readonly options: readonly ImportTypeOption[] = [
    {
      value: 'nuevos',
      title: 'Datos nuevos',
      description: 'Registros que aún no existen en el sistema.',
      icon: 'fa-solid fa-file-circle-plus',
    },
    {
      value: 'actualizacion',
      title: 'Actualización de datos',
      description: 'Corrige o reemplaza registros que ya fueron cargados.',
      icon: 'fa-solid fa-arrows-rotate',
    },
  ];

  protected continuar(): void {
    const tipo = this.tipo();
    if (!tipo) return;
    this.visible.set(false);
    this.selected.emit(tipo);
  }

  protected cancelar(): void {
    this.visible.set(false);
  }

  /** Cada apertura arranca sin selección, se cierre como se cierre (X, Esc, Cancelar, Continuar). */
  protected onHide(): void {
    this.tipo.set(null);
  }
}
