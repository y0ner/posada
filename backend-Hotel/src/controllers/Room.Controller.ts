import { Request, Response } from "express";
import { Op, WhereOptions } from "sequelize";
import {
  idParamSchema,
  roomCreateSchema,
  roomListQuerySchema,
  roomUpdateSchema,
} from "../domain/catalogo";
import { conflicto, noEncontrado } from "../http/errores";
import { esAdmin, hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Hotel } from "../models/Hotel";
import { Room, RoomI } from "../models/Room";
import { RoomType, RoomTypeI } from "../models/RoomType";

function serializarRoom(room: Room) {
  const data = room.toJSON() as RoomI & {
    RoomType?: RoomTypeI;
  };
  const { RoomType: roomtype, ...rest } = data;
  return {
    ...rest,
    roomtype: roomtype ?? null,
  };
}

export class RoomController {
  public async getAllRooms(req: Request, res: Response) {
    const query = validar(roomListQuerySchema, req.query);
    const where: WhereOptions<RoomI> = {
      hotel_id: hotelActivo(req),
      status: query.status ?? "ACTIVE",
    };

    if (query.roomtype_id !== undefined) {
      where.roomtype_id = query.roomtype_id;
    }

    const rooms = await Room.findAll({
      where,
      include: [{ model: RoomType }],
      order: [["number", "ASC"]],
    });
    res.status(200).json(rooms.map(serializarRoom));
  }

  public async getRoomById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const room = await Room.findByPk(id, {
      include: [{ model: RoomType }],
    });
    if (!room || !puedeVerHotel(req, room.hotel_id)) {
      throw noEncontrado("Habitación");
    }
    res.status(200).json(serializarRoom(room));
  }

  public async createRoom(req: Request, res: Response) {
    const datos = validar(roomCreateSchema, req.body);
    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : hotelActivo(req);

    const hotel = await Hotel.findByPk(hotelId);
    if (!hotel) {
      throw noEncontrado("Hotel");
    }

    const roomType = await RoomType.findByPk(datos.roomtype_id);
    if (!roomType) {
      throw noEncontrado("Tipo de habitación");
    }

    const duplicada = await Room.findOne({
      where: { hotel_id: hotelId, number: datos.number },
    });
    if (duplicada) {
      throw conflicto(
        `Ya existe una habitación con el número ${datos.number} en este hotel`,
      );
    }

    const newRoom = await Room.create({
      ...datos,
      hotel_id: hotelId,
      status: datos.status ?? "ACTIVE",
    });

    const cargada = await Room.findByPk(newRoom.id, {
      include: [{ model: RoomType }],
    });
    res.status(201).json(serializarRoom(cargada ?? newRoom));
  }

  public async updateRoom(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(roomUpdateSchema, req.body);

    const roomExist = await Room.findByPk(id);
    if (!roomExist || !puedeVerHotel(req, roomExist.hotel_id)) {
      throw noEncontrado("Habitación");
    }

    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : roomExist.hotel_id;

    if (hotelId !== roomExist.hotel_id) {
      const hotel = await Hotel.findByPk(hotelId);
      if (!hotel) {
        throw noEncontrado("Hotel");
      }
    }

    if (
      datos.roomtype_id !== undefined &&
      datos.roomtype_id !== roomExist.roomtype_id
    ) {
      const roomType = await RoomType.findByPk(datos.roomtype_id);
      if (!roomType) {
        throw noEncontrado("Tipo de habitación");
      }
    }

    const targetNumber = datos.number ?? roomExist.number;
    const duplicada = await Room.findOne({
      where: {
        hotel_id: hotelId,
        number: targetNumber,
        id: { [Op.ne]: roomExist.id },
      },
    });
    if (duplicada) {
      throw conflicto(
        `Ya existe una habitación con el número ${targetNumber} en este hotel`,
      );
    }

    await roomExist.update({
      ...datos,
      hotel_id: hotelId,
    });

    const cargada = await Room.findByPk(roomExist.id, {
      include: [{ model: RoomType }],
    });
    res.status(200).json(serializarRoom(cargada ?? roomExist));
  }

  public async deleteRoom(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const roomToDelete = await Room.findByPk(id);
    if (!roomToDelete || !puedeVerHotel(req, roomToDelete.hotel_id)) {
      throw noEncontrado("Habitación");
    }

    await roomToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
