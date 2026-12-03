import { Request, Response } from "express";
import { Transaction } from "sequelize";
import { z } from "zod";
import { sequelize } from "../../database/db";
import { conflicto, noEncontrado, solicitudInvalida } from "../../http/errores";
import { validar } from "../../http/validar";
import { Hotel } from "../../models/Hotel";
import { RefreshToken } from "../../models/authorization/RefreshToken";
import { Role } from "../../models/authorization/Role";
import { RoleUser } from "../../models/authorization/RoleUser";
import { User } from "../../models/authorization/User";

const createUserSchema = z.object({
  username: z.string().trim().min(1, "El nombre de usuario es obligatorio"),
  email: z.string().trim().email("Correo electrónico inválido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  hotel_id: z.number().int().positive("El hotel es obligatorio"),
  roles: z.array(z.string().trim().min(1)).min(1, "Debe asignar al menos un rol"),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

const updateUserSchema = z.object({
  username: z.string().trim().min(1, "El nombre de usuario no puede estar vacío").optional(),
  email: z.string().trim().email("Correo electrónico inválido").optional(),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").optional(),
  hotel_id: z.number().int().positive("Hotel inválido").optional(),
  roles: z.array(z.string().trim().min(1)).min(1, "Debe asignar al menos un rol").optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const userRelationsInclude = [
  {
    model: Hotel,
    attributes: ["id", "name"],
  },
  {
    model: Role,
    attributes: ["id", "name", "is_active"],
    where: { is_active: "ACTIVE" },
    required: false,
    through: {
      where: { is_active: "ACTIVE" },
      attributes: [],
    },
  },
];

export function serializeUser(user: User) {
  const hotel = user.Hotel as (Hotel & { id?: number }) | undefined;
  const roles = (user.Roles ?? [])
    .filter((role) => role.is_active === "ACTIVE")
    .map((role) => role.name);

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    hotel_id: user.hotel_id,
    roles,
    status: user.status,
    hotel: hotel ? { id: hotel.id ?? user.hotel_id, name: hotel.name } : null,
  };
}

function parseIdParam(raw: string | string[] | undefined): number {
  const valor = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw solicitudInvalida("ID de usuario inválido");
  }
  return id;
}

async function resolveRolesByName(roleNames: string[], transaction: Transaction): Promise<Role[]> {
  const uniqueNames = [...new Set(roleNames)];
  const roles = await Role.findAll({
    where: { name: uniqueNames, is_active: "ACTIVE" },
    transaction,
  });

  if (roles.length !== uniqueNames.length) {
    const foundNames = new Set(roles.map((r) => r.name));
    const missing = uniqueNames.filter((name) => !foundNames.has(name));
    throw solicitudInvalida("Rol inválido", {
      roles: `Roles no encontrados: ${missing.join(", ")}`,
    });
  }

  return roles;
}

export class UserController {
  public async getAllUsers(req: Request, res: Response): Promise<void> {
    const status = req.query.status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    const where: Record<string, unknown> = { status };

    const hotelId = Number(req.query.hotel_id);
    if (Number.isInteger(hotelId) && hotelId > 0) {
      where.hotel_id = hotelId;
    }

    const users = await User.findAll({
      where,
      include: userRelationsInclude,
      order: [["id", "ASC"]],
    });

    res.status(200).json(users.map(serializeUser));
  }

  public async getUserById(req: Request, res: Response): Promise<void> {
    const id = parseIdParam(req.params.id);
    const user = await User.findByPk(id, { include: userRelationsInclude });
    if (!user) {
      throw noEncontrado("Usuario");
    }
    res.status(200).json(serializeUser(user));
  }

  public async createUser(req: Request, res: Response): Promise<void> {
    const data = validar(createUserSchema, req.body);

    const createdUser = await sequelize.transaction(async (transaction) => {
      const hotel = await Hotel.findByPk(data.hotel_id, { transaction });
      if (!hotel) {
        throw noEncontrado("Hotel");
      }

      const existingEmail = await User.findOne({
        where: { email: data.email },
        transaction,
      });
      if (existingEmail) {
        throw conflicto("Ya existe un usuario con ese correo");
      }

      const roleRecords = await resolveRolesByName(data.roles, transaction);

      const user = await User.create(
        {
          username: data.username,
          email: data.email,
          password: data.password,
          hotel_id: data.hotel_id,
          status: data.status ?? "ACTIVE",
        },
        { transaction },
      );

      await RoleUser.bulkCreate(
        roleRecords.map((role) => ({
          user_id: user.id,
          role_id: role.id,
          is_active: "ACTIVE",
        })),
        { transaction },
      );

      return User.findByPk(user.id, {
        include: userRelationsInclude,
        transaction,
      });
    });

    if (!createdUser) {
      throw noEncontrado("Usuario");
    }

    res.status(201).json(serializeUser(createdUser));
  }

  public async updateUser(req: Request, res: Response): Promise<void> {
    const id = parseIdParam(req.params.id);
    const data = validar(updateUserSchema, req.body);

    const updatedUser = await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(id, { transaction });
      if (!user) {
        throw noEncontrado("Usuario");
      }

      if (data.hotel_id !== undefined) {
        const hotel = await Hotel.findByPk(data.hotel_id, { transaction });
        if (!hotel) {
          throw noEncontrado("Hotel");
        }
      }

      if (data.email !== undefined && data.email !== user.email) {
        const existingEmail = await User.findOne({
          where: { email: data.email },
          transaction,
        });
        if (existingEmail && existingEmail.id !== id) {
          throw conflicto("Ya existe un usuario con ese correo");
        }
      }

      const updates: Record<string, unknown> = {};
      if (data.username !== undefined) updates.username = data.username;
      if (data.email !== undefined) updates.email = data.email;
      if (data.password !== undefined) updates.password = data.password;
      if (data.hotel_id !== undefined) updates.hotel_id = data.hotel_id;
      if (data.status !== undefined) updates.status = data.status;

      if (Object.keys(updates).length > 0) {
        await user.update(updates, { transaction });
      }

      if (data.roles !== undefined) {
        const roleRecords = await resolveRolesByName(data.roles, transaction);
        await RoleUser.destroy({ where: { user_id: user.id }, transaction });
        await RoleUser.bulkCreate(
          roleRecords.map((role) => ({
            user_id: user.id,
            role_id: role.id,
            is_active: "ACTIVE",
          })),
          { transaction },
        );
      }

      if (data.status === "INACTIVE") {
        await RefreshToken.update(
          { is_valid: false },
          { where: { user_id: user.id, is_valid: true }, transaction },
        );
      }

      return User.findByPk(user.id, {
        include: userRelationsInclude,
        transaction,
      });
    });

    if (!updatedUser) {
      throw noEncontrado("Usuario");
    }

    res.status(200).json(serializeUser(updatedUser));
  }

  public async deleteUser(req: Request, res: Response): Promise<void> {
    const id = parseIdParam(req.params.id);

    await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(id, { transaction });
      if (!user) {
        throw noEncontrado("Usuario");
      }

      await user.update({ status: "INACTIVE" }, { transaction });
      await RefreshToken.update(
        { is_valid: false },
        { where: { user_id: user.id, is_valid: true }, transaction },
      );
    });

    res.status(204).send();
  }
}
