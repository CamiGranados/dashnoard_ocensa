import { Injectable, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { FiltersStateService } from './filters-state.service';
import { VariableSelectionResponse } from '../models/variable-selection.model';

@Injectable({ providedIn: 'root' })
export class VariableSelectionService {
  private readonly apiUrl = environment.apiUrl;
  private readonly filtersState = inject(FiltersStateService);

  readonly review = httpResource<VariableSelectionResponse>(() => {
    const { tank, years, months, company } = this.filtersState.filters();

    // Sin tanque seleccionado no hay nada que pedir todavía.
    if (!tank) {
      return undefined;
    }

    return {
      url: `${this.apiUrl}/Analysis/variable-selection`,
      method: 'POST',
      body: {
        tankId: tank,
        years: years,
        months: months,
        companies: company ? [Number(company)] : [],
      },
    };
  });
}
