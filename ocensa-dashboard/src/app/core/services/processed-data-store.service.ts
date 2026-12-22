import { Injectable, signal, inject } from '@angular/core';
import { FinalTable, FileProcessingResult, ImportType, UpdateResult } from '../models/file-processing.model';
import { Observable, tap } from 'rxjs';
import { LastUploadService } from './last-upload.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';


@Injectable({ providedIn: 'root' })
export class ProcessedDataStore {

  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private lastUpload = inject(LastUploadService);

  // constructor(private http: HttpClient) {}

  private readonly _result = signal<FileProcessingResult | null>(null);
  readonly result = this._result.asReadonly();

  /** `nuevos` → `POST /LoadFile/procesar`; `actualizacion` → `POST /LoadFile/actualizar`. */
  fileProcessor(files: File[], tipo: ImportType = 'nuevos'): Observable<FinalTable | UpdateResult> {
    const formData = new FormData();
    files.forEach(file =>{
      formData.append('archivos', file, file.name);
    });
    const endpoint = tipo === 'actualizacion' ? 'actualizar' : 'procesar';
    return this.http.post<FinalTable | UpdateResult>(`${this.apiUrl}/LoadFile/${endpoint}`, formData).pipe(
      // el backend registra el cargue en esta llamada: refresca "Última actualización" del header
      tap(() => this.lastUpload.reload()),
    );
  }

}
