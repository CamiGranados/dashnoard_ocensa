import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../models/paged-result.model';
import {
  CreateUserResponse,
  PageRequest,
  UpdateUserStatusRequest,
  User,
  UserAccess,
  UserListRequest,
  UserRequest,
} from '../models/user.model';

type QueryParams = Record<string, string | number | boolean>;

/** Cliente de `UsersController` (`/users`). */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users`;

  /**
   * Listado paginado reactivo: vuelve a pedir cada vez que cambia `request()`. Debe llamarse en
   * un contexto de inyección (inicializador de campo del componente), igual que
   * `OverviewService.monthlyInjections`.
   */
  list(request: () => UserListRequest) {
    return httpResource<PagedResult<User>>(() => ({
      url: this.apiUrl,
      params: toQueryParams(request()),
    }));
  }

  getById(id: number): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`);
  }

  /**
   * Crea el usuario y le envía el correo de invitación. 409 si el correo ya existe; 400 con
   * `errors` por campo si algo no valida. Si sólo falla el correo, responde 201 igual con
   * `invitationSent: false`.
   */
  create(request: UserRequest): Observable<CreateUserResponse> {
    return this.http.post<CreateUserResponse>(this.apiUrl, request);
  }

  /**
   * Genera un enlace nuevo (el anterior deja de servir) y lo envía. 204 si se envió; 400 si el
   * usuario ya tiene contraseña o está inactivo; 503 si el servidor de correo falló.
   */
  resendInvitation(id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${id}/resend-invitation`, null);
  }

  update(id: number, request: UserRequest): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/${id}`, request);
  }

  /**
   * Bloquea (`false`) o desbloquea (`true`); no hay borrado físico. 400 si el administrador
   * intenta bloquearse a sí mismo.
   */
  updateStatus(id: number, isActive: boolean): Observable<User> {
    const body: UpdateUserStatusRequest = { isActive };
    return this.http.patch<User>(`${this.apiUrl}/${id}/status`, body);
  }

  /**
   * Historial de inicios de sesión del usuario (más recientes primero), paginado y reactivo como
   * `list`: llamar en un contexto de inyección.
   */
  accessHistory(id: () => number, request: () => PageRequest) {
    return httpResource<PagedResult<UserAccess>>(() => ({
      url: `${this.apiUrl}/${id()}/access-history`,
      params: { page: request().page, pageSize: request().pageSize },
    }));
  }
}

/** Solo manda los filtros con valor: el backend trata los ausentes como "todos". */
function toQueryParams(request: UserListRequest): QueryParams {
  const params: QueryParams = { page: request.page, pageSize: request.pageSize };
  if (request.companyId != null) params['companyId'] = request.companyId;
  if (request.roleId != null) params['roleId'] = request.roleId;
  if (request.isActive != null) params['isActive'] = request.isActive;
  const search = request.search?.trim();
  if (search) params['search'] = search;
  return params;
}
