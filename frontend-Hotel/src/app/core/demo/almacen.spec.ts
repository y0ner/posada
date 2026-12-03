import { AlmacenDemo, CLAVE_ALMACEN_DEMO, StorageDemo, desplazarSemilla } from './almacen';
import { crearSemillaMini } from './pruebas/semilla-mini';

function crearStorageMemoria(): StorageDemo {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => {
      datos.set(clave, valor);
    },
    removeItem: (clave) => {
      datos.delete(clave);
    },
  };
}

describe('AlmacenDemo', () => {
  it('desplaza fechas YYYY-MM-DD e ISO segun la diferencia entre reference_date y hoy', () => {
    const semilla = crearSemillaMini();
    const desplazada = desplazarSemilla(semilla, '2026-12-10');

    expect(desplazada.reference_date).toBe('2026-12-10');
    expect(desplazada.tables.seasons[0].start_date).toBe('2026-12-07');
    expect(desplazada.tables.seasons[0].end_date).toBe('2026-12-20');
    expect(desplazada.tables.reservations[0].start_date).toBe('2026-12-10');
    expect(desplazada.tables.reservations[0].end_date).toBe('2026-12-12');
    expect(desplazada.tables.reservations[0].reservation_date).toBe('2026-12-07T10:00:00.000Z');
    expect(desplazada.tables.payments[0].payment_date).toBe('2026-12-08T10:00:00.000Z');
    expect(desplazada.tables.checkins[0].time).toBe('2026-12-08T15:00:00.000Z');
    // No altera campos de texto como documentos o referencias
    expect(desplazada.tables.clients[0].document).toBe('1001001001');
    expect(desplazada.tables.payments[0].reference).toBe('REC-001');
  });

  it('mantiene ids autoincrementales por tabla y persiste cambios en storage', () => {
    const storage = crearStorageMemoria();
    const almacen1 = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage,
      obtenerHoy: () => '2026-12-04',
    });

    const estado1 = almacen1.obtenerEstado();
    expect(estado1.tables.hotels.length).toBe(2);
    expect(almacen1.siguienteId('hotels')).toBe(3);
    expect(almacen1.siguienteId('hotels')).toBe(4);
    estado1.tables.hotels.push({
      id: 3,
      name: 'Hotel Nuevo',
      address: 'Calle 10',
      city: 'Maicao',
      country: 'Colombia',
      phone: null,
      stars: 4,
      status: 'ACTIVE',
    });
    almacen1.guardar();

    const almacen2 = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage,
      obtenerHoy: () => '2026-12-04',
    });
    const estado2 = almacen2.obtenerEstado();
    expect(estado2.tables.hotels.length).toBe(3);
    expect(almacen2.siguienteId('hotels')).toBe(5);
  });

  it('recarga la semilla si localStorage contiene datos corruptos o falla al leer/escribir', () => {
    const storageCorrupto = crearStorageMemoria();
    storageCorrupto.setItem(CLAVE_ALMACEN_DEMO, '{no-es-json');

    const almacenRecuperado = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage: storageCorrupto,
      obtenerHoy: () => '2026-12-04',
    });
    expect(almacenRecuperado.obtenerEstado().tables.rooms.length).toBe(5);

    const storageQueFalla: StorageDemo = {
      getItem: () => {
        throw new Error('Acceso denegado');
      },
      setItem: () => {
        throw new Error('Cuota excedida');
      },
      removeItem: () => {
        throw new Error('Bloqueado');
      },
    };
    const almacenEnMemoria = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage: storageQueFalla,
      obtenerHoy: () => '2026-12-04',
    });
    expect(almacenEnMemoria.obtenerEstado().tables.clients.length).toBe(3);
  });

  it('reiniciar devuelve los datos iniciales y restaura los contadores', () => {
    const storage = crearStorageMemoria();
    const almacen = new AlmacenDemo({
      semilla: crearSemillaMini(),
      storage,
      obtenerHoy: () => '2026-12-04',
    });

    const estado = almacen.obtenerEstado();
    estado.tables.clients.push({
      id: almacen.siguienteId('clients'),
      first_name: 'Temporal',
      last_name: 'Demo',
      document: '999999',
      phone: null,
      email: null,
      nationality: null,
      hotel_id: 1,
      status: 'ACTIVE',
    });
    almacen.guardar();
    expect(almacen.obtenerEstado().tables.clients.length).toBe(4);

    const reiniciado = almacen.reiniciar();
    expect(reiniciado.tables.clients.length).toBe(3);
    expect(reiniciado.next_ids.clients).toBe(4);
  });
});
