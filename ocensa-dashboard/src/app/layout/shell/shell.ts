import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LastUploadService } from '../../core/services/last-upload.service';
import { FiltersStateService } from '../../core/services/filters-state.service';
import { LayoutStateService } from '../../core/services/layout-state.service';
import { Sidebar } from '../sidebar/sidebar';
import { Topbar } from '../topbar/topbar';
import { StatusBar } from '../../shared/components/status-bar/status-bar';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Sidebar, Topbar, StatusBar],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  host: {
    '[class.shell--menu-compacto]': "modoMenu() === 'compacto'",
    '[class.shell--menu-oculto]': "modoMenu() === 'oculto'",
  },
})
export class Shell {
  protected readonly modoMenu = inject(LayoutStateService).modo;
  private readonly filtersState = inject(FiltersStateService);
  readonly activeTank = computed(() => this.filtersState.tankName() ?? '—');
  readonly lastUpdate = inject(LastUploadService).lastUpdateLabel;
  readonly overallStatus = 'Normal';
}
