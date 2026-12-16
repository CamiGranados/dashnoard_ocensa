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
import { MenuItem, MessageService } from 'primeng/api';
import { Avatar } from 'primeng/avatar';
import { Button, ButtonDirective } from 'primeng/button';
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
import { UsersService } from '../../core/services/users.service';
import { CardHeader } from '../../shared/components/card-header/card-header';
import { FechaRelativaPipe } from '../../shared/pipes/fecha-relativa.pipe';
import { inicialesDe } from '../../shared/utils/iniciales';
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
    InputText,
    Menu,
    Select,
    Tag,
    Toast,
    Tooltip,
    CardHeader,
    FechaRelativaPipe,
    RegisterUserModal,
  ],
  providers: [MessageService],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css',
})
export class UserList {
  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly filtersService = inject(FiltersService);
  private readonly messageService = inject(MessageService);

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
      return {
        usuario,
        nombre,
        iniciales: inicialesDe(nombre),
        rol: estiloDeRol(usuario.roleName),
        estado: estadoDe(usuario.isActive),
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

  protected abrirMenu(evento: Event, menu: Menu, usuario: User): void {
    this.menuItems.set(this.itemsDelMenu(usuario));
    menu.toggle(evento);
  }

  /** "Reenviar invitación" sólo para quien todavía no definió su contraseña. */
  protected itemsDelMenu(usuario: User): MenuItem[] {
    const suspender: MenuItem = {
      label: 'Suspender cuenta',
      icon: 'pi pi-ban',
      state: { peligro: true },
      command: () => this.onSuspenderCuenta(usuario),
    };
    if (usuario.hasPassword) return [suspender];

    return [
      {
        label: 'Reenviar invitación',
        icon: 'pi pi-send',
        command: () => this.reenviarInvitacion(usuario),
      },
      { separator: true },
      suspender,
    ];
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

  // --- Alta de usuario (modal) ---
  protected readonly modalRegistroVisible = signal(false);

  /**
   * Lo llama el modal al guardar. Si el POST falla, la promesa rechaza con el `HttpErrorResponse`
   * y el modal pinta los errores (p.ej. el 409 de correo duplicado debajo de "Correo").
   * Si el usuario se creó pero el correo de invitación falló, se avisa para reenviarla.
   */
  protected readonly registrarUsuario = async (usuario: UserRequest): Promise<void> => {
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
  };

  onAgregarUsuario(): void {
    this.modalRegistroVisible.set(true);
  }

  /** Vuelve a la página 1 (los más recientes van primero) y recarga. */
  private refrescar(): void {
    if (this.primero() === 0) this.usuarios.reload();
    else this.primero.set(0);
  }

  // --- Acciones (placeholders) ---

  onEditar(usuario: User): void {
    // TODO: abrir el formulario de edición (PUT /users/{id}).
  }

  onVerHistorial(usuario: User): void {
    // TODO: mostrar el historial de accesos cuando exista el login.
  }

  onSuspenderCuenta(usuario: User): void {
    // TODO: confirmar (p-confirmDialog) y desactivar con PATCH /users/{id}/status.
  }
}
