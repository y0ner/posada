import { DineroPipe } from './dinero.pipe';

describe('DineroPipe', () => {
  const pipe = new DineroPipe();

  it('formatea montos en COP sin decimales cuando son cero', () => {
    expect(pipe.transform(240000)).toBe('$ 240.000');
    expect(pipe.transform(240000.0)).toBe('$ 240.000');
    expect(pipe.transform(18640000)).toBe('$ 18.640.000');
    expect(pipe.transform(0)).toBe('$ 0');
  });

  it('conserva dos decimales cuando existen centavos distintos de cero', () => {
    expect(pipe.transform(1500.5)).toBe('$ 1.500,50');
  });

  it('formatea montos negativos y cadenas numéricas', () => {
    expect(pipe.transform(-186000)).toBe('- $ 186.000');
    expect(pipe.transform('320000')).toBe('$ 320.000');
  });

  it('devuelve cadena vacía para valores nulos o inválidos', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform('no-es-numero')).toBe('');
  });
});
