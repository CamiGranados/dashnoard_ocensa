import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NotificationsResponse } from '../models/notification.model';
import { SessionService } from './session.service';

/** Cliente de `NotificationsController` (`/notifications`): la campana del topbar. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly apiUrl = `${environment.apiUrl}/notifications`;

  /**
   * Avisos del usuario de la sesión. Uno solo para toda la app (root): el topbar lo refresca cada
   * minuto y `data-upload` al resolver una solicitud. Reciben avisos Admin (solicitudes por
   * revisar) y Operador (resultado de las suyas); con Solo lectura o sin sesión no se pide nada.
   */
  readonly bandeja = httpResource<NotificationsResponse>(() =>
    this.session.puedeEditarDatos() ? this.apiUrl : undefined,
  );

  /** 204; no cambia nada si ya estaba leída. */
  markAsRead(id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${id}/read`, null);
  }
}
