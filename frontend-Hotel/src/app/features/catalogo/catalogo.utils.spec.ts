import { HttpErrorResponse } from '@angular/common/http';
import { RateResponseI } from '../../models/Rate';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { SeasonResponseI } from '../../models/Season';
import {
  construirLineaTiempoTemporadas,
  construirMatrizTarifas,
  distribuirErrorServidor
} from './catalogo.utils';

describe('Utilidades de Catálogo', () => {
  describe('construirMatrizTarifas', () => {
    const temporadas: SeasonResponseI[] = [
      {
        id: 2,
        name: 'Alta',
        start_date: '2026-12-15',
        end_date: '2027-01-15',
        price_multiplier: 1.3,
        hotel_id: 1,
        status: 'ACTIVE'
      },
      {
        id: 1,
        name: 'Media',
        start_date: '2026-11-01',
        end_date: '2026-12-14',
        price_multiplier: 1,
        hotel_id: 1,
        status: 'ACTIVE'
      },
      {
        id: 3,
        name: 'Inactiva',
        start_date: '2027-02-01',
        end_date: '2027-02-28',
        price_multiplier: 2,
        hotel_id: 1,
        status: 'INACTIVE'
      }
    ];

    const tipos: RoomTypeResponseI[] = [
      {
        id: 1,
        name: 'Sencilla',
        description: 'Cómoda',
        max_people: 2,
        includes_breakfast: false,
        status: 'ACTIVE'
      },
      {
        id: 2,
        name: 'Doble',
        description: 'Amplia',
        max_people: 3,
        includes_breakfast: true,
        status: 'ACTIVE'
      },
      {
        id: 3,
        name: 'Suite',
        description: 'Sin habitaciones aún',
        max_people: 2,
        includes_breakfast: true,
        status: 'ACTIVE'
      }
    ];

    const habitaciones: RoomResponseI[] = [
      {
        id: 1,
        number: 101,
        floor: 1,
        capacity: 2,
        description: '',
        base_price: 180000,
        available: true,
        hotel_id: 1,
        roomtype_id: 1,
        status: 'ACTIVE'
      },
      {
        id: 2,
        number: 201,
        floor: 2,
        capacity: 3,
        description: '',
        base_price: 240000,
        available: true,
        hotel_id: 1,
        roomtype_id: 2,
        status: 'ACTIVE'
      },
      {
        id: 3,
        number: 202,
        floor: 2,
        capacity: 3,
        description: '',
        base_price: 260000,
        available: true,
        hotel_id: 1,
        roomtype_id: 2,
        status: 'ACTIVE'
      }
    ];

    const tarifas: RateResponseI[] = [
      {
        id: 10,
        amount: 195000,
        currency: 'COP',
        description: 'Tarifa fija Sencilla Media',
        refundable: true,
        season_id: 1,
        roomtype_id: 1,
        status: 'ACTIVE'
      }
    ];

    it('construye celdas con tarifa explícita y celdas calculadas por multiplicador', () => {
      const matriz = construirMatrizTarifas(temporadas, tipos, tarifas, habitaciones);

      expect(matriz.temporadas.map((t) => t.name)).toEqual(['Media', 'Alta']);
      expect(matriz.totalCeldas).toBe(6);
      expect(matriz.celdasConTarifa).toBe(1);
      expect(matriz.celdasPorMultiplicador).toBe(5);

      const filaSencilla = matriz.filas[0];
      expect(filaSencilla.precioBaseUnico).toBe(180000);

      // Celda con tarifa fija (Sencilla + Media)
      expect(filaSencilla.celdas[0].tieneTarifa).toBeTrue();
      expect(filaSencilla.celdas[0].esPorMultiplicador).toBeFalse();
      expect(filaSencilla.celdas[0].monto).toBe(195000);

      // Celda sin tarifa (Sencilla + Alta): 180000 * 1.3 = 234000
      expect(filaSencilla.celdas[1].tieneTarifa).toBeFalse();
      expect(filaSencilla.celdas[1].esPorMultiplicador).toBeTrue();
      expect(filaSencilla.celdas[1].monto).toBe(234000);
      expect(filaSencilla.celdas[1].montoMaximo).toBeNull();

      // Celda sin tarifa con múltiples precios base (Doble + Alta): 240000*1.3 .. 260000*1.3
      const filaDoble = matriz.filas[1];
      expect(filaDoble.celdas[1].esPorMultiplicador).toBeTrue();
      expect(filaDoble.celdas[1].monto).toBe(312000);
      expect(filaDoble.celdas[1].montoMaximo).toBe(338000);

      // Celda sin habitaciones base asociadas (Suite)
      const filaSuite = matriz.filas[2];
      expect(filaSuite.celdas[0].sinHabitacionesBase).toBeTrue();
      expect(filaSuite.celdas[0].monto).toBeNull();
    });
  });

  describe('construirLineaTiempoTemporadas', () => {
    it('genera 12 meses, bandas clasificadas y huecos sin cobertura', () => {
      const referencia = new Date(2026, 11, 4); // 04 dic 2026 -> ventana 2026-12-01 a 2027-11-30
      const temporadas: SeasonResponseI[] = [
        {
          id: 1,
          name: 'Media',
          start_date: '2026-11-01',
          end_date: '2026-12-14',
          price_multiplier: 1,
          hotel_id: 1,
          status: 'ACTIVE'
        },
        {
          id: 2,
          name: 'Alta fin de año',
          start_date: '2026-12-15',
          end_date: '2027-01-15',
          price_multiplier: 1.3,
          hotel_id: 1,
          status: 'ACTIVE'
        },
        {
          id: 3,
          name: 'Baja marzo',
          start_date: '2027-03-01',
          end_date: '2027-03-31',
          price_multiplier: 0.85,
          hotel_id: 1,
          status: 'ACTIVE'
        }
      ];

      const linea = construirLineaTiempoTemporadas(temporadas, referencia);

      expect(linea.inicioVentana).toBe('2026-12-01');
      expect(linea.finVentana).toBe('2027-11-30');
      expect(linea.meses.length).toBe(12);
      expect(linea.totalDias).toBe(365);

      expect(linea.bandas.length).toBe(3);
      expect(linea.bandas[0].startClamped).toBe('2026-12-01');
      expect(linea.bandas[0].endClamped).toBe('2026-12-14');
      expect(linea.bandas[0].categoria).toBe('media');

      expect(linea.bandas[1].categoria).toBe('alta');
      expect(linea.bandas[2].categoria).toBe('baja');

      // Huecos esperados: 2027-01-16..2027-02-28 (44d) y 2027-04-01..2027-11-30 (244d)
      expect(linea.huecos.length).toBe(2);
      expect(linea.huecos[0].startDate).toBe('2027-01-16');
      expect(linea.huecos[0].endDate).toBe('2027-02-28');
      expect(linea.huecos[1].startDate).toBe('2027-04-01');
      expect(linea.huecos[1].endDate).toBe('2027-11-30');
      expect(linea.diasCubiertos + linea.diasSinTemporada).toBe(365);
    });
  });

  describe('distribuirErrorServidor', () => {
    it('separa errores de campos visibles, campos ocultos y conflictos 409', () => {
      const err400 = new HttpErrorResponse({
        status: 400,
        error: {
          error: 'Datos inválidos',
          fields: { name: 'Nombre requerido', hotel_id: 'Hotel inválido' }
        }
      });

      const res400 = distribuirErrorServidor(err400, 'Error', ['name', 'stars']);
      expect(res400.fields).toEqual({ name: 'Nombre requerido' });
      expect(res400.bannerError).toBe('Hotel inválido');
      expect(res400.isConflict).toBeFalse();

      const err409 = new HttpErrorResponse({
        status: 409,
        error: { error: 'La temporada se solapa con "Alta"' }
      });

      const res409 = distribuirErrorServidor(err409, 'Error', ['name', 'start_date', 'end_date']);
      expect(res409.isConflict).toBeTrue();
      expect(res409.conflictMessage).toBe('La temporada se solapa con "Alta"');
      expect(res409.bannerError).toBeNull();
    });
  });
});
