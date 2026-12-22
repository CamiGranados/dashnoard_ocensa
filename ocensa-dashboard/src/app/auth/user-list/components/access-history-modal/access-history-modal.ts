import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FocusTrap } from 'primeng/focustrap';
import { Paginator, PaginatorState } from 'primeng/paginator';
import { PagedResult } from '../../../../core/models/paged-result.model';
import { User, UserAccess } from '../../../../core/models/user.model';
import { UsersService } from '../../../../core/services/users.service';
import {
  ACCESOS_POR_PAGINA,
  FechaAcceso,
  NavegadorResumido,
  fechaDeAcceso,
  resumirNavegador,
} from './access-history-modal.config';

/** Fila de la tabla, resuelta una sola vez. */
interface FilaAcceso {
  acceso: UserAccess;
  fecha: FechaAcceso;
  navegador: NavegadorResumido;
}

/**
 * Modal "Historial de Accesos": inicios de sesión de un usuario, del más reciente al más antiguo
 * (`GET /users/{id}/access-history`, paginado en el servidor). Mismo diseño que el modal de
 * registro (comparte su CSS). El padre lo crea al abrir (`@if`) y lo destruye al cerrar.
 */
@Component({
  selector: 'app-access-history-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FocusTrap, Paginator],
  templateUrl: './access-history-modal.html',
  styleUrls: [
    '../register-user-modal/register-user-modal.css',
    './access-history-modal.css',
  ],
})
export class AccessHistoryModal implements OnDestroy {
  private readonly usersService = inject(UsersService);
  private readonly botonCerrar = viewChild.required<ElementRef<HTMLButtonElement>>('botonCerrar');
  /** Botón que abrió el modal: recupera el foco al cerrar. */
  private readonly disparador = inject(DOCUMENT).activeElement as HTMLElement | null;

  readonly usuario = input.required<User>();
  readonly closed = output<void>();

  protected readonly filasPorPagina = ACCESOS_POR_PAGINA;
  /** Índice del primer acceso de la página. */
  protected readonly primero = signal(0);

  protected readonly historial = this.usersService.accessHistory(
    () => this.usuario().id,
    () => ({ page: Math.floor(this.primero() / ACCESOS_POR_PAGINA) + 1, pageSize: ACCESOS_POR_PAGINA }),
  );

  /** Última página recibida: al pasar de página se sigue viendo la anterior mientras carga. */
  private readonly pagina = linkedSignal<
    PagedResult<UserAccess> | undefined,
    PagedResult<UserAccess> | undefined
  >({
    source: () => (this.historial.hasValue() ? this.historial.value() : undefined),
    computation: (nueva, previa) => nueva ?? previa?.value,
  });

  protected readonly total = computed(() => this.pagina()?.totalCount ?? 0);
  protected readonly errorCarga = computed(() => this.historial.status() === 'error');
  protected readonly cargando = this.historial.isLoading;

  protected readonly filas = computed<FilaAcceso[]>(() =>
    (this.pagina()?.items ?? []).map((acceso) => ({
      acceso,
      fecha: fechaDeAcceso(acceso.accessedAt),
      navegador: resumirNavegador(acceso.userAgent),
    })),
  );

  protected readonly nombre = computed(
    () => `${this.usuario().firstName} ${this.usuario().lastName}`,
  );

  /** El clic sólo cierra si también empezó (mousedown) en el overlay: arrastrar texto no cierra. */
  private pulsoEnOverlay = false;

  constructor() {
    afterNextRender(() => this.botonCerrar().nativeElement.focus());
  }

  ngOnDestroy(): void {
    this.disparador?.focus();
  }

  protected onPagina(evento: PaginatorState): void {
    this.primero.set(evento.first ?? 0);
  }

  protected cerrar(): void {
    this.closed.emit();
  }

  protected onOverlayMouseDown(evento: MouseEvent): void {
    this.pulsoEnOverlay = evento.target === evento.currentTarget;
  }

  protected onOverlayClick(evento: MouseEvent): void {
    if (this.pulsoEnOverlay && evento.target === evento.currentTarget) this.cerrar();
    this.pulsoEnOverlay = false;
  }
}
