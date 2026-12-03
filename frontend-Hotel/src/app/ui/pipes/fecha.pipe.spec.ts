import { FechaCortaPipe, FechaLargaPipe } from './fecha.pipe';

describe('Pipes de fecha en español', () => {
  const fechaCorta = new FechaCortaPipe();
  const fechaLarga = new FechaLargaPipe();

  it('formatea YYYY-MM-DD en formato corto y largo', () => {
    expect(fechaCorta.transform('2026-12-04')).toBe('04 dic 2026');
    expect(fechaLarga.transform('2026-12-04')).toBe('Viernes 4 de diciembre de 2026');
    expect(fechaCorta.transform('2026-01-09')).toBe('09 ene 2026');
  });

  it('mantiene el día exacto para fechas DATEONLY y medianoche en UTC-5 sin correr de día', () => {
    expect(fechaCorta.transform('2026-12-04T00:00:00.000Z')).toBe('04 dic 2026');
    expect(fechaCorta.transform('2026-12-04T00:00:00-05:00')).toBe('04 dic 2026');
    expect(fechaLarga.transform('2026-12-04T00:00:00-05:00')).toBe('Viernes 4 de diciembre de 2026');

    const medianocheUtc5 = new Date('2026-12-04T05:00:00.000Z');
    expect(fechaCorta.transform(medianocheUtc5)).toBe('04 dic 2026');
  });

  it('devuelve cadena vacía cuando la fecha está ausente o es inválida', () => {
    expect(fechaCorta.transform(null)).toBe('');
    expect(fechaLarga.transform(undefined)).toBe('');
    expect(fechaCorta.transform('')).toBe('');
    expect(fechaLarga.transform('fecha-invalida')).toBe('');
  });
});
