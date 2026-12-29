import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Popover } from 'primeng/popover';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';
import { filter, map } from 'rxjs';
import { AppNotification } from '../../core/models/notification.model';
import { LayoutStateService } from '../../core/services/layout-state.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { SessionService } from '../../core/services/session.service';
import { FechaRelativaPipe } from '../../shared/pipes/fecha-relativa.pipe';
import { inicialesDe, inicialesDeCorreo } from '../../shared/utils/iniciales';

/** Cada cuánto se vuelve a preguntar por notificaciones nuevas. */
const REFRESCO_NOTIFICACIONES_MS = 60_000;

/**
 * Barra superior del Shell: botón ☰ del menú lateral, usuario conectado, campana de notificaciones (Admin y Operador), menú
 * de ajustes (engranaje) y cerrar sesión. Se renderiza una sola vez, en `layout/shell`.
 */
@Component({
  selector: 'app-topbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Popover, Select, Tooltip, FechaRelativaPipe],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
})
export class Topbar {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  protected readonly layout = inject(LayoutStateService);
  private readonly notificaciones = inject(NotificationsService);

  protected readonly correo = this.session.correo;
  protected readonly rol = this.session.rol;
  /** Admin: solicitudes por revisar. Operador: resultado de las suyas. Solo lectura no recibe. */
  protected readonly recibeAvisos = this.session.puedeEditarDatos;

  /** Del nombre del usuario de la sesión; si no lo trae, del correo. */
  protected readonly iniciales = computed(() => {
    const usuario = this.session.usuario();
    const nombre = `${usuario?.firstName ?? ''} ${usuario?.lastName ?? ''}`.trim();
    return nombre ? inicialesDe(nombre) : inicialesDeCorreo(this.correo() ?? '');
  });

  /**
   * Vistas del select del engranaje (`value` = ruta). Las dos son solo para Admin: el listado de
   * usuarios ni se ofrece a los demás; los límites sí, pero deshabilitados y con el aviso
   * "No tienes acceso a esta sección" (la ruta además tiene `adminGuard`).
   */
  protected readonly opcionesConfiguracion = computed(() => {
    const admin = this.session.esAdmin();
    return [
      ...(admin ? [{ label: 'Listado de usuarios', value: '/user-list', disabled: false }] : []),
      { label: 'Límites operacionales', value: '/operational-limits', disabled: !admin },
    ];
  });

  // --- Notificaciones (campana) ---

  private readonly bandeja = computed(() =>
    this.notificaciones.bandeja.hasValue() ? this.notificaciones.bandeja.value() : undefined,
  );
  protected readonly sinLeer = computed(() => this.bandeja()?.unreadCount ?? 0);
  protected readonly avisos = computed(() => this.bandeja()?.items ?? []);
  /** "9+" para que el número no ensanche la burbuja. */
  protected readonly etiquetaSinLeer = computed(() => (this.sinLeer() > 9 ? '9+' : `${this.sinLeer()}`));
  protected readonly ariaCampana = computed(() =>
    this.sinLeer() ? `Notificaciones, ${this.sinLeer()} sin leer` : 'Notificaciones',
  );

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /**
   * El valor del select sale de la URL: resalta la vista abierta y vuelve a `null` al salir de
   * ella. Si guardara lo último elegido, `p-select` no emitiría al volver a escoger esa opción.
   */
  protected readonly opcionActual = computed(() => {
    const ruta = this.url().split(/[?#]/)[0];
    return this.opcionesConfiguracion().find((o) => o.value === ruta)?.value ?? null;
  });

  constructor() {
    const intervalo = setInterval(() => {
      if (this.recibeAvisos()) this.notificaciones.bandeja.reload();
    }, REFRESCO_NOTIFICACIONES_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(intervalo));
  }

  /** Al abrir el panel se piden de nuevo: no hay que esperar al siguiente minuto. */
  protected onPanelAbierto(): void {
    this.notificaciones.bandeja.reload();
  }

  /**
   * Marca el aviso como leído. Al Admin además le abre la solicitud en la vista de carga, en modo
   * revisión; el Operador solo lee el resultado (la revisión es solo para Admin).
   */
  protected abrirAviso(aviso: AppNotification, panel: Popover): void {
    if (!aviso.readAt) {
      this.notificaciones.markAsRead(aviso.id).subscribe({
        next: () => this.notificaciones.bandeja.reload(),
      });
    }
    if (this.session.esAdmin() && aviso.dataChangeRequestId != null) {
      panel.hide();
      void this.router.navigate(['/carga-datos'], {
        queryParams: { solicitud: aviso.dataChangeRequestId },
      });
    }
  }

  protected logout(): void {
    this.session.cerrar();
    void this.router.navigateByUrl('/login');
  }

  protected goTo(url: string): void {
    void this.router.navigateByUrl(url);
  }
}
