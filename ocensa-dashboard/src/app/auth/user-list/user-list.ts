import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { Avatar } from 'primeng/avatar';
import { Button, ButtonDirective } from 'primeng/button';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { InputText } from 'primeng/inputtext';
import { Menu } from 'primeng/menu';
import { Select } from 'primeng/select';
import { TableModule, TablePageEvent } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Toast } from 'primeng/toast';
import { Tooltip } from 'primeng/tooltip';
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  firstValueFrom,
  map,
  of,
} from 'rxjs';
import { User, UserRequest } from '../../core/models/user.model';
import { FiltersService } from '../../core/services/filters.service';
import { RolesService } from '../../core/services/roles.service';
import { SessionService } from '../../core/services/session.service';
import { UsersService } from '../../core/services/users.service';
import { CardHeader } from '../../shared/components/card-header/card-header';
import { FechaRelativaPipe } from '../../shared/pipes/fecha-relativa.pipe';
import { inicialesDe } from '../../shared/utils/iniciales';
import { AccessHistoryModal } from './components/access-history-modal/access-history-modal';
import { RegisterUserModal } from './components/register-user-modal/register-user-modal';
import { OpcionSelect } from './components/register-user-modal/register-user-modal.config';
import {
  DEBOUNCE_BUSQUEDA_MS,
  EstadoVista,
  FILAS_POR_PAGINA,
  RolEstilo,
  estadoDe,
  estiloDeRol,
} from './user-list.config';

/** Fila de la tabla: el usuario + lo que se pinta de él, resuelto una sola vez. */
interface FilaUsuario {
  usuario: User;
  nombre: string;
  iniciales: string;
  rol: RolEstilo;
  estado: EstadoVista;
  /** Opciones del menu "más acciones" (vacío = botón deshabilitado). */
  acciones: MenuItem[];
  /** Tooltip del botón "más acciones"; si está deshabilitado, explica por qué. */
  tooltipAcciones: string;
}

/**
 * Directorio de usuarios. Paginación y búsqueda en el servidor (`GET /users`); el pie lo arma el
 * paginador de `p-table` (modo lazy) con sus plantillas `paginatorleft` / `paginatorright`.
 */
