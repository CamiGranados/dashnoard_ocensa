import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { MicrobiologyService } from '../../../../../core/services/microbiology.service';
import { buildRawDataRows } from './raw-data-rows';

/**
 * Modal con los conteos planctónicos crudos detrás de la tabla de eficacia y del THPS promedio. El padre lo crea al
 * abrir (`@if`): así `/Tanks/mic` no se consulta hasta que el usuario pide la tabla.
 */
@Component({
  selector: 'app-raw-data-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogModule, DecimalPipe],
  templateUrl: './raw-data-modal.html',
  styleUrl: './raw-data-modal.css',
})
export class RawDataModal {
  protected readonly review = inject(MicrobiologyService).review;

  readonly closed = output<void>();

  protected readonly filas = computed(() =>
    this.review.hasValue() ? buildRawDataRows(this.review.value().data) : [],
  );
}
