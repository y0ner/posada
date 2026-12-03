import { clonarJson } from '../almacen';
import { RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  construirFiltroFechaHora,
  cumpleFiltroFechaHora,
  hotelActivo,
  leerIdOpcionalQuery,
  textoNoVacioQuery,
} from './comun';

function listarRegistrosEstancia(
  ctx: ContextoRutaDemo,
  tipo: 'checkins' | 'checkouts',
): RespuestaDemo {
  const validador = new ValidadorCampos();
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  const from = textoNoVacioQuery(ctx.peticion.query['from']);
  const to = textoNoVacioQuery(ctx.peticion.query['to']);
  validador.lanzarSiHayErrores();

  const filtroTiempo = construirFiltroFechaHora(from, to);
  const hotelId = hotelActivo(ctx);
  const estado = ctx.almacen.obtenerEstado();

  const reservasPorId = new Map(
    estado.tables.reservations
      .filter((r) => r.hotel_id === hotelId)
      .map((r) => [r.id, r]),
  );

  const registros = estado.tables[tipo]
    .filter((reg) => {
      if (!reservasPorId.has(reg.reservation_id)) return false;
      return cumpleFiltroFechaHora(reg.time, filtroTiempo);
    })
    .sort((a, b) => {
      const ta = Date.parse(a.time);
      const tb = Date.parse(b.time);
      if (tb !== ta) return tb - ta;
      return b.id - a.id;
    })
    .map((reg) => {
      const reserva = reservasPorId.get(reg.reservation_id);
      return {
        ...clonarJson(reg),
        ...(reserva
          ? {
              reservation: {
                id: reserva.id,
                hotel_id: reserva.hotel_id,
                client_id: reserva.client_id,
                room_id: reserva.room_id,
                start_date: reserva.start_date,
                end_date: reserva.end_date,
                status: reserva.status,
              },
            }
          : {}),
      };
    });

  return { status: 200, body: registros };
}

export function getAllCheckins(ctx: ContextoRutaDemo): RespuestaDemo {
  return listarRegistrosEstancia(ctx, 'checkins');
}

export function getAllCheckouts(ctx: ContextoRutaDemo): RespuestaDemo {
  return listarRegistrosEstancia(ctx, 'checkouts');
}
