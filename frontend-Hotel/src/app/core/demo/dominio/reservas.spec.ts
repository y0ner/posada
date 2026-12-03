import { temporadasSeSolapan } from './catalogo';
import { PERMISOS, puedeAcceder } from './permisos';
import {
  calcularMontos,
  cotizar,
  nochesEntre,
  precioDeNoche,
  puedeTransicionar,
  redondear,
  seSolapan,
} from './reservas';
import { crearSemillaMini } from '../pruebas/semilla-mini';

describe('Dominio demo', () => {
  it('calcula noches entre fechas sin incluir la salida y cotiza cruzando dos temporadas', () => {
    const semilla = crearSemillaMini();
    const noches = nochesEntre('2026-12-14', '2026-12-16');
    expect(noches).toEqual(['2026-12-14', '2026-12-15']);

    const resultado = cotizar(
      '2026-12-14',
      '2026-12-16',
      { basePrice: 240000, roomtypeId: 2 },
      semilla.tables.seasons,
      semilla.tables.rates,
    );

    expect(resultado.nights).toBe(2);
    expect(resultado.breakdown).toEqual([
      { date: '2026-12-14', amount: 240000, season_id: 1, rate_id: 1 },
      { date: '2026-12-15', amount: 312000, season_id: 2, rate_id: 2 },
    ]);
    expect(resultado.room_amount).toBe(552000);
  });

  it('usa base_price por multiplicador cuando no existe tarifa para el tipo de habitacion', () => {
    const semilla = crearSemillaMini();
    const noche = precioDeNoche(
      '2026-12-15',
      { basePrice: 180000, roomtypeId: 1 },
      semilla.tables.seasons,
      semilla.tables.rates,
    );
    expect(noche).toEqual({
      date: '2026-12-15',
      amount: 234000,
      season_id: 2,
      rate_id: null,
    });
  });

  it('permite salida igual a llegada en reservas pero detecta solape inclusivo en temporadas', () => {
    expect(
      seSolapan(
        { start_date: '2026-12-04', end_date: '2026-12-06' },
        { start_date: '2026-12-06', end_date: '2026-12-08' },
      ),
    ).toBe(false);
    expect(
      seSolapan(
        { start_date: '2026-12-04', end_date: '2026-12-07' },
        { start_date: '2026-12-06', end_date: '2026-12-08' },
      ),
    ).toBe(true);

    expect(
      temporadasSeSolapan(
        { start_date: '2026-12-01', end_date: '2026-12-14' },
        { start_date: '2026-12-14', end_date: '2026-12-20' },
      ),
    ).toBe(true);
    expect(
      temporadasSeSolapan(
        { start_date: '2026-12-01', end_date: '2026-12-14' },
        { start_date: '2026-12-15', end_date: '2026-12-20' },
      ),
    ).toBe(false);
  });

  it('calcula montos, redondeo y transiciones de reserva igual que el servidor', () => {
    expect(redondear(1.005)).toBe(1.01);
    expect(
      calcularMontos(
        500000,
        [{ quantity: 2, unit_price: 25000, status: 'ACTIVE' }],
        [
          { amount: 200000, status: 'ACTIVE' },
          { amount: 350000, status: 'CANCELLED' },
        ],
      ),
    ).toEqual({
      services_amount: 50000,
      total_amount: 550000,
      paid_amount: 200000,
      balance: 350000,
      payment_status: 'PARTIAL',
    });

    expect(puedeTransicionar('PENDING', 'CONFIRMED')).toBe(true);
    expect(puedeTransicionar('CHECKED_IN', 'CHECKED_OUT')).toBe(true);
    expect(puedeTransicionar('PENDING', 'CHECKED_OUT')).toBe(false);
    expect(puedeTransicionar('CANCELLED', 'CONFIRMED')).toBe(false);
  });

  it('verifica permisos por rol incluyendo el tablero del dia', () => {
    expect(PERMISOS['GET /api/dashboard']).toEqual(['admin', 'recepcion']);
    expect(puedeAcceder(['admin'], 'POST', '/api/hotels')).toBe(true);
    expect(puedeAcceder(['recepcion'], 'POST', '/api/hotels')).toBe(false);
    expect(puedeAcceder(['recepcion'], 'GET', '/api/dashboard')).toBe(true);
  });
});
