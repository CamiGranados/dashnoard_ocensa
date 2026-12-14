import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { SessionService } from '../../core/services/session.service';
import { Topbar } from './topbar';

describe('Topbar', () => {
  let session: SessionService;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Topbar);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({ imports: [Topbar] }).compileComponents();
    session = TestBed.inject(SessionService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  it('muestra el correo de la sesión, ajustes y salir, sin notificaciones', async () => {
    session.iniciar('ana.perez@empresa.com');
    const el = await render();

    expect(el.querySelector('.topbar__badge')?.textContent?.trim()).toBe('ana.perez@empresa.com');
    expect(el.querySelector('[aria-label="Configuración"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Cerrar sesión"]')).not.toBeNull();
    expect(el.querySelector('.pi-bell')).toBeNull();
  });

  it('sin sesión no muestra el badge del usuario', async () => {
    const el = await render();
    expect(el.querySelector('.topbar__badge')).toBeNull();
  });

  it('cerrar sesión borra la sesión y vuelve al login', async () => {
    session.iniciar('ana.perez@empresa.com');
    const el = await render();

    el.querySelector<HTMLButtonElement>('[aria-label="Cerrar sesión"]')!.click();

    expect(session.correo()).toBeNull();
    expect(new SessionService().correo()).toBeNull(); // tampoco queda en sessionStorage
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
