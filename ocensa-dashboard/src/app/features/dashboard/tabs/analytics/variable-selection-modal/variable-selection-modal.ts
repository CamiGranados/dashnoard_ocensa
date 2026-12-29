import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { FiltersStateService } from '../../../../../core/services/filters-state.service';
import { VariableSelectionService } from '../../../../../core/services/variable-selection.service';
import { chemLabel, formatBoxNumber } from '../../../../../shared/charts/boxplot-card/boxplot-card';
import { formatDifference, formatPValue, selectionHeadline } from './variable-selection-text';

/**
 * Modal "Selección de variables": por qué se grafican esas variables en los boxplots. Compara cada
 * una entre ventanas controladas y no controladas (U de Mann-Whitney, calculada en el backend).
 * El padre lo crea al abrir (`@if`): así no se consulta el endpoint hasta que se pide.
 */
@Component({
  selector: 'app-variable-selection-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogModule],
  templateUrl: './variable-selection-modal.html',
  styleUrl: './variable-selection-modal.css',
})
export class VariableSelectionModal {
  protected readonly review = inject(VariableSelectionService).review;
  protected readonly tankName = inject(FiltersStateService).tankName;

  readonly closed = output<void>();

  protected readonly data = computed(() => (this.review.hasValue() ? this.review.value() : null));
  protected readonly windowsCount = computed(() => {
    const d = this.data();
    return d ? d.controlledWindows + d.notControlledWindows : 0;
  });
  protected readonly headline = computed(() => selectionHeadline(this.data()?.variables ?? []));

  protected readonly fmt = formatBoxNumber;
  protected readonly fmtDifference = formatDifference;
  protected readonly fmtP = formatPValue;
  protected readonly label = chemLabel;
}
