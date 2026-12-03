/**
 * Formatea una fecha a YYYY-MM-DD (DATEONLY) usando la fecha local sin desplazamiento UTC.
 */
export function formatDateOnly(value: string | Date): string {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Convierte una cadena YYYY-MM-DD o Date a Date local a medianoche.
 */
export function parseDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return value;
  }
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) {
    return new Date(value);
  }
  return new Date(year, month - 1, day);
}