@Component({
  selector: 'app-user-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TableModule,
    Avatar,
    Button,
    ButtonDirective,
    ConfirmDialog,
    InputText,
    Menu,
    Select,
    Tag,
    Toast,
    Tooltip,
    CardHeader,
    FechaRelativaPipe,
    RegisterUserModal,
    AccessHistoryModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css',
})
export class UserList {
  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly filtersService = inject(FiltersService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly session = inject(SessionService);
  /** Id del administrador conectado: no puede bloquearse a sí mismo. */
  private readonly miId = computed(() => this.session.usuario()?.id);

  // --- Búsqueda (servidor, con debounce) ---
  protected readonly busqueda = signal('');

  private readonly busquedaAplicada = toSignal(
    toObservable(this.busqueda).pipe(
      debounceTime(DEBOUNCE_BUSQUEDA_MS),
      map((texto) => texto.trim()),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  protected onBuscar(texto: string): void {
    this.busqueda.set(texto);
  }

  onFiltrar(): void {
    // TODO: abrir filtros avanzados (empresa, rol, estado): el backend ya los acepta en GET /users.
  }

  // --- Paginación (servidor) ---
  protected readonly opcionesFilas = FILAS_POR_PAGINA.map((n) => ({ label: `${n} / pág`, value: n }));
  protected readonly filasPorPagina = signal<number>(FILAS_POR_PAGINA[0]);
  /** Índice del primer registro de la página. Vuelve a 0 cada vez que cambia la búsqueda. */
  protected readonly primero = linkedSignal({ source: this.busquedaAplicada, computation: () => 0 });

  protected readonly usuarios = this.usersService.list(() => ({
    page: Math.floor(this.primero() / this.filasPorPagina()) + 1,
    pageSize: this.filasPorPagina(),
    search: this.busquedaAplicada(),
  }));

  protected readonly cargando = this.usuarios.isLoading;
  protected readonly errorCarga = computed(() => this.usuarios.status() === 'error');
  private readonly pagina = computed(() =>
    this.usuarios.hasValue() ? this.usuarios.value() : undefined,
  );

  /** Total de usuarios que cumplen la búsqueda (lo calcula el servidor). */
  protected readonly total = computed(() => this.pagina()?.totalCount ?? 0);

  protected readonly filas = computed<FilaUsuario[]>(() =>
    (this.pagina()?.items ?? []).map((usuario) => {
      const nombre = `${usuario.firstName} ${usuario.lastName}`;
      const acciones = this.itemsDelMenu(usuario);
      return {
        usuario,
        nombre,
        iniciales: inicialesDe(nombre),
        rol: estiloDeRol(usuario.roleName),
        estado: estadoDe(usuario.isActive),
        acciones,
        tooltipAcciones: this.tooltipAcciones(usuario, acciones),
      };
    }),
  );

  /** "Mostrando {desde}-{hasta} de {total}". */
  protected readonly rango = computed(() => {
    const total = this.total();
    if (total === 0) return { desde: 0, hasta: 0 };
    const primero = this.primero();
    return { desde: primero + 1, hasta: Math.min(primero + this.filasPorPagina(), total) };
  });

  protected onPage(evento: TablePageEvent): void {
    this.primero.set(evento.first);
    this.filasPorPagina.set(evento.rows);
  }

  protected cambiarFilasPorPagina(filas: number): void {
    this.filasPorPagina.set(filas);
    this.primero.set(0);
  }

  // --- Catálogos del modal: empresas (servicio existente de companies) y roles activos ---
  protected readonly opcionesEmpresa = toSignal(
    this.filtersService.getCompanies().pipe(
      map((empresas) =>
        empresas
          .map((e): OpcionSelect => ({ value: Number(e.id), label: e.name }))
          .sort((a, b) => a.label.localeCompare(b.label, 'es')),
      ),
      catchError(() => this.catalogoNoDisponible('empresas')),
    ),
    { initialValue: [] },
  );

  protected readonly opcionesRol = toSignal(
    this.rolesService.getRoles().pipe(
      map((roles) => roles.map((r): OpcionSelect => ({ value: r.id, label: r.name }))),
      catchError(() => this.catalogoNoDisponible('roles')),
    ),
    { initialValue: [] },
  );

  /** Si un catálogo no carga, el select quedaría vacío sin explicación: se avisa con un toast. */
  private catalogoNoDisponible(catalogo: 'empresas' | 'roles'): Observable<OpcionSelect[]> {
    this.messageService.add({
      severity: 'error',
      summary: `No se pudieron cargar las opciones de ${catalogo}`,
      detail: 'Verifique que el backend esté en ejecución y actualizado.',
      life: 8000,
    });
    return of([]);
  }

  // --- Menú "más acciones" (una sola instancia de p-menu; las opciones dependen del usuario) ---
  protected readonly menuItems = signal<MenuItem[]>([]);

  protected abrirMenu(evento: Event, menu: Menu, fila: FilaUsuario): void {
    this.menuItems.set(fila.acciones);
    menu.toggle(evento);
  }

  /**
   * "Reenviar invitación" sólo para quien está activo y todavía no definió su contraseña.
   * "Desbloquear usuario" para los bloqueados; "Bloquear usuario" para el resto, salvo uno mismo.
   */
  protected itemsDelMenu(usuario: User): MenuItem[] {
    const items: MenuItem[] = [];

    if (usuario.isActive && !usuario.hasPassword) {
      items.push({
        label: 'Reenviar invitación',
        icon: 'pi pi-send',
        command: () => this.reenviarInvitacion(usuario),
      });
    }

    let estado: MenuItem | null = null;
    if (!usuario.isActive) {
      estado = {
        label: 'Desbloquear usuario',
        icon: 'pi pi-lock-open',
        command: () => this.cambiarEstado(usuario, true),
      };
    } else if (usuario.id !== this.miId()) {
      estado = {
        label: 'Bloquear usuario',
        icon: 'pi pi-lock',
        state: { peligro: true },
        command: () => this.onBloquear(usuario),
      };
    }

    if (estado) {
      if (items.length) items.push({ separator: true });
      items.push(estado);
    }
    return items;
  }

  /**
   * Hoy el menú sólo queda vacío para la cuenta propia (activa y con contraseña): no puede
   * bloquearse y no necesita invitación. El último caso cubre cambios futuros en `itemsDelMenu`.
   */
  private tooltipAcciones(usuario: User, acciones: MenuItem[]): string {
    if (acciones.length) return 'Más acciones';
    if (usuario.id === this.miId()) {
      return 'Sin acciones disponibles: no puede bloquear su propia cuenta';
    }
    return 'Sin acciones disponibles para este usuario';
  }

  protected reenviarInvitacion(usuario: User): void {
    this.usersService.resendInvitation(usuario.id).subscribe({
      next: () =>
        this.messageService.add({
          severity: 'success',
          summary: 'Invitación reenviada',
          detail: `Se envió un nuevo correo a ${usuario.email} para establecer la contraseña. El enlace anterior ya no funciona.`,
        }),
      error: (error: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo reenviar la invitación',
          // 400 (ya tiene contraseña / inactivo) y 503 (correo) traen el motivo en `title`.
          detail:
            error instanceof HttpErrorResponse && typeof error.error?.title === 'string'
              ? error.error.title
              : 'Intente de nuevo en unos minutos.',
          life: 8000,
        }),
    });
  }

  // --- Alta y edición de usuario (mismo modal) ---
  protected readonly modalRegistroVisible = signal(false);
  /** Usuario que se está editando; `null` = alta. */
  protected readonly usuarioEnEdicion = signal<User | null>(null);

  /**
   * Lo llama el modal al guardar: alta (`POST`) o edición (`PUT`) según `usuarioEnEdicion`. Si
   * falla, la promesa rechaza con el `HttpErrorResponse` y el modal pinta los errores (p.ej. el
   * 409 de correo duplicado debajo de "Correo").
   */
  protected readonly guardarUsuario = async (usuario: UserRequest): Promise<void> => {
    const enEdicion = this.usuarioEnEdicion();
    if (enEdicion) await this.actualizarUsuario(enEdicion.id, usuario);
    else await this.registrarUsuario(usuario);
  };

  private async actualizarUsuario(id: number, cambios: UserRequest): Promise<void> {
    const user = await firstValueFrom(this.usersService.update(id, cambios));
    this.messageService.add({
      severity: 'success',
      summary: 'Usuario actualizado',
      detail: `Se guardaron los cambios de ${user.firstName} ${user.lastName}.`,
    });
    // Se queda en la página actual: editar no cambia el orden del listado.
    this.usuarios.reload();
  }

  /** Si el usuario se creó pero el correo de invitación falló, se avisa para reenviarla. */
  private async registrarUsuario(usuario: UserRequest): Promise<void> {
    const { user, invitationSent } = await firstValueFrom(this.usersService.create(usuario));
    const nombre = `${user.firstName} ${user.lastName}`;
    this.messageService.add(
      invitationSent
        ? {
            severity: 'success',
            summary: 'Usuario registrado',
            detail: `Se envió un correo a ${user.email} para que ${nombre} establezca su contraseña.`,
          }
        : {
            severity: 'warn',
            summary: 'Usuario registrado sin correo de invitación',
            detail: `No se pudo enviar el correo para establecer la contraseña a ${user.email}. Use «Reenviar invitación» en el menú del usuario.`,
            life: 10000,
          },
    );
    this.refrescar();
  }

  onAgregarUsuario(): void {
    this.usuarioEnEdicion.set(null);
    this.modalRegistroVisible.set(true);
  }

  protected onEditar(usuario: User): void {
    this.usuarioEnEdicion.set(usuario);
    this.modalRegistroVisible.set(true);
  }

  /** Vuelve a la página 1 (los más recientes van primero) y recarga. */
  private refrescar(): void {
    if (this.primero() === 0) this.usuarios.reload();
    else this.primero.set(0);
  }

  // --- Historial de accesos (modal) ---

  /** Usuario cuyo historial se muestra; `null` = modal cerrado. */
  protected readonly historialDe = signal<User | null>(null);

  protected onVerHistorial(usuario: User): void {
    this.historialDe.set(usuario);
  }

  // --- Bloquear / desbloquear (PATCH /users/{id}/status) ---

  /** Bloquear cierra la sesión del usuario al instante: se pide confirmación. */
  protected onBloquear(usuario: User): void {
    const nombre = `${usuario.firstName} ${usuario.lastName}`;
    this.confirmationService.confirm({
      header: 'Bloquear usuario',
      message: `${nombre} no podrá iniciar sesión y, si está conectado, su sesión se cerrará. Podrá desbloquearlo cuando quiera.`,
      icon: 'pi pi-lock',
      acceptLabel: 'Bloquear',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'danger', icon: 'pi pi-lock' },
      rejectButtonProps: { severity: 'secondary', text: true },
      defaultFocus: 'reject',
      accept: () => this.cambiarEstado(usuario, false),
    });
  }

  protected cambiarEstado(usuario: User, activo: boolean): void {
    const nombre = `${usuario.firstName} ${usuario.lastName}`;
    this.usersService.updateStatus(usuario.id, activo).subscribe({
      next: () => {
        this.messageService.add(
          activo
            ? {
                severity: 'success',
                summary: 'Usuario desbloqueado',
                detail: usuario.hasPassword
                  ? `${nombre} ya puede volver a iniciar sesión.`
                  : `${nombre} aún debe definir su contraseña: use «Reenviar invitación» si el enlace venció.`,
              }
            : {
                severity: 'success',
                summary: 'Usuario bloqueado',
                detail: `${nombre} ya no puede iniciar sesión.`,
              },
        );
        this.usuarios.reload();
      },
      error: (error: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: activo ? 'No se pudo desbloquear el usuario' : 'No se pudo bloquear el usuario',
          // 400 (p.ej. bloquearse a sí mismo) y 404 traen el motivo en `title`.
          detail:
            error instanceof HttpErrorResponse && typeof error.error?.title === 'string'
              ? error.error.title
              : 'Intente de nuevo en unos minutos.',
          life: 8000,
        }),
    });
  }
}
