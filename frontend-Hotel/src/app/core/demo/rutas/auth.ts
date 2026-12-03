import { clonarJson } from '../almacen';
import { RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  leerEmail,
  noAutorizado,
  serializarUsuario,
  usuarioDe,
} from './comun';

const ACCESS_TOKEN_TTL_SEG = 15 * 60;
const REFRESH_TOKEN_TTL_SEG = 7 * 24 * 60 * 60;
let contadorJti = 0;

function aBase64Url(texto: string): string {
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function desdeBase64Url(segmento: string): string {
  const base64 = segmento.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  return atob(relleno);
}

/** Genera un token con formato JWT (`header.payload.signature`) y expiración estándar. */
export function firmarJwtDemo(
  payload: Record<string, unknown>,
  duracionSegundos: number,
  ahoraMs = Date.now(),
): string {
  const iat = Math.floor(ahoraMs / 1000);
  const exp = iat + duracionSegundos;
  const header = aBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const cuerpo = aBase64Url(JSON.stringify({ ...payload, iat, exp }));
  const firma = aBase64Url(`posada-demo-${iat}`);
  return `${header}.${cuerpo}.${firma}`;
}

/** Verifica estructura y expiración del access token JWT emitido en modo demo. */
export function verificarAccessTokenDemo(token: string, ahoraMs = Date.now()): { id: number } {
  const partes = token.split('.');
  if (partes.length !== 3 || !partes[0] || !partes[1] || !partes[2]) {
    throw noAutorizado('Token inválido o vencido');
  }

  try {
    const payload = JSON.parse(desdeBase64Url(partes[1])) as Record<string, unknown>;
    const id = payload['id'];
    const exp = payload['exp'];
    const tipo = payload['type'];

    if (
      tipo === 'refresh' ||
      typeof id !== 'number' ||
      !Number.isInteger(id) ||
      id <= 0 ||
      typeof exp !== 'number' ||
      exp * 1000 <= ahoraMs
    ) {
      throw noAutorizado('Token inválido o vencido');
    }

    return { id };
  } catch (error) {
    if (error instanceof Error && error.name === 'HttpDemoError') {
      throw error;
    }
    throw noAutorizado('Token inválido o vencido');
  }
}

function emitirParTokens(userId: number, ahoraMs = Date.now()) {
  contadorJti += 1;
  const accessToken = firmarJwtDemo({ id: userId }, ACCESS_TOKEN_TTL_SEG, ahoraMs);
  const refreshToken = firmarJwtDemo(
    { id: userId, type: 'refresh', jti: `${ahoraMs}-${contadorJti}` },
    REFRESH_TOKEN_TTL_SEG,
    ahoraMs,
  );
  const expiresAt = new Date(ahoraMs + REFRESH_TOKEN_TTL_SEG * 1000).toISOString();
  return { accessToken, refreshToken, expiresAt };
}

export function health(): RespuestaDemo {
  return { status: 200, body: { status: 'ok' } };
}

export function login(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();
  const email = leerEmail(body['email'], validador, 'email');
  const passwordCruda = body['password'];
  const password = typeof passwordCruda === 'string' ? passwordCruda : '';
  if (password.length === 0) {
    validador.agregarError('password', 'La contraseña es requerida');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const credencial = estado.credentials.find(
    (c) => c.email === email && c.password === password,
  );
  const user = estado.tables.users.find(
    (u) => u.email === email && u.status === 'ACTIVE',
  );

  if (!credencial || !user) {
    throw noAutorizado('Credenciales inválidas');
  }

  const { accessToken, refreshToken, expiresAt } = emitirParTokens(user.id);
  estado.refresh_tokens.push({
    token: refreshToken,
    user_id: user.id,
    is_valid: true,
    expires_at: expiresAt,
  });
  ctx.almacen.guardar();

  return {
    status: 200,
    body: {
      user: clonarJson(serializarUsuario(user, estado)),
      accessToken,
      refreshToken,
    },
  };
}

export function refresh(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();
  const rawToken = body['refreshToken'];
  const refreshToken = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!refreshToken) {
    validador.agregarError('refreshToken', 'Refresh token requerido');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const registro = estado.refresh_tokens.find((r) => r.token === refreshToken);
  const ahoraMs = Date.now();

  if (
    !registro ||
    !registro.is_valid ||
    !registro.expires_at ||
    Date.parse(registro.expires_at) <= ahoraMs
  ) {
    throw noAutorizado('Refresh token inválido o vencido');
  }

  const user = estado.tables.users.find(
    (u) => u.id === registro.user_id && u.status === 'ACTIVE',
  );
  if (!user) {
    throw noAutorizado('Refresh token inválido o vencido');
  }

  registro.is_valid = false;
  const { accessToken, refreshToken: nextRefreshToken, expiresAt } = emitirParTokens(
    user.id,
    ahoraMs,
  );
  estado.refresh_tokens.push({
    token: nextRefreshToken,
    user_id: user.id,
    is_valid: true,
    expires_at: expiresAt,
  });
  ctx.almacen.guardar();

  return {
    status: 200,
    body: {
      accessToken,
      refreshToken: nextRefreshToken,
    },
  };
}

export function logout(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();
  const rawToken = body['refreshToken'];
  const refreshToken = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!refreshToken) {
    validador.agregarError('refreshToken', 'Refresh token requerido');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  for (const registro of estado.refresh_tokens) {
    if (registro.token === refreshToken && registro.is_valid) {
      registro.is_valid = false;
    }
  }
  ctx.almacen.guardar();

  return { status: 204, body: null };
}

export function me(ctx: ContextoRutaDemo): RespuestaDemo {
  const { id } = usuarioDe(ctx);
  const estado = ctx.almacen.obtenerEstado();
  const user = estado.tables.users.find((u) => u.id === id && u.status === 'ACTIVE');
  if (!user) {
    throw noAutorizado('Sesión requerida');
  }

  return { status: 200, body: serializarUsuario(user, estado) };
}
