import { Request, Response } from "express";
import {
  baseListQuerySchema,
  idParamSchema,
  roomTypeCreateSchema,
  roomTypeUpdateSchema,
} from "../domain/catalogo";
import { noEncontrado } from "../http/errores";
import { validar } from "../http/validar";
import { RoomType } from "../models/RoomType";

export class RoomTypeController {
  public async getAllRoomTypes(req: Request, res: Response) {
    const query = validar(baseListQuerySchema, req.query);
    const roomtypes = await RoomType.findAll({
      where: { status: query.status ?? "ACTIVE" },
      order: [["id", "ASC"]],
    });
    res.status(200).json(roomtypes);
  }

  public async getRoomTypeById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const roomtype = await RoomType.findByPk(id);
    if (!roomtype) {
      throw noEncontrado("Tipo de habitación");
    }
    res.status(200).json(roomtype);
  }

  public async createRoomType(req: Request, res: Response) {
    const datos = validar(roomTypeCreateSchema, req.body);
    const newRoomType = await RoomType.create({
      ...datos,
      status: datos.status ?? "ACTIVE",
    });
    res.status(201).json(newRoomType);
  }

  public async updateRoomType(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(roomTypeUpdateSchema, req.body);

    const roomtypeExist = await RoomType.findByPk(id);
    if (!roomtypeExist) {
      throw noEncontrado("Tipo de habitación");
    }

    await roomtypeExist.update(datos);
    res.status(200).json(roomtypeExist);
  }

  public async deleteRoomType(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const roomtypeToDelete = await RoomType.findByPk(id);
    if (!roomtypeToDelete) {
      throw noEncontrado("Tipo de habitación");
    }

    await roomtypeToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
