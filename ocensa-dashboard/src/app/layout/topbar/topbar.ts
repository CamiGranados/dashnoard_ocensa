import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Select } from 'primeng/select';
import { Tooltip } from 'primeng/tooltip';
import { filter, map } from 'rxjs';
import { SessionService } from '../../core/services/session.service';
import { UsersService } from '../../core/services/users.service';
import { inicialesDe, inicialesDeCorreo } from '../../shared/utils/iniciales';

/**
 * Barra superior del Shell: usuario conectado, menú de ajustes (engranaje) y cerrar sesión.
 * Se renderiza una sola vez, en `layout/shell`.
 */
@Component({
  selector: 'app-topbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Select, Tooltip],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
})
export class Topbar {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  protected readonly correo = this.session.correo;

  /**
   * Datos del usuario conectado. La sesión sólo guarda el correo, así que se buscan en el listado.
   * TODO(auth): tomarlos de la sesión cuando el login real devuelva el usuario.
   */
  private readonly usuario = inject(UsersService).findByEmail(this.correo);

  protected readonly rol = computed(() => this.usuario()?.roleName);

  /** Del nombre si ya se conoce; si no, del correo. */
  protected readonly iniciales = computed(() => {
    const usuario = this.usuario();
    if (usuario) return inicialesDe(`${usuario.firstName} ${usuario.lastName}`);
    return inicialesDeCorreo(this.correo() ?? '');
  });

  /**
   * Vistas del select del engranaje (`value` = ruta).
   * TODO(auth): solo para administradores cuando la sesión traiga el rol.
   */
  protected readonly opcionesConfiguracion = [
    { label: 'Listado de usuarios', value: '/user-list' },
    { label: 'Límites operacionales', value: '/operational-limits' },
  ];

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
    return this.opcionesConfiguracion.find((o) => o.value === ruta)?.value ?? null;
  });

  protected logout(): void {
    this.session.cerrar();
    void this.router.navigateByUrl('/login');
  }

  protected goTo(url: string): void {
    void this.router.navigateByUrl(url);
  }
}
