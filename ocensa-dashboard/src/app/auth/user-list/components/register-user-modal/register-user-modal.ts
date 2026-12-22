import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FocusTrap } from 'primeng/focustrap';
import { User, UserRequest } from '../../../../core/models/user.model';
import { correoValido } from '../../../../shared/validators/correo.validator';
import {
  CAMPOS_TEXTO,
  CampoRegistro,
  MAX_LONGITUD,
  ORDEN_CAMPOS,
  OpcionSelect,
  aUserRequest,
  erroresDelServidor,
  mensajeDeError,
  textoRequerido,
} from './register-user-modal.config';

const ERROR_GENERICO = {
  alta: 'No se pudo registrar el usuario. Intente de nuevo en unos minutos.',
  edicion: 'No se pudieron guardar los cambios. Intente de nuevo en unos minutos.',
} as const;

let siguienteId = 0;

/**
 * Modal "Registrar Nuevo Usuario" y, con `[usuario]`, "Editar Usuario" (mismos campos, precargados).
 * Overlay propio (no `p-dialog`) para seguir el diseño al pixel; el foco lo encierra `pFocusTrap`
 * de PrimeNG.
 *
 * Se cierra con la X, "Cancelar", `Esc` o clic en el overlay (nunca mientras guarda). Al abrir
 * enfoca "Nombres"; al cerrar devuelve el foco al elemento que lo abrió.
 */
@Component({
  selector: 'app-register-user-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FocusTrap],
  templateUrl: './register-user-modal.html',
  styleUrl: './register-user-modal.css',
})
export class RegisterUserModal {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  /** Abierto/cerrado. Two-way: `[(visible)]`. */
  readonly visible = model(false);
  /** Roles activos (`GET /roles`): value = Id del rol. */
  readonly roles = input.required<readonly OpcionSelect[]>();
  /** Empresas (`GET /Tanks/listCompanies`): value = Id de la empresa. */
  readonly empresas = input<readonly OpcionSelect[]>([]);
  /** Usuario a editar; `null` = alta. Se lee al abrir: fijarlo antes de poner `visible` en true. */
  readonly usuario = input<User | null>(null);
  /**
   * Guarda el usuario (datos ya normalizados). Si la promesa resuelve, el modal se cierra. Si
   * rechaza con un 400/409 del backend, cada mensaje va debajo de su campo (p.ej. correo
   * duplicado → "Correo"); con cualquier otro error, el mensaje va encima del pie.
   * No se llama `onSubmit`: Angular bloquea los bindings `[on*]`.
   */
  readonly submitHook = input.required<(usuario: UserRequest) => Promise<unknown>>();

  private readonly uid = `register-user-${siguienteId++}`;
  protected readonly camposTexto = CAMPOS_TEXTO;
  protected readonly editando = computed(() => this.usuario() !== null);
  protected readonly guardando = signal(false);
  protected readonly errorGeneral = signal<string | null>(null);

  protected readonly form = this.fb.group({
    nombres: ['', [textoRequerido, Validators.maxLength(MAX_LONGITUD.nombres)]],
    apellidos: ['', [textoRequerido, Validators.maxLength(MAX_LONGITUD.apellidos)]],
    correo: ['', [textoRequerido, Validators.maxLength(MAX_LONGITUD.correo), correoValido]],
    empresa: this.fb.control<number | null>(null, Validators.required),
    rol: this.fb.control<number | null>(null, Validators.required),
  });

  /** Elemento con el foco al abrir (el botón "Agregar usuario"), para devolvérselo al cerrar. */
  private disparador: HTMLElement | null = null;
  private abierto = false;
  /** El clic sólo cierra si también empezó (mousedown) en el overlay: arrastrar texto no cierra. */
  private pulsoEnOverlay = false;

  constructor() {
    effect(() => {
      const visible = this.visible();
      untracked(() => (visible ? this.alAbrir() : this.alCerrar()));
    });
  }

  protected idDe(sufijo: string): string {
    return `${this.uid}-${sufijo}`;
  }

  protected mostrarError(campo: CampoRegistro): boolean {
    const control = this.form.controls[campo];
    return control.invalid && control.touched;
  }

  protected mensajeError(campo: CampoRegistro): string {
    const errores = this.form.controls[campo].errors;
    return errores ? mensajeDeError(campo, errores) : '';
  }

  protected cerrar(): void {
    if (this.guardando()) return;
    this.visible.set(false);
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

    const { empresa, rol, ...resto } = this.form.getRawValue();
    if (this.form.invalid || empresa === null || rol === null) {
      this.form.markAllAsTouched();
      this.enfocarPrimerInvalido();
      return;
    }

    this.guardando.set(true);
    this.form.disable();
    try {
      await this.submitHook()(aUserRequest({ ...resto, empresa, rol }));
      this.guardando.set(false);
      this.visible.set(false);
    } catch (error) {
      this.guardando.set(false);
      this.form.enable();
      this.mostrarErrorDeEnvio(error);
    }
  }

  /** Errores de campo del backend → debajo de su input; cualquier otro → alerta general. */
  private mostrarErrorDeEnvio(error: unknown): void {
    const porCampo = erroresDelServidor(error);
    const campos = ORDEN_CAMPOS.filter((c) => porCampo[c]);

    if (campos.length === 0) {
      const generico = this.editando() ? ERROR_GENERICO.edicion : ERROR_GENERICO.alta;
      this.errorGeneral.set(error instanceof Error && error.message ? error.message : generico);
      return;
    }

    // Después de `form.enable()` (que recalcula la validez). El error se limpia solo en cuanto el
    // usuario edita el campo, porque los validadores vuelven a correr.
    for (const campo of campos) {
      const control = this.form.controls[campo];
      control.setErrors({ servidor: porCampo[campo] });
      control.markAsTouched();
    }
    this.enfocar(campos[0]);
  }

  private alAbrir(): void {
    const activo = this.document.activeElement;
    this.disparador = activo instanceof HTMLElement ? activo : null;
    this.abierto = true;

    this.form.reset();
    const usuario = this.usuario();
    if (usuario) {
      this.form.setValue({
        nombres: usuario.firstName,
        apellidos: usuario.lastName,
        correo: usuario.email,
        empresa: usuario.companyId,
        rol: usuario.roleId,
      });
    }
    this.form.enable();
    this.guardando.set(false);
    this.errorGeneral.set(null);

    afterNextRender(() => this.enfocar('nombres'), { injector: this.injector });
  }

  private alCerrar(): void {
    if (!this.abierto) return;
    this.abierto = false;
    this.disparador?.focus();
    this.disparador = null;
  }

  private enfocarPrimerInvalido(): void {
    const campo = ORDEN_CAMPOS.find((c) => this.form.controls[c].invalid);
    if (campo) this.enfocar(campo);
  }

  private enfocar(campo: CampoRegistro): void {
    this.document.getElementById(this.idDe(campo))?.focus();
  }
}
