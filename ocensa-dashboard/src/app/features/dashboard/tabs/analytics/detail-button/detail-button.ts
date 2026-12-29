import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Botón que abre un modal de detalle. Uso: `<app-detail-button (click)="…" />`; texto e icono opcionales. */
@Component({
  selector: 'app-detail-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="detail-btn" aria-haspopup="dialog">
      <i [class]="icon()" aria-hidden="true"></i>
      {{ label() }}
    </button>
  `,
  styleUrl: './detail-button.css',
})
export class DetailButton {
  readonly label = input('Ver detalle');
  readonly icon = input('fa-solid fa-magnifying-glass');
}
