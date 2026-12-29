import { VariableSignificance } from '../../../../../core/models/variable-selection.model';
import { formatDifference, formatPValue, selectionHeadline } from './variable-selection-text';

function variable(label: string, pValue: number | null): VariableSignificance {
  return {
    variable: label,
    label,
    controlledCount: 10,
    notControlledCount: 10,
    controlledMean: 1,
    notControlledMean: 2,
    difference: -1,
    uStatistic: pValue === null ? null : 50,
    pValue,
    significant: pValue === null ? null : pValue < 0.05,
  };
}

describe('variable-selection-text', () => {
  it('formatea el p con 4 decimales y acota los muy pequeños', () => {
    expect(formatPValue(0.0375)).toBe('0,0375');
    expect(formatPValue(0.00002)).toBe('< 0,0001');
    expect(formatPValue(null)).toBe('—');
  });

  it('muestra la diferencia con signo, salvo si redondea a cero', () => {
    expect(formatDifference(2.74)).toBe('+2,74');
    expect(formatDifference(-21.08)).toBe('−21,08');
    expect(formatDifference(-0.001)).toBe('0,00');
    expect(formatDifference(null)).toBe('—');
  });

  it('resume cuántas variables son significativas y cuál va primero', () => {
    expect(
      selectionHeadline([variable('H2S (mg/L)', 0.01), variable('pH', 0.03), variable('BSW (%)', 0.4)]),
    ).toBe('2 de 3 variables muestran una diferencia significativa; la de mayor evidencia es H₂S (mg/L).');
    expect(selectionHeadline([variable('pH', 0.03), variable('BSW (%)', 0.4)])).toBe(
      '1 de 2 variables muestra una diferencia significativa: pH.',
    );
  });

  it('dice explícitamente cuando ninguna es significativa o no se pudo evaluar', () => {
    expect(selectionHeadline([variable('pH', 0.07)])).toContain('Ninguna variable');
    expect(selectionHeadline([variable('pH', null)])).toContain('No hay datos suficientes');
  });
});
