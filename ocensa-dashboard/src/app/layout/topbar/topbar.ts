import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { Button } from 'primeng/button';
import { PanelMenu } from 'primeng/panelmenu';
import { Popover } from 'primeng/popover';
import { Tooltip } from 'primeng/tooltip';
import { SessionService } from '../../core/services/session.service';

/**
 * Barra superior del Shell: usuario conectado, menú de ajustes (engranaje) y cerrar sesión.
 * Se renderiza una sola vez, en `layout/shell`.
 */
@Component({
  selector: 'app-topbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Popover, PanelMenu, Tooltip],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
})
export class Topbar {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly settingsPopover = viewChild.required<Popover>('settingsPopover');

  protected readonly usuario = this.session.correo;

  /** Menú del engranaje. TODO(auth): solo para administradores cuando la sesión traiga el rol. */
  protected readonly configMenuItems: MenuItem[] = [
    { label: 'Ver Usuarios', command: () => this.goTo('/user-list') },
  ];

  protected openSettings(event: Event): void {
    this.settingsPopover().toggle(event);
  }

  protected logout(): void {
    this.session.cerrar();
    void this.router.navigateByUrl('/login');
  }

  private goTo(url: string): void {
    this.settingsPopover().hide();
    void this.router.navigateByUrl(url);
  }
}
