import { Request, Response } from "express";
import { WhereOptions } from "sequelize";
import {
  baseListQuerySchema,
  hotelCreateSchema,
  hotelUpdateSchema,
  idParamSchema,
} from "../domain/catalogo";
import { noEncontrado } from "../http/errores";
import { esAdmin, puedeVerHotel, usuarioDe } from "../http/sesion";
import { validar } from "../http/validar";
import { Hotel, HotelI } from "../models/Hotel";

export class HotelController {
  public async getAllHotels(req: Request, res: Response) {
    const query = validar(baseListQuerySchema, req.query);
    const where: WhereOptions<HotelI> = {
      status: query.status ?? "ACTIVE",
    };

    if (!esAdmin(req)) {
      where.id = usuarioDe(req).hotel_id;
    }

    const hotels = await Hotel.findAll({
      where,
      order: [["id", "ASC"]],
    });
    res.status(200).json(hotels);
  }

  public async getHotelById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const hotel = await Hotel.findByPk(id);
    if (!hotel || !puedeVerHotel(req, hotel.id)) {
      throw noEncontrado("Hotel");
    }
    res.status(200).json(hotel);
  }

  public async createHotel(req: Request, res: Response) {
    const datos = validar(hotelCreateSchema, req.body);
    const newHotel = await Hotel.create({
      ...datos,
      status: datos.status ?? "ACTIVE",
    });
    res.status(201).json(newHotel);
  }

  public async updateHotel(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(hotelUpdateSchema, req.body);

    const hotelExist = await Hotel.findByPk(id);
    if (!hotelExist || !puedeVerHotel(req, hotelExist.id)) {
      throw noEncontrado("Hotel");
    }

    await hotelExist.update(datos);
    res.status(200).json(hotelExist);
  }

  public async deleteHotel(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const hotelToDelete = await Hotel.findByPk(id);
    if (!hotelToDelete || !puedeVerHotel(req, hotelToDelete.id)) {
      throw noEncontrado("Hotel");
    }

    await hotelToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
