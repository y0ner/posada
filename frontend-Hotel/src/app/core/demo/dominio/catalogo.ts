export interface RangoTemporada {
  start_date: string;
  end_date: string;
}

export interface TemporadaExistente extends RangoTemporada {
  id: number;
  name?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

/** Comprueba si dos temporadas con fechas inclusivas (YYYY-MM-DD) se solapan. */
export function temporadasSeSolapan(a: RangoTemporada, b: RangoTemporada): boolean {
  return a.start_date <= b.end_date && a.end_date >= b.start_date;
}

/** Busca la primera temporada activa existente que se solapa con la nueva. */
export function buscarSolape<T extends TemporadaExistente>(
  nueva: RangoTemporada,
  existentes: readonly T[],
  excluirId?: number,
): T | undefined {
  return existentes.find(
    (temporada) =>
      temporada.id !== excluirId &&
      temporada.status !== 'INACTIVE' &&
      temporadasSeSolapan(nueva, temporada),
  );
}
