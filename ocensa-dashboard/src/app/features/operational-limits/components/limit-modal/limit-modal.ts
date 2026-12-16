import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnDestroy,
  OnInit,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { FocusTrap } from 'primeng/focustrap';
import { Limit, LimitRequest } from '../../../../core/models/limit.model';

/** Los controles se llaman igual que los campos de `LimitRequestDto`. */
type Campo = keyof LimitRequest;

const ERROR_GENERICO = 'No se pudieron guardar los límites. Intente de nuevo en unos minutos.';

/** Regla de `LimitRequestDto.Validate`: el máximo debe ser mayor que el mínimo. */
function rangoValido(grupo: AbstractControl): ValidationErrors | null {
  const { minValue, maxValue } = grupo.value as Partial<LimitRequest>;
  return minValue != null && maxValue != null && minValue >= maxValue ? { rango: true } : null;
}

/**
 * Modal para agregar una variable con sus límites o editar los de una existente. El padre lo crea
 * al abrir (`@if`) y lo destruye al cerrar, así que siempre arranca limpio.
 */
@Component({
  selector: 'app-limit-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FocusTrap],
  templateUrl: './limit-modal.html',
  // Mismo diseño que el modal de usuarios: comparte su CSS (clases `register-modal__*`).
  styleUrl: '../../../../auth/user-list/components/register-user-modal/register-user-modal.css',
})
export class LimitModal implements OnInit, OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly primerCampo = viewChild.required<ElementRef<HTMLInputElement>>('primerCampo');
  /** Botón que abrió el modal: recupera el foco al cerrar. */
  private readonly disparador = inject(DOCUMENT).activeElement as HTMLElement | null;

  /** Límite a editar; `null` = agregar una variable. */
  readonly limite = input.required<Limit | null>();
  /**
   * Guarda los límites. Si la promesa resuelve, el modal se cierra; si rechaza con un 400/409,
   * cada mensaje va debajo de su campo. No se llama `onSubmit`: Angular bloquea los `[on*]`.
   */
  readonly submitHook = input.required<(request: LimitRequest) => Promise<unknown>>();
  readonly closed = output<void>();

  protected readonly guardando = signal(false);
  protected readonly errorGeneral = signal<string | null>(null);

  protected readonly form = this.fb.group(
    {
      variableName: [
        '',
        [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)],
      ],
      minValue: this.fb.control<number | null>(null, Validators.required),
      maxValue: this.fb.control<number | null>(null, Validators.required),
    },
    { validators: rangoValido },
  );

  /** El clic sólo cierra si también empezó (mousedown) en el overlay: arrastrar texto no cierra. */
  private pulsoEnOverlay = false;

  constructor() {
    afterNextRender(() => this.primerCampo().nativeElement.focus());
  }

  ngOnInit(): void {
    const limite = this.limite();
    if (limite) this.form.patchValue(limite);
  }

  ngOnDestroy(): void {
    this.disparador?.focus();
  }

  /** Mensaje a mostrar debajo del campo, o `null` si no hay error (o aún no se ha tocado). */
  protected error(campo: Campo): string | null {
    const control = this.form.controls[campo];
    if (!control.touched) return null;

    const errores = control.errors;
    if (errores?.['servidor']) return errores['servidor'];
    if (errores?.['maxlength']) return 'Máximo 100 caracteres.';
    if (errores) return 'Este campo es obligatorio.';
    if (campo === 'maxValue' && this.form.hasError('rango')) {
      return 'El límite máximo debe ser mayor que el mínimo.';
    }
    return null;
  }

  protected cerrar(): void {
    if (!this.guardando()) this.closed.emit();
  }

  protected onOverlayMouseDown(evento: MouseEvent): void {
    this.pulsoEnOverlay = evento.target === evento.currentTarget;
  }

  protected onOverlayClick(evento: MouseEvent): void {
    if (this.pulsoEnOverlay && evento.target === evento.currentTarget) this.cerrar();
    this.pulsoEnOverlay = false;
  }

  protected async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.errorGeneral.set(null);

    const { variableName, minValue, maxValue } = this.form.getRawValue();
    if (this.form.invalid || minValue === null || maxValue === null) {
      this.form.markAllAsTouched();
      return;
    }

    this.guardando.set(true);
    try {
      await this.submitHook()({ variableName: variableName.trim(), minValue, maxValue });
      this.closed.emit();
    } catch (error) {
      this.mostrarErrorDeEnvio(error);
    } finally {
      this.guardando.set(false);
    }
  }

  /** Errores de campo del backend → debajo de su input; cualquier otro → alerta general. */
  private mostrarErrorDeEnvio(error: unknown): void {
    const porCampo: Record<string, string[]> =
      (error instanceof HttpErrorResponse && error.error?.errors) || {};

    let pintado = false;
    for (const campo of Object.keys(this.form.controls) as Campo[]) {
      // `errors` trae la propiedad C# en PascalCase: "VariableName" → "variableName".
      const mensajes = porCampo[campo[0].toUpperCase() + campo.slice(1)];
      if (!mensajes?.length) continue;
      this.form.controls[campo].setErrors({ servidor: mensajes[0] });
      this.form.controls[campo].markAsTouched();
      pintado = true;
    }
    if (!pintado) this.errorGeneral.set(ERROR_GENERICO);
  }
}
