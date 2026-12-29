import { TestBed } from '@angular/core/testing';
import { LayoutStateService } from './layout-state.service';

describe('LayoutStateService', () => {
  const original = window.matchMedia;

  /** Simula el ancho de la ventana: responde a las consultas `(max-width: Npx)` del servicio. */
  function crear(ancho: number): LayoutStateService {
    window.matchMedia = ((query: string) => ({
      matches: ancho <= Number(/max-width: ([\d.]+)px/.exec(query)![1]),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    TestBed.resetTestingModule();
    return TestBed.inject(LayoutStateService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    window.matchMedia = original;
    localStorage.clear();
  });

  it('en escritorio se comprime y recuerda la elección', () => {
    const layout = crear(1440);
    expect(layout.modo()).toBe('completo');
    layout.alternar();
    expect(layout.modo()).toBe('compacto');
    expect(layout.superpuesto()).toBe(false);
    expect(crear(1440).modo()).toBe('compacto');
  });

  it('en tableta arranca comprimido y se abre encima del contenido', () => {
    const layout = crear(800);
    expect(layout.expandido()).toBe(false);
    layout.alternar();
    expect(layout.modo()).toBe('compacto');
    expect(layout.superpuesto()).toBe(true);
    expect(layout.expandido()).toBe(true);
  });

  it('en celular arranca oculto y cerrar() lo vuelve a ocultar', () => {
    const layout = crear(360);
    expect(layout.modo()).toBe('oculto');
    layout.alternar();
    expect(layout.superpuesto()).toBe(true);
    layout.cerrar();
    expect(layout.superpuesto()).toBe(false);
  });
});
