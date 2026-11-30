import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Invitation } from '../../core/models/auth.model';
import { AuthService, esInvitacionInvalida } from '../../core/services/auth.service';
import {
  EstadoVista,
  PASSWORD_MAX,
  REQUISITOS,
  contrasenasCoinciden,
  fortalezaDe,
  mensajeErrorGuardado,
  requisitosContrasena,
} from './set-password.config';

/**
 * Vista pública "Crear tu contraseña" (`/crear-contrasena?token=...`), a la que llega el usuario
 * desde el correo de invitación. Fuera del Shell, como el login.
 *
 * El token se lee una vez y se quita de la URL (`replaceUrl`) para que no quede en el historial
 * ni en la barra de direcciones; si el usuario recarga la página, el enlace ya no sirve desde
 * aquí y debe volver a abrir el del correo.
 */
@Component({
  selector: 'app-set-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './set-password.html',
  styleUrl: './set-password.css',
})
export class SetPassword {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private token = this.route.snapshot.queryParamMap.get('token') ?? '';

  protected readonly estado = signal<EstadoVista>('loading');
  protected readonly invitacion = signal<Invitation | null>(null);
  protected readonly enviando = signal(false);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly mostrarContrasena = signal(false);

  protected readonly requisitos = REQUISITOS;
  protected readonly segmentos = [1, 2, 3, 4] as const;

  protected readonly form = this.fb.group(
    {
      password: [
        '',
        [Validators.required, Validators.maxLength(PASSWORD_MAX), requisitosContrasena],
      ],
      confirmPassword: ['', Validators.required],
    },
    { validators: contrasenasCoinciden },
  );

  private readonly password = toSignal(this.form.controls.password.valueChanges, {
    initialValue: '',
  });
  protected readonly fortaleza = computed(() => fortalezaDe(this.password()));
  protected readonly cumplidos = computed(() => {
    const valor = this.password();
    return new Set(REQUISITOS.filter((r) => r.cumple(valor)).map((r) => r.clave));
  });

  constructor() {
    if (this.token) {
      // Tras el primer render (la navegación inicial ya terminó): quita ?token= sin dejar rastro
      // en el historial.
      afterNextRender(() => {
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: {},
          replaceUrl: true,
        });
      });
    }
    this.cargarInvitacion();
  }

  protected cargarInvitacion(): void {
    if (!this.token) {
      this.estado.set('expired');
      return;
    }

    this.estado.set('loading');
    this.authService
      .getInvitation(this.token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (invitacion) => {
          this.invitacion.set(invitacion);
          this.estado.set('form');
        },
        error: (error) => this.estado.set(esInvitacionInvalida(error) ? 'expired' : 'error'),
      });
  }

  protected alternarVisibilidad(): void {
    this.mostrarContrasena.update((visible) => !visible);
  }

  protected guardar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorGeneral.set(null);
    this.enviando.set(true);
    const { password, confirmPassword } = this.form.getRawValue();

    this.authService
      .setPassword({ token: this.token, password, confirmPassword })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.token = '';
          this.form.reset();
          this.estado.set('success');
        },
        error: (error) => {
          this.enviando.set(false);
          if (esInvitacionInvalida(error)) {
            this.estado.set('expired');
            return;
          }
          this.errorGeneral.set(mensajeErrorGuardado(error));
        },
      });
  }
}
