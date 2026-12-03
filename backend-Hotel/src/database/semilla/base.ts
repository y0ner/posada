import { Transaction } from "sequelize";
import { z } from "zod";
import { ROLES } from "../../auth/permisos";
import { sequelize } from "../db";
import { Hotel } from "../../models/Hotel";
import { Role } from "../../models/authorization/Role";
import { RoleUser } from "../../models/authorization/RoleUser";
import { User } from "../../models/authorization/User";

export interface SemillaBaseOpciones {
  adminEmail?: string;
  adminPassword?: string;
  hotelName?: string;
}

export interface ResultadoSemillaBase {
  roles: Record<(typeof ROLES)[number], Role>;
  hotel: Hotel;
  admin: User;
  userCreated: boolean;
}

const emailAdminSchema = z.string().trim().email("ADMIN_EMAIL no tiene un formato de correo válido");

/** Crea o reutiliza de forma idempotente los roles base del sistema (`admin` y `recepcion`). */
export async function asegurarRoles(
  transaction?: Transaction,
): Promise<Record<(typeof ROLES)[number], Role>> {
  const resultado = {} as Record<(typeof ROLES)[number], Role>;

  for (const nombre of ROLES) {
    const [rol] = await Role.findOrCreate({
      where: { name: nombre },
      defaults: { name: nombre, is_active: "ACTIVE" },
      transaction,
    });
    if (rol.is_active !== "ACTIVE") {
      await rol.update({ is_active: "ACTIVE" }, { transaction });
    }
    resultado[nombre] = rol;
  }

  return resultado;
}

/** Valida las credenciales del administrador inicial y siembra roles, hotel inicial y admin. */
export async function sembrarBase(
  opciones: SemillaBaseOpciones = {},
): Promise<ResultadoSemillaBase> {
  const emailBruto = (opciones.adminEmail ?? process.env.ADMIN_EMAIL ?? "").trim();
  const password = opciones.adminPassword ?? process.env.ADMIN_PASSWORD ?? "";

  if (!emailBruto) {
    throw new Error(
      "ADMIN_EMAIL es obligatorio para ejecutar la semilla base.",
    );
  }

  const validacionEmail = emailAdminSchema.safeParse(emailBruto);
  if (!validacionEmail.success) {
    throw new Error(validacionEmail.error.issues[0]?.message ?? "ADMIN_EMAIL inválido");
  }

  if (!password || password.length < 8) {
    throw new Error(
      "ADMIN_PASSWORD es obligatorio y debe tener al menos 8 caracteres.",
    );
  }

  const email = validacionEmail.data.toLowerCase();
  const hotelName = (opciones.hotelName ?? process.env.HOTEL_NAME ?? "").trim() || "Mi hotel";

  return sequelize.transaction(async (transaction) => {
    const roles = await asegurarRoles(transaction);

    let hotel = await Hotel.findOne({
      order: [["id", "ASC"]],
      transaction,
    });

    if (!hotel) {
      hotel = await Hotel.create(
        {
          name: hotelName,
          address: "Por definir",
          city: "Por definir",
          country: "Colombia",
          stars: 3,
          status: "ACTIVE",
        },
        { transaction },
      );
    }

    const [admin, userCreated] = await User.findOrCreate({
      where: { email },
      defaults: {
        username: "Administrador",
        email,
        password,
        hotel_id: hotel.id,
        status: "ACTIVE",
      },
      transaction,
    });

    await RoleUser.findOrCreate({
      where: { user_id: admin.id, role_id: roles.admin.id },
      defaults: {
        user_id: admin.id,
        role_id: roles.admin.id,
        is_active: "ACTIVE",
      },
      transaction,
    });

    return {
      roles,
      hotel,
      admin,
      userCreated,
    };
  });
}
