import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formatea montos en pesos colombianos (COP) al estilo de la maqueta: `$ 240.000`,
 * omitiendo los decimales cuando son cero.
 */
@Pipe({
  name: 'dinero',
  standalone: true
})
export class DineroPipe implements PipeTransform {
  transform(valor: number | string | null | undefined): string {
    if (valor === null || valor === undefined || valor === '') {
      return '';
    }

    const numero = typeof valor === 'string' ? Number(valor) : valor;
    if (!Number.isFinite(numero)) {
      return '';
    }

    const absoluto = Math.abs(numero);
    const centavos = Math.round(absoluto * 100) % 100;
    const tieneDecimales = centavos !== 0;

    const formateado = new Intl.NumberFormat('es-CO', {
      minimumFractionDigits: tieneDecimales ? 2 : 0,
      maximumFractionDigits: 2
    }).format(absoluto);

    // Espacio de no separación (U+00A0) entre el signo y el número para evitar saltos de línea.
    return numero < 0 ? `- $\u00A0${formateado}` : `$\u00A0${formateado}`;
  }
}
