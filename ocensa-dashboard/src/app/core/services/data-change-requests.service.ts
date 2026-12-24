import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DataChangeDiff,
  DataChangeRequest,
  RejectResult,
} from '../models/data-change-request.model';
import { UpdateResult } from '../models/file-processing.model';

/**
 * Solicitudes de actualización de datos que envía un Operador (`/LoadFile/solicitudes`). Todo es
 * solo para Admin: el backend responde 403 a los demás roles.
 */
@Injectable({ providedIn: 'root' })
export class DataChangeRequestsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/LoadFile/solicitudes`;

  get(id: number): Observable<DataChangeRequest> {
    return this.http.get<DataChangeRequest>(`${this.apiUrl}/${id}`);
  }

  /** El Excel tal como lo envió el Operador, para la vista previa. */
  archivo(id: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/archivo`, { responseType: 'blob' });
  }

  /**
   * Lo que cambiaría hoy el archivo, celda por celda. No guarda nada. 422 si el archivo ya no se
   * puede aplicar (el mismo error que daría al aprobar).
   */
  cambios(id: number): Observable<DataChangeDiff> {
    return this.http.get<DataChangeDiff>(`${this.apiUrl}/${id}/cambios`);
  }

  /**
   * Aplica el archivo con las reglas de "Actualización de datos". 422 si ya no se puede aplicar
   * (la solicitud sigue pendiente); 409 si ya estaba resuelta.
   */
  aprobar(id: number): Observable<UpdateResult> {
    return this.http.post<UpdateResult>(`${this.apiUrl}/${id}/aprobar`, null);
  }

  /** No toca los datos. 409 si ya estaba resuelta. */
  rechazar(id: number, motivo: string | null): Observable<RejectResult> {
    return this.http.post<RejectResult>(`${this.apiUrl}/${id}/rechazar`, { motivo });
  }
}
