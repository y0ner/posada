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

    return numero < 0 ? `- $ ${formateado}` : `$ ${formateado}`;
  }
}
