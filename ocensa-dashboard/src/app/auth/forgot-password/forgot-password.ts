import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PASSWORD_NOT_SET_CODE, USER_BLOCKED_CODE } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { correoValido } from '../../shared/validators/correo.validator';

/**
 * Vista pública "¿Olvidaste tu contraseña?" (`/recuperar-contrasena`), a la que lleva el enlace
 * del login. Pide el correo; el backend envía un enlace a `/restablecer-contrasena` (la vista
 * `SetPassword` en modo recuperación). Fuera del Shell; reutiliza el CSS de `set-password`.
 *
 * Un correo activo y uno no registrado reciben la misma respuesta, así que "Revisa tu correo" no
 * confirma que la cuenta exista. Una cuenta bloqueada o sin contraseña todavía sí recibe su propio
 * mensaje (alerta sobre el botón), porque a esas no les llegaría ningún enlace.
 */
@Component({
  selector: 'app-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrls: ['../set-password/set-password.css', './forgot-password.css'],
})
export class ForgotPassword {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = this.fb.group({
    // Si el login ya traía un correo escrito, se precarga.
    email: [correoDelLogin(this.router), [Validators.required, correoValido]],
  });

  protected readonly enviando = signal(false);
  protected readonly errorGeneral = signal<string | null>(null);
  /** Correo al que se pidió el enlace. Con valor, la vista pasa a "Revisa tu correo". */
  protected readonly enviadoA = signal<string | null>(null);

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = this.form.controls.email.value.trim();
    this.errorGeneral.set(null);
    this.enviando.set(true);

    this.authService
      .forgotPassword({ email })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.enviadoA.set(email);
        },
        error: (error: unknown) => {
          this.enviando.set(false);
          this.errorGeneral.set(mensajeDeError(error));
        },
      });
  }
}

/** El login pasa lo que el usuario escribió en `state.email` de la navegación. */
function correoDelLogin(router: Router): string {
  const email: unknown = router.currentNavigation()?.extras.state?.['email'];
  return typeof email === 'string' ? email : '';
}

function mensajeDeError(error: unknown): string {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  const code: unknown = error instanceof HttpErrorResponse ? error.error?.code : undefined;
  if (status === 403 && code === USER_BLOCKED_CODE) {
    return (
      'No se puede recuperar la contraseña porque tu usuario se encuentra bloqueado. ' +
      'Comunícate con el administrador de la plataforma.'
    );
  }
  if (status === 409 && code === PASSWORD_NOT_SET_CODE) {
    return (
      'Tu usuario aún no ha terminado el proceso de creación, así que todavía no tiene una ' +
      'contraseña que recuperar. Solicita al administrador el enlace para crear tu contraseña.'
    );
  }
  if (status === 400) return 'Escribe un correo válido (usuario@empresa.com).';
  if (status === 429) return 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';
  return 'No se pudo enviar la solicitud. Revisa tu conexión e inténtalo de nuevo.';
}
