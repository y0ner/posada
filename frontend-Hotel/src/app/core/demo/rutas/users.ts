import { clonarJson } from '../almacen';
import { CatalogStatus, DemoUserRow, EstadoDemo, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  leerEmail,
  leerIdParam,
  leerTextoRequerido,
  noEncontrado,
  serializarUsuario,
  solicitudInvalida,
} from './comun';

function validarRolesActivos(rolesInput: unknown, estado: EstadoDemo, validador: ValidadorCampos): string[] {
  if (!Array.isArray(rolesInput) || rolesInput.length === 0) {
    validador.agregarError('roles', 'Debe asignar al menos un rol');
    return [];
  }

  const nombres: string[] = [];
  for (const item of rolesInput) {
    if (typeof item !== 'string' || item.trim().length === 0) {
      validador.agregarError('roles', 'Debe asignar al menos un rol');
      return [];
    }
    nombres.push(item.trim());
  }

  const unicos = [...new Set(nombres)];
  const activos = new Set(
    estado.roles.filter((r) => r.is_active === 'ACTIVE').map((r) => r.name),
  );
  const faltantes = unicos.filter((name) => !activos.has(name));
  if (faltantes.length > 0) {
    throw solicitudInvalida('Rol inválido', {
      roles: `Roles no encontrados: ${faltantes.join(', ')}`,
    });
  }

  return unicos;
}

function leerEstadoOpcional(
  valor: unknown,
  validador: ValidadorCampos,
): CatalogStatus | undefined {
  if (valor === undefined) return undefined;
  if (valor !== 'ACTIVE' && valor !== 'INACTIVE') {
    validador.agregarError('status', 'El estado debe ser ACTIVE o INACTIVE');
    return undefined;
  }
  return valor;
}

export function getAllRoles(ctx: ContextoRutaDemo): RespuestaDemo {
  const estado = ctx.almacen.obtenerEstado();
  const isActive = ctx.peticion.query['status'] === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
  const roles = estado.roles
    .filter((r) => r.is_active === isActive)
    .sort((a, b) => a.id - b.id)
    .map((r) => clonarJson(r));
  return { status: 200, body: roles };
}

export function getAllUsers(ctx: ContextoRutaDemo): RespuestaDemo {
  const estado = ctx.almacen.obtenerEstado();
  const status: CatalogStatus =
    ctx.peticion.query['status'] === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
  const hotelIdRaw = Number(ctx.peticion.query['hotel_id']);
  const filtrarHotel = Number.isInteger(hotelIdRaw) && hotelIdRaw > 0 ? hotelIdRaw : null;

  const users = estado.tables.users
    .filter((u) => u.status === status && (filtrarHotel === null || u.hotel_id === filtrarHotel))
    .sort((a, b) => a.id - b.id)
    .map((u) => serializarUsuario(u, estado));

  return { status: 200, body: users };
}

export function getUserById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id'], 'id', 'ID de usuario inválido');
  const estado = ctx.almacen.obtenerEstado();
  const user = estado.tables.users.find((u) => u.id === id);
  if (!user) {
    throw noEncontrado('Usuario');
  }
  return { status: 200, body: serializarUsuario(user, estado) };
}

export function createUser(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();
  const estado = ctx.almacen.obtenerEstado();

  const username = leerTextoRequerido(body['username'], validador, 'username', 'El nombre de usuario');
  const email = leerEmail(body['email'], validador, 'email');
  const password = typeof body['password'] === 'string' ? body['password'] : '';
  if (password.length < 8) {
    validador.agregarError('password', 'La contraseña debe tener al menos 8 caracteres');
  }
  const hotelId = body['hotel_id'];
  if (typeof hotelId !== 'number' || !Number.isInteger(hotelId) || hotelId <= 0) {
    validador.agregarError('hotel_id', 'El hotel es obligatorio');
  }
  const status = leerEstadoOpcional(body['status'], validador);
  validador.lanzarSiHayErrores();

  const roles = validarRolesActivos(body['roles'], estado, validador);
  validador.lanzarSiHayErrores();

  const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
  if (!hotel) {
    throw noEncontrado('Hotel');
  }

  const emailExistente = estado.tables.users.find((u) => u.email === email);
  if (emailExistente) {
    throw conflicto('Ya existe un usuario con ese correo');
  }

  const nuevo: DemoUserRow = {
    id: ctx.almacen.siguienteId('users'),
    username,
    email,
    hotel_id: hotelId as number,
    roles,
    status: status ?? 'ACTIVE',
  };
  estado.tables.users.push(nuevo);
  estado.credentials.push({
    email,
    password,
    role: roles[0] ?? 'recepcion',
  });
  ctx.almacen.guardar();

  return { status: 201, body: serializarUsuario(nuevo, estado) };
}

