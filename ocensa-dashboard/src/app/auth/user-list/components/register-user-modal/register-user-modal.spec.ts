import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { Mock } from 'vitest';

import { UserRequest } from '../../../../core/models/user.model';
import { RegisterUserModal } from './register-user-modal';
import {
  OpcionSelect,
  aUserRequest,
  erroresDelServidor,
  mensajeDeError,
  textoRequerido,
} from './register-user-modal.config';

const ROLES: OpcionSelect[] = [
  { value: 1, label: 'Admin' },
  { value: 3, label: 'Solo lectura' },
];

const EMPRESAS: OpcionSelect[] = [
  { value: 7, label: 'Ocensa' },
  { value: 9, label: 'Corrosión CIC' },
];

/** 409 tal como lo devuelve `UsersController` cuando el correo ya existe. */
function conflictoCorreo(): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 409,
    statusText: 'Conflict',
    error: {
      status: 409,
      title: 'El correo ya está registrado.',
      errors: { Email: ['Ya existe un usuario con este correo.'] },
    },
  });
}

/** Deja correr las microtareas (la promesa de `submitHook`) y vuelve a pintar. */
async function flush(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('RegisterUserModal', () => {
  let fixture: ComponentFixture<RegisterUserModal>;
  let host: HTMLElement;
  let hook: Mock<(usuario: UserRequest) => Promise<unknown>>;

  const campo = <T extends HTMLElement>(nombre: string) =>
    host.querySelector<T>(`[id$="-${nombre}"]`)!;
  const errores = () =>
    Array.from(host.querySelectorAll('.register-modal__error')).map((e) => e.textContent!.trim());

  function escribir(nombre: string, valor: string): void {
    const el = campo<HTMLInputElement>(nombre);
    el.value = valor;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('blur'));
  }

  function elegir(nombre: string, etiqueta: string): void {
    const select = campo<HTMLSelectElement>(nombre);
    select.selectedIndex = Array.from(select.options).findIndex(
      (o) => o.textContent!.trim() === etiqueta,
    );
    select.dispatchEvent(new Event('change'));
    select.dispatchEvent(new Event('blur'));
  }

  function llenarValido(): void {
    escribir('nombres', '  Ana   María ');
    escribir('apellidos', 'Duarte Gómez');
    escribir('correo', '  Ana.Duarte@Ocensa.com.co ');
    elegir('empresa', 'Ocensa');
    elegir('rol', 'Admin');
  }

  async function enviar(): Promise<void> {
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function abrir(): Promise<void> {
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RegisterUserModal] }).compileComponents();
    fixture = TestBed.createComponent(RegisterUserModal);
    host = fixture.nativeElement;
    hook = vi.fn().mockResolvedValue(undefined);
    fixture.componentRef.setInput('roles', ROLES);
    fixture.componentRef.setInput('empresas', EMPRESAS);
    fixture.componentRef.setInput('submitHook', hook);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('cerrado no pinta nada', () => {
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it('abierto es un diálogo accesible titulado por su h2', async () => {
    await abrir();
    const dialogo = host.querySelector('[role="dialog"]')!;
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    const titulo = host.querySelector(`#${dialogo.getAttribute('aria-labelledby')}`);
    expect(titulo?.textContent).toContain('Registrar Nuevo Usuario');
    // Cada campo tiene su label asociado
    for (const nombre of ['nombres', 'apellidos', 'correo', 'empresa', 'rol']) {
      expect(host.querySelector(`label[for="${campo(nombre).id}"]`)).toBeTruthy();
    }
  });

  it('"Empresa" y "Rol" son selects con las opciones recibidas', async () => {
    await abrir();
    const etiquetas = (nombre: string) =>
      Array.from(campo<HTMLSelectElement>(nombre).options).map((o) => o.textContent!.trim());
    expect(campo('empresa').tagName).toBe('SELECT');
    expect(etiquetas('empresa')).toEqual(['Seleccione una empresa', 'Ocensa', 'Corrosión CIC']);
    expect(etiquetas('rol')).toEqual(['Seleccione un rol', 'Admin', 'Solo lectura']);
  });

  it('no muestra errores antes de tocar; al enviar vacío los muestra y no llama al hook', async () => {
    await abrir();
    expect(errores()).toEqual([]);

    await enviar();
    expect(errores()).toEqual([
      'Este campo es obligatorio.',
      'Este campo es obligatorio.',
      'Este campo es obligatorio.',
      'Seleccione una empresa.',
      'Seleccione un rol.',
    ]);
    expect(campo('nombres').getAttribute('aria-describedby')).toBe(`${campo('nombres').id}-error`);
    expect(hook).not.toHaveBeenCalled();
  });

  it('valida formato de correo y longitud máxima al salir del campo', async () => {
    await abrir();
    escribir('correo', 'no-es-correo');
    escribir('nombres', 'a'.repeat(101));
    fixture.detectChanges();
    expect(errores()).toEqual([
      'Máximo 100 caracteres.',
      'Ingrese un correo válido (usuario@empresa.com).',
    ]);
    expect(campo('correo').getAttribute('aria-invalid')).toBe('true');
  });

  it('normaliza, envía el DTO del backend y se cierra cuando el hook resuelve', async () => {
    await abrir();
    llenarValido();
    await enviar();
    expect(hook).toHaveBeenCalledWith({
      firstName: 'Ana María',
      lastName: 'Duarte Gómez',
      email: 'ana.duarte@ocensa.com.co',
      companyId: 7,
      roleId: 1,
    });

    await flush(fixture);
    expect(fixture.componentInstance.visible()).toBe(false);
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it('mientras guarda deshabilita el formulario y muestra "Guardando…"', async () => {
    hook.mockReturnValue(new Promise(() => {}));
    await abrir();
    llenarValido();
    await enviar();

    const primario = host.querySelector<HTMLButtonElement>('.register-modal__btn--primary')!;
    expect(primario.disabled).toBe(true);
    expect(primario.textContent).toContain('Guardando…');
    expect(campo<HTMLInputElement>('nombres').disabled).toBe(true);

    // Esc no cierra mientras guarda
    host.querySelector('[role="dialog"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    );
    expect(fixture.componentInstance.visible()).toBe(true);
  });

  it('un 409 de correo duplicado se muestra debajo de "Correo" y se limpia al editarlo', async () => {
    hook.mockRejectedValue(conflictoCorreo());
    await abrir();
    llenarValido();
    await enviar();
    await flush(fixture);

    expect(errores()).toEqual(['Ya existe un usuario con este correo.']);
    expect(campo('correo').getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(campo<HTMLInputElement>('nombres').disabled).toBe(false);

    escribir('correo', 'otra@ocensa.com.co');
    fixture.detectChanges();
    expect(errores()).toEqual([]);
  });

  it('si el hook rechaza sin errores de campo, muestra el error general y sigue abierto', async () => {
    hook.mockRejectedValue(new Error('Servicio no disponible.'));
    await abrir();
    llenarValido();
    await enviar();
    await flush(fixture);

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Servicio no disponible.');
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(campo<HTMLInputElement>('nombres').disabled).toBe(false);
  });

  it('Esc cierra el modal', async () => {
    await abrir();
    host.querySelector('[role="dialog"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    );
    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('con [usuario] es "Editar Usuario": precarga sus datos y envía lo editado', async () => {
    fixture.componentRef.setInput('usuario', {
      id: 5,
      firstName: 'Luis',
      lastName: 'Rojas',
      email: 'luis.rojas@ocensa.com.co',
      companyId: 9,
      companyName: 'Corrosión CIC',
      roleId: 3,
      roleName: 'Solo lectura',
      isActive: true,
      hasPassword: true,
      lastAccessAt: null,
      createdAt: '2026-11-30T15:00:00Z',
      updatedAt: null,
      createdBy: null,
    });
    await abrir();

    expect(host.querySelector('h2')?.textContent).toContain('Editar Usuario');
    expect(campo<HTMLInputElement>('nombres').value).toBe('Luis');
    expect(campo<HTMLInputElement>('correo').value).toBe('luis.rojas@ocensa.com.co');
    expect(campo<HTMLSelectElement>('empresa').selectedOptions[0].textContent!.trim()).toBe(
      'Corrosión CIC',
    );
    expect(campo<HTMLSelectElement>('rol').selectedOptions[0].textContent!.trim()).toBe(
      'Solo lectura',
    );
    expect(host.querySelector('.register-modal__btn--primary')?.textContent).toContain(
      'Guardar Cambios',
    );

    escribir('apellidos', 'Rojas Díaz');
    elegir('rol', 'Admin');
    await enviar();
    expect(hook).toHaveBeenCalledWith({
      firstName: 'Luis',
      lastName: 'Rojas Díaz',
      email: 'luis.rojas@ocensa.com.co',
      companyId: 9,
      roleId: 1,
    });
  });
});

describe('reglas del registro', () => {
  it('textoRequerido trata los espacios como vacío', () => {
    expect(new FormControl('   ', textoRequerido).errors).toEqual({ required: true });
    expect(new FormControl('Ana', textoRequerido).errors).toBeNull();
  });

  it('mensajeDeError prioriza el mensaje del servidor', () => {
    expect(mensajeDeError('correo', { servidor: 'Ya existe.' })).toBe('Ya existe.');
    expect(mensajeDeError('rol', { required: true })).toBe('Seleccione un rol.');
    const largo = new FormControl('a'.repeat(151), Validators.maxLength(150)).errors!;
    expect(mensajeDeError('correo', largo)).toBe('Máximo 150 caracteres.');
  });

  it('aUserRequest recorta, colapsa espacios y pone el correo en minúsculas', () => {
    expect(
      aUserRequest({
        nombres: ' Ana ',
        apellidos: 'Duarte  Gómez',
        correo: ' ANA@X.CO ',
        empresa: 7,
        rol: 2,
      }),
    ).toEqual({
      firstName: 'Ana',
      lastName: 'Duarte Gómez',
      email: 'ana@x.co',
      companyId: 7,
      roleId: 2,
    });
  });

  it('erroresDelServidor mapea las propiedades del DTO C# a los campos del formulario', () => {
    expect(erroresDelServidor(conflictoCorreo())).toEqual({
      correo: 'Ya existe un usuario con este correo.',
    });
    const validacion = new HttpErrorResponse({
      status: 400,
      error: { errors: { FirstName: ['Obligatorio.'], CompanyId: ['No existe.'], Otro: ['x'] } },
    });
    expect(erroresDelServidor(validacion)).toEqual({ nombres: 'Obligatorio.', empresa: 'No existe.' });
    expect(erroresDelServidor(new HttpErrorResponse({ status: 500 }))).toEqual({});
    expect(erroresDelServidor(new Error('x'))).toEqual({});
  });
});
