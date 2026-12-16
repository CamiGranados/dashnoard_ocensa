import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Limit, LimitRequest } from '../models/limit.model';

/** Cliente de `LimitsController` (`/limits`): límites operacionales de las variables. */
@Injectable({ providedIn: 'root' })
export class LimitsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/limits`;

  /**
   * Todos los límites. Debe llamarse en un contexto de inyección (inicializador de campo): cada
   * vista hace su propia consulta al abrirse y por eso siempre ve los valores vigentes.
   */
  list() {
    return httpResource<Limit[]>(() => this.apiUrl);
  }

  /** 409 si ya existe un límite para esa variable; 400 con `errors` por campo si algo no valida. */
  create(request: LimitRequest): Observable<Limit> {
    return this.http.post<Limit>(this.apiUrl, request);
  }

  /** Mismos errores que `create`, más 404 si el límite no existe. */
  update(id: number, request: LimitRequest): Observable<Limit> {
    return this.http.put<Limit>(`${this.apiUrl}/${id}`, request);
  }
}
