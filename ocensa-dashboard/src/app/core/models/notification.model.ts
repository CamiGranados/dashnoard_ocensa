import { DataChangeRequestStatus } from './data-change-request.model';

/** Aviso de la campana del topbar (`GET /notifications`). */
export interface AppNotification {
  id: number;
  message: string;
  /** ISO en UTC. */
  createdAt: string;
  /** `null` = sin leer. */
  readAt: string | null;
  /** Solicitud a revisar y su estado actual. */
  dataChangeRequestId: number | null;
  requestStatus: DataChangeRequestStatus | null;
}

export interface NotificationsResponse {
  /** Sin leer en total (no solo entre `items`): el número de la campana. */
  unreadCount: number;
  /** Las 30 más recientes. */
  items: AppNotification[];
}
