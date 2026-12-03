import crypto from "crypto";
import { firmarAccessToken } from "../../src/auth/tokens";
import { Role } from "../../src/models/authorization/Role";
import { RoleUser } from "../../src/models/authorization/RoleUser";
import { User } from "../../src/models/authorization/User";

export interface CrearUsuarioConTokenOpciones {
  rol: string;
  hotelId: number;
}

// Crea o reutiliza el rol indicado y genera un usuario de prueba con su accessToken.
export async function crearUsuarioConToken({
  rol,
  hotelId,
}: CrearUsuarioConTokenOpciones): Promise<{ user: User; accessToken: string }> {
  const [role] = await Role.findOrCreate({
    where: { name: rol },
    defaults: { name: rol, is_active: "ACTIVE" },
  });

  const sufijo = crypto.randomBytes(4).toString("hex");
  const email = `${rol}-${hotelId}-${sufijo}@pruebas.posada.local`;

  const [user] = await User.findOrCreate({
    where: { email },
    defaults: {
      username: `usuario_${rol}_${sufijo}`,
      email,
      password: `Clave_${sufijo}_123`,
      hotel_id: hotelId,
      status: "ACTIVE",
    },
  });

  await RoleUser.findOrCreate({
    where: { user_id: user.id, role_id: role.id },
    defaults: {
      user_id: user.id,
      role_id: role.id,
      is_active: "ACTIVE",
    },
  });

  await user.reload({
    include: [
      {
        model: Role,
        where: { is_active: "ACTIVE" },
        required: false,
        through: {
          where: { is_active: "ACTIVE" },
          attributes: [],
        },
      },
    ],
  });

  const accessToken = firmarAccessToken({ id: user.id });
  return { user, accessToken };
}
