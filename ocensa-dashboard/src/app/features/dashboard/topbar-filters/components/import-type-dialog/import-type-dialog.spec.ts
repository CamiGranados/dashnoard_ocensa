import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ImportType } from '../../../../../core/models/file-processing.model';
import { ImportTypeDialog } from './import-type-dialog';

describe('ImportTypeDialog', () => {
  let component: ImportTypeDialog;
  let fixture: ComponentFixture<ImportTypeDialog>;

  // p-dialog puede montarse fuera del host: se busca en todo el documento.
  const radios = () => Array.from(document.querySelectorAll<HTMLInputElement>('.import-type__radio'));
  const continuar = () =>
    document.querySelector<HTMLButtonElement>('.import-type__footer .btn-solid')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImportTypeDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportTypeDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
  });

  it('muestra las dos opciones y no deja continuar sin elegir', () => {
    expect(radios().length).toBe(2);
    expect(continuar().disabled).toBe(true);
  });

  it('emite el tipo elegido y se cierra', async () => {
    const emitidos: ImportType[] = [];
    component.selected.subscribe((tipo) => emitidos.push(tipo));

    radios()[0].click();
    await fixture.whenStable();
    expect(continuar().disabled).toBe(false);

    continuar().click();
    await fixture.whenStable();

    expect(emitidos).toEqual(['nuevos']);
    expect(component.visible()).toBe(false);
  });
});
