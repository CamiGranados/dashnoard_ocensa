import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';

/** Espacio que el menú lateral le quita al contenido. */
export type ModoMenu = 'completo' | 'compacto' | 'oculto';

/** Clave en localStorage: el usuario comprimió el menú en escritorio. */
const MENU_KEY = 'cic.menu-comprimido';
/** Celular: el menú no ocupa espacio y se abre encima del contenido. */
const MOVIL = '(max-width: 767.98px)';
/** Celular o tableta: el menú sale comprimido y, al abrirlo, va encima del contenido. */
const PEQUENA = '(max-width: 1023.98px)';

/**
 * Estado del menú lateral, compartido por `sidebar` (lo pinta), `topbar` (botón ☰) y `shell`
 * (margen del contenido). En pantallas pequeñas siempre arranca cerrado; en escritorio recuerda
 * lo último que eligió el usuario.
 */
@Injectable({ providedIn: 'root' })
export class LayoutStateService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly movil = this.consulta(MOVIL);
  private readonly pequena = this.consulta(PEQUENA);
  private readonly comprimido = signal(leerComprimido());
  private readonly abierto = signal(false);

  readonly modo = computed<ModoMenu>(() => {
    if (this.movil()) return 'oculto';
    return this.pequena() || this.comprimido() ? 'compacto' : 'completo';
  });
  /** Menú abierto encima del contenido, con fondo oscuro (solo pantallas pequeñas). */
  readonly superpuesto = computed(() => this.pequena() && this.abierto());
  /** Se ven los nombres de las secciones, no solo los íconos. */
  readonly expandido = computed(() => this.modo() === 'completo' || this.superpuesto());

  alternar(): void {
    if (this.pequena()) {
      this.abierto.update((v) => !v);
      return;
    }
    this.comprimido.update((v) => !v);
    try {
      localStorage.setItem(MENU_KEY, String(this.comprimido()));
    } catch {
      // Sin almacenamiento disponible: la preferencia dura lo que dure la página.
    }
  }

  /** Cierra el menú superpuesto; en escritorio no cambia nada. */
  cerrar(): void {
    this.abierto.set(false);
  }

  private consulta(query: string): Signal<boolean> {
    // jsdom (tests) no implementa matchMedia, o lo simula a medias: se asume escritorio.
    const media = globalThis.matchMedia?.(query);
    const coincide = signal(media?.matches ?? false);
    if (media?.addEventListener) {
      const alCambiar = (e: MediaQueryListEvent) => {
        coincide.set(e.matches);
        this.abierto.set(false);
      };
      media.addEventListener('change', alCambiar);
      this.destroyRef.onDestroy(() => media.removeEventListener('change', alCambiar));
    }
    return coincide.asReadonly();
  }
}

function leerComprimido(): boolean {
  try {
    return localStorage.getItem(MENU_KEY) === 'true';
  } catch {
    return false;
  }
}
