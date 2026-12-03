import { Pipe, PipeTransform } from '@angular/core';
import { parseDateOnly } from '../../core/utils/fecha';

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic'
] as const;

const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
] as const;

const DIAS_SEMANA = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado'
] as const;

function normalizarFecha(valor: string | Date | null | undefined): Date | null {
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  const fecha = parseDateOnly(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Formatea una fecha `YYYY-MM-DD` o `Date` en formato corto español (`04 dic 2026`)
 * sin desplazamiento de día en zonas horarias negativas como UTC-5.
 */
@Pipe({
  name: 'fechaCorta',
  standalone: true
})
export class FechaCortaPipe implements PipeTransform {
  transform(valor: string | Date | null | undefined): string {
    const fecha = normalizarFecha(valor);
    if (!fecha) {
      return '';
    }
    const dia = String(fecha.getDate()).padStart(2, '0');
    const mes = MESES_CORTOS[fecha.getMonth()];
    const anio = fecha.getFullYear();
    return `${dia} ${mes} ${anio}`;
  }
}

/**
 * Formatea una fecha `YYYY-MM-DD` o `Date` en formato largo español (`Viernes 4 de diciembre de 2026`)
 * sin desplazamiento de día en zonas horarias negativas como UTC-5.
 */
@Pipe({
  name: 'fechaLarga',
  standalone: true
})
export class FechaLargaPipe implements PipeTransform {
  transform(valor: string | Date | null | undefined): string {
    const fecha = normalizarFecha(valor);
    if (!fecha) {
      return '';
    }
    const diaSemana = DIAS_SEMANA[fecha.getDay()];
    const dia = fecha.getDate();
    const mes = MESES_LARGOS[fecha.getMonth()];
    const anio = fecha.getFullYear();
    return `${diaSemana} ${dia} de ${mes} de ${anio}`;
  }
}
