import { formatDateOnly, parseDateOnly } from './fecha';

describe('fecha utils', () => {
  describe('formatDateOnly', () => {
    it('conserva una cadena YYYY-MM-DD sin modificarla', () => {
      expect(formatDateOnly('2026-07-15')).toBe('2026-07-15');
    });

    it('extrae YYYY-MM-DD de una cadena ISO con hora', () => {
      expect(formatDateOnly('2026-07-15T23:59:59.000Z')).toBe('2026-07-15');
    });

    it('formatea un Date local con ceros iniciales en mes y día', () => {
      expect(formatDateOnly(new Date(2026, 0, 5))).toBe('2026-01-05');
    });

    it('no desplaza el día en un Date local cercano a medianoche', () => {
      expect(formatDateOnly(new Date(2026, 6, 15, 23, 30, 0))).toBe('2026-07-15');
      expect(formatDateOnly(new Date(2026, 6, 15, 0, 15, 0))).toBe('2026-07-15');
    });
  });

  describe('parseDateOnly', () => {
    it('no corre un día una fecha YYYY-MM-DD en zona horaria UTC-5 y la deja a medianoche local', () => {
      const parsedYearStart = parseDateOnly('2026-01-01');
      expect(parsedYearStart.getFullYear()).toBe(2026);
      expect(parsedYearStart.getMonth()).toBe(0);
      expect(parsedYearStart.getDate()).toBe(1);
      expect(parsedYearStart.getHours()).toBe(0);
      expect(parsedYearStart.getMinutes()).toBe(0);
      expect(parsedYearStart.getSeconds()).toBe(0);
      expect(formatDateOnly(parsedYearStart)).toBe('2026-01-01');

      const parsedLeapCheck = parseDateOnly('2026-03-01');
      expect(parsedLeapCheck.getFullYear()).toBe(2026);
      expect(parsedLeapCheck.getMonth()).toBe(2);
      expect(parsedLeapCheck.getDate()).toBe(1);
      expect(formatDateOnly(parsedLeapCheck)).toBe('2026-03-01');
    });

    it('devuelve la misma instancia si ya recibe un Date', () => {
      const input = new Date(2026, 4, 20, 14, 0, 0);
      expect(parseDateOnly(input)).toBe(input);
    });

    it('toma solo la parte YYYY-MM-DD de una cadena ISO completa', () => {
      const parsed = parseDateOnly('2026-08-10T23:45:00.000Z');
      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(7);
      expect(parsed.getDate()).toBe(10);
    });

    it('usa new Date cuando recibe una cadena fuera de formato YYYY-MM-DD', () => {
      const invalid = parseDateOnly('fecha-invalida');
      expect(Number.isNaN(invalid.getTime())).toBeTrue();
    });
  });
});