export function updateUser(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id'], 'id', 'ID de usuario inválido');
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();
  const estado = ctx.almacen.obtenerEstado();

  const user = estado.tables.users.find((u) => u.id === id);
  if (!user) {
    throw noEncontrado('Usuario');
  }

  let username: string | undefined;
  if (body['username'] !== undefined) {
    if (typeof body['username'] !== 'string' || body['username'].trim().length === 0) {
      validador.agregarError('username', 'El nombre de usuario no puede estar vacío');
    } else {
      username = body['username'].trim();
    }
  }

  let email: string | undefined;
  if (body['email'] !== undefined) {
    email = leerEmail(body['email'], validador, 'email');
  }

  let password: string | undefined;
  if (body['password'] !== undefined) {
    if (typeof body['password'] !== 'string' || body['password'].length < 8) {
      validador.agregarError('password', 'La contraseña debe tener al menos 8 caracteres');
    } else {
      password = body['password'];
    }
  }

  let hotelId: number | undefined;
  if (body['hotel_id'] !== undefined) {
    if (
      typeof body['hotel_id'] !== 'number' ||
      !Number.isInteger(body['hotel_id']) ||
      body['hotel_id'] <= 0
    ) {
      validador.agregarError('hotel_id', 'Hotel inválido');
    } else {
      hotelId = body['hotel_id'];
    }
  }

  const status = leerEstadoOpcional(body['status'], validador);
  validador.lanzarSiHayErrores();

  let roles: string[] | undefined;
  if (body['roles'] !== undefined) {
    roles = validarRolesActivos(body['roles'], estado, validador);
    validador.lanzarSiHayErrores();
  }

  if (hotelId !== undefined) {
    const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
    if (!hotel) {
      throw noEncontrado('Hotel');
    }
  }

  const emailAnterior = user.email;
  if (email !== undefined && email !== emailAnterior) {
    const emailDuplicado = estado.tables.users.find((u) => u.email === email && u.id !== id);
    if (emailDuplicado) {
      throw conflicto('Ya existe un usuario con ese correo');
    }
  }

  if (username !== undefined) user.username = username;
  if (email !== undefined) user.email = email;
  if (hotelId !== undefined) user.hotel_id = hotelId;
  if (status !== undefined) user.status = status;
  if (roles !== undefined) user.roles = roles;

  const credencial = estado.credentials.find((c) => c.email === emailAnterior);
  if (credencial) {
    if (email !== undefined) credencial.email = email;
    if (password !== undefined) credencial.password = password;
    if (roles !== undefined) credencial.role = roles[0] ?? credencial.role;
  } else if (password !== undefined) {
    estado.credentials.push({
      email: user.email,
      password,
      role: user.roles[0] ?? 'recepcion',
    });
  }

  if (status === 'INACTIVE') {
    for (const token of estado.refresh_tokens) {
      if (token.user_id === user.id && token.is_valid) {
        token.is_valid = false;
      }
    }
  }

  ctx.almacen.guardar();
  return { status: 200, body: serializarUsuario(user, estado) };
}

export function deleteUser(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id'], 'id', 'ID de usuario inválido');
  const estado = ctx.almacen.obtenerEstado();
  const user = estado.tables.users.find((u) => u.id === id);
  if (!user) {
    throw noEncontrado('Usuario');
  }

  user.status = 'INACTIVE';
  for (const token of estado.refresh_tokens) {
    if (token.user_id === user.id && token.is_valid) {
      token.is_valid = false;
    }
  }
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
