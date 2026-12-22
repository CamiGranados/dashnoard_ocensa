import { Injectable, signal } from '@angular/core';
import { ImportType } from '../models/file-processing.model';

@Injectable({ providedIn: 'root' })
export class FilesStore {
  private readonly _validFiles = signal<File[]>([]);
  readonly validFiles = this._validFiles.asReadonly();

  /** Lo elige `import-type-dialog` y lo usa `data-upload` para saber a qué endpoint enviar. */
  private readonly _importType = signal<ImportType>('nuevos');
  readonly importType = this._importType.asReadonly();

  setImportType(tipo: ImportType): void {
    this._importType.set(tipo);
  }

  setFiles(files: File[]): void {
    this._validFiles.set(files);
  }

  clear(): void {
    this._validFiles.set([]);
  }
}