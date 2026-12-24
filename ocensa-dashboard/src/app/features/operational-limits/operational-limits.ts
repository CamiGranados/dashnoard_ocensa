import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Button, ButtonDirective } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { Toast } from 'primeng/toast';
import { Tooltip } from 'primeng/tooltip';
import { firstValueFrom } from 'rxjs';
import { Limit, LimitRequest } from '../../core/models/limit.model';
import { LimitsService } from '../../core/services/limits.service';
import { SessionService } from '../../core/services/session.service';
import { CardHeader } from '../../shared/components/card-header/card-header';
import { FechaRelativaPipe } from '../../shared/pipes/fecha-relativa.pipe';
import { LimitModal } from './components/limit-modal/limit-modal';

/**
 * Límites operacionales (mínimo y máximo) de las variables. Los de la vista Fisicoquímica son los
 * que dibujan el rango y las alertas de sus gráficas.
 */
@Component({
  selector: 'app-operational-limits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    TableModule,
    Button,
    ButtonDirective,
    Toast,
    Tooltip,
    CardHeader,
    FechaRelativaPipe,
    LimitModal,
  ],
  providers: [MessageService],
  templateUrl: './operational-limits.html',
  // Mismo diseño que el listado de usuarios: comparte su CSS (clases `user-list__*`), no lo copia.
  styleUrl: '../../auth/user-list/user-list.css',
})
export class OperationalLimits {
  private readonly limitsService = inject(LimitsService);
  private readonly messageService = inject(MessageService);

  /** Agregar y editar: solo Admin (la ruta ya tiene `adminGuard`; el backend responde 403). */
  protected readonly puedeEditar = inject(SessionService).esAdmin;

  protected readonly limites = this.limitsService.list();
  protected readonly filas = computed(() => (this.limites.hasValue() ? this.limites.value() : []));

  protected readonly filasPorPagina = 10;
  // Para el "Mostrando X-Y" del pie.
  protected readonly Math = Math;

  /** Modal abierto (`limite: null` = alta) o `null` si está cerrado. */
  protected readonly modal = signal<{ limite: Limit | null } | null>(null);

  /**
   * Lo llama el modal al guardar. Si la petición falla, la promesa rechaza con el
   * `HttpErrorResponse` y el modal pinta los errores.
   */
  protected readonly guardar = async (request: LimitRequest): Promise<void> => {
    const id = this.modal()?.limite?.id;
    const { variableName } = await firstValueFrom(
      id == null ? this.limitsService.create(request) : this.limitsService.update(id, request),
    );
    this.messageService.add({
      severity: 'success',
      summary: id == null ? 'Variable agregada' : 'Límites actualizados',
      detail: `Se guardaron los límites de ${variableName}.`,
    });
    this.limites.reload();
  };
}
