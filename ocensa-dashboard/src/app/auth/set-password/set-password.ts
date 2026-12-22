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
import { Observable } from 'rxjs';
import { Invitation, PasswordReset, SetPasswordRequest } from '../../core/models/auth.model';
import {
  AuthService,
  esInvitacionInvalida,
  esRecuperacionInvalida,
} from '../../core/services/auth.service';
import {
  EstadoVista,
  ModoContrasena,
  PASSWORD_MAX,
  REQUISITOS,
  TEXTOS,
  contrasenasCoinciden,
  fortalezaDe,
  mensajeErrorGuardado,
  requisitosContrasena,
} from './set-password.config';

/** Lo que cambia entre los dos modos del lado del backend. */
interface EnlaceApi {
  validar(token: string): Observable<Invitation | PasswordReset>;
  /** `SetPasswordRequest` y `ResetPasswordRequest` tienen la misma forma. */
  guardar(datos: SetPasswordRequest): Observable<void>;
  esInvalido(error: unknown): boolean;
}

/**
 * Vista pública de contraseña, fuera del Shell como el login. Dos rutas la usan (`data.modo`):
 * - `/crear-contrasena?token=...`: correo de invitación ("Crea tu contraseña").
 * - `/restablecer-contrasena?token=...`: correo de "¿Olvidó su contraseña?" ("Restablece tu
 *   contraseña"). Mismo formulario; cambian los textos y los endpoints.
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

  private readonly modo: ModoContrasena =
    this.route.snapshot.data['modo'] === 'recuperacion' ? 'recuperacion' : 'invitacion';
  protected readonly textos = TEXTOS[this.modo];

  private readonly api: EnlaceApi =
    this.modo === 'recuperacion'
      ? {
          validar: (token) => this.authService.getPasswordReset(token),
          guardar: (datos) => this.authService.resetPassword(datos),
          esInvalido: esRecuperacionInvalida,
        }
      : {
          validar: (token) => this.authService.getInvitation(token),
          guardar: (datos) => this.authService.setPassword(datos),
          esInvalido: esInvitacionInvalida,
        };

  protected readonly estado = signal<EstadoVista>('loading');
  /** Nombre y correo del dueño del enlace (para saludar y mostrar el correo de solo lectura). */
  protected readonly cuenta = signal<Invitation | PasswordReset | null>(null);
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
    this.cargarEnlace();
  }

  protected cargarEnlace(): void {
    if (!this.token) {
      this.estado.set('expired');
      return;
    }

    this.estado.set('loading');
    this.api
      .validar(this.token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cuenta) => {
          this.cuenta.set(cuenta);
          this.estado.set('form');
        },
        error: (error) => this.estado.set(this.api.esInvalido(error) ? 'expired' : 'error'),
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

    this.api
      .guardar({ token: this.token, password, confirmPassword })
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
          if (this.api.esInvalido(error)) {
            this.estado.set('expired');
            return;
          }
          this.errorGeneral.set(mensajeErrorGuardado(error));
        },
      });
  }
}
