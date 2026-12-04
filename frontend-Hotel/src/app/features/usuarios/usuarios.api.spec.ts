import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { RolItem, UsuarioItem, UsuariosApi } from './usuarios.api';

describe('UsuariosApi', () => {
  let api: UsuariosApi;
  let httpTesting: HttpTestingController;

  const usuarioEjemplo: UsuarioItem = {
    id: 2,
    username: 'Laura Ríos',
    email: 'recepcion@posada.demo',
    hotel_id: 1,
    roles: ['recepcion'],
    status: 'ACTIVE',
    hotel: { id: 1, name: 'Hotel Los Almendros' }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    api = TestBed.inject(UsuariosApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lista usuarios sin filtros y con filtros de estado y hotel', () => {
    let recibidos: UsuarioItem[] = [];
    api.listUsers().subscribe((res) => (recibidos = res));

    const reqSinFiltros = httpTesting.expectOne(`${environment.apiUrl}/users`);
    expect(reqSinFiltros.request.method).toBe('GET');
    reqSinFiltros.flush([usuarioEjemplo]);
    expect(recibidos.length).toBe(1);

    api.listUsers({ status: 'INACTIVE', hotel_id: 3 }).subscribe();
    const reqConFiltros = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` &&
        req.params.get('status') === 'INACTIVE' &&
        req.params.get('hotel_id') === '3'
    );
    expect(reqConFiltros.request.method).toBe('GET');
    reqConFiltros.flush([]);
  });

  it('consulta un usuario por id y lista los roles por nombre', () => {
    let usuario: UsuarioItem | undefined;
    api.getUserById(2).subscribe((res) => (usuario = res));

    const reqUser = httpTesting.expectOne(`${environment.apiUrl}/users/2`);
    expect(reqUser.request.method).toBe('GET');
    reqUser.flush(usuarioEjemplo);
    expect(usuario?.email).toBe('recepcion@posada.demo');

    let roles: RolItem[] = [];
    api.listRoles().subscribe((res) => (roles = res));

    const reqRoles = httpTesting.expectOne(`${environment.apiUrl}/roles`);
    expect(reqRoles.request.method).toBe('GET');
    reqRoles.flush([
      { id: 1, name: 'admin', is_active: 'ACTIVE' },
      { id: 2, name: 'recepcion', is_active: 'ACTIVE' }
    ]);
    expect(roles.map((r) => r.name)).toEqual(['admin', 'recepcion']);
  });

  it('crea, actualiza y desactiva usuarios en sus endpoints', () => {
    api
      .createUser({
        username: 'Mateo Solano',
        email: 'mateo@posada.demo',
        password: 'clave-segura-123',
        hotel_id: 1,
        roles: ['recepcion']
      })
      .subscribe();

    const reqCreate = httpTesting.expectOne(`${environment.apiUrl}/users`);
    expect(reqCreate.request.method).toBe('POST');
    expect(reqCreate.request.body.roles).toEqual(['recepcion']);
    reqCreate.flush({ ...usuarioEjemplo, id: 3, username: 'Mateo Solano' });

    api
      .updateUser(3, {
        username: 'Mateo Solano',
        roles: ['admin', 'recepcion']
      })
      .subscribe();

    const reqUpdate = httpTesting.expectOne(`${environment.apiUrl}/users/3`);
    expect(reqUpdate.request.method).toBe('PATCH');
    expect(reqUpdate.request.body.roles).toEqual(['admin', 'recepcion']);
    expect('password' in reqUpdate.request.body).toBeFalse();
    reqUpdate.flush({ ...usuarioEjemplo, id: 3, roles: ['admin', 'recepcion'] });

    api.deleteUser(3).subscribe();
    const reqDelete = httpTesting.expectOne(`${environment.apiUrl}/users/3`);
    expect(reqDelete.request.method).toBe('DELETE');
    reqDelete.flush(null, { status: 204, statusText: 'No Content' });
  });
});
