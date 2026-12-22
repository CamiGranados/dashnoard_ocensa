import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { USER_BLOCKED_CODE } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { SessionService } from '../../core/services/session.service';
import { correoValido } from '../../shared/validators/correo.validator';
import { ProcessFlow } from './components/process-flow/process-flow';

interface TerminalOption {
  readonly value: string;
  readonly label: string;
}

/** Catálogo provisional de estaciones del oleoducto. TODO: traerlo del backend cuando exista. */
const TERMINALS: readonly TerminalOption[] = [
  { value: 'covenas', label: 'Terminal Marítimo Coveñas (Sucre)' },
  { value: 'cusiana', label: 'Estación Cusiana (Casanare)' },
  { value: 'el-porvenir', label: 'Estación El Porvenir (Casanare)' },
  { value: 'miraflores', label: 'Estación Miraflores (Boyacá)' },
  { value: 'la-belleza', label: 'Estación La Belleza (Santander)' },
  { value: 'vasconia', label: 'Estación Vasconia (Boyacá)' },
  { value: 'caucasia', label: 'Estación Caucasia (Antioquia)' },
];

/** Pantalla a la que entra el usuario tras iniciar sesión (Vista Ejecutiva). */
const HOME_URL = '/overview';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ProcessFlow],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly terminals = TERMINALS;

  protected readonly showPassword = signal(false);
  protected readonly loading = signal(false);
  /** Mensaje del último intento fallido; se borra al volver a enviar. */
  protected readonly loginError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    terminal: [TERMINALS[0].value, Validators.required],
    // Cualquier dominio: hay usuarios de varias empresas. Mismo formato que el alta de usuarios.
    username: ['', [Validators.required, correoValido]],
    password: ['', Validators.required],
    rememberTerminal: [false],
  });

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  /** Lleva a "¿Olvidaste tu contraseña?" con el correo ya escrito (si hay), para no repetirlo. */
  protected irARecuperar(): void {
    const email = this.form.controls.username.value.trim();
    void this.router.navigate(['/recuperar-contrasena'], { state: email ? { email } : undefined });
  }

  protected submit(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    // La terminal y "Recordar sesión" son solo de la vista: el backend no los usa.
    const { username, password } = this.form.getRawValue();

    this.loading.set(true);
    this.loginError.set(null);
    this.auth
      .login({ email: username.trim(), password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sesion) => {
          this.session.iniciar(sesion);
          // Si la navegación sale bien el componente se destruye; si no, se reactiva el botón.
          void this.router.navigateByUrl(HOME_URL).finally(() => this.loading.set(false));
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.loginError.set(mensajeDeError(error));
        },
      });
  }
}

function mensajeDeError(error: unknown): string {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  if (status === 401) return 'Correo o contraseña incorrectos.';
  if (status === 403 && (error as HttpErrorResponse).error?.code === USER_BLOCKED_CODE) {
    return 'Su cuenta está bloqueada. Comuníquese con el administrador de la plataforma.';
  }
  if (status === 429) return 'Demasiados intentos. Espere un minuto e inténtelo de nuevo.';
  return 'No se pudo conectar con el servidor. Inténtelo de nuevo.';
}
