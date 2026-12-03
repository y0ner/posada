import { Request, Response } from "express";
import { Op, WhereOptions } from "sequelize";
import {
  buscarSolape,
  idParamSchema,
  seasonCreateSchema,
  seasonListQuerySchema,
  seasonUpdateSchema,
} from "../domain/catalogo";
import { conflicto, noEncontrado, solicitudInvalida } from "../http/errores";
import { esAdmin, hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Hotel } from "../models/Hotel";
import { Season, SeasonI } from "../models/Season";

export class SeasonController {
  public async getAllSeasons(req: Request, res: Response) {
    const query = validar(seasonListQuerySchema, req.query);
    const where: WhereOptions<SeasonI> = {
      hotel_id: hotelActivo(req),
      status: query.status ?? "ACTIVE",
    };

    if (query.from) {
      where.end_date = { [Op.gte]: query.from };
    }
    if (query.to) {
      where.start_date = { [Op.lte]: query.to };
    }

    const seasons = await Season.findAll({
      where,
      order: [["start_date", "ASC"]],
    });
    res.status(200).json(seasons);
  }

  public async getSeasonById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const season = await Season.findByPk(id);
    if (!season || !puedeVerHotel(req, season.hotel_id)) {
      throw noEncontrado("Temporada");
    }
    res.status(200).json(season);
  }

  public async createSeason(req: Request, res: Response) {
    const datos = validar(seasonCreateSchema, req.body);
    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : hotelActivo(req);

    const hotel = await Hotel.findByPk(hotelId);
    if (!hotel) {
      throw noEncontrado("Hotel");
    }

    const status = datos.status ?? "ACTIVE";
    if (status === "ACTIVE") {
      const existentes = await Season.findAll({
        where: { hotel_id: hotelId, status: "ACTIVE" },
      });
      const solape = buscarSolape(
        { start_date: datos.start_date, end_date: datos.end_date },
        existentes,
      );
      if (solape) {
        throw conflicto(
          `La temporada se solapa con "${solape.name}" (${solape.start_date} a ${solape.end_date})`,
        );
      }
    }

    const newSeason = await Season.create({
      ...datos,
      hotel_id: hotelId,
      status,
    });
    res.status(201).json(newSeason);
  }

  public async updateSeason(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(seasonUpdateSchema, req.body);

    const seasonExist = await Season.findByPk(id);
    if (!seasonExist || !puedeVerHotel(req, seasonExist.hotel_id)) {
      throw noEncontrado("Temporada");
    }

    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : seasonExist.hotel_id;

    if (hotelId !== seasonExist.hotel_id) {
      const hotel = await Hotel.findByPk(hotelId);
      if (!hotel) {
        throw noEncontrado("Hotel");
      }
    }

    const startDate = datos.start_date ?? seasonExist.start_date;
    const endDate = datos.end_date ?? seasonExist.end_date;
    if (endDate < startDate) {
      throw solicitudInvalida("Datos inválidos", {
        end_date: "La fecha de fin debe ser mayor o igual a la fecha de inicio",
      });
    }

    const status = datos.status ?? seasonExist.status;
    if (status === "ACTIVE") {
      const existentes = await Season.findAll({
        where: { hotel_id: hotelId, status: "ACTIVE" },
      });
      const solape = buscarSolape(
        { start_date: startDate, end_date: endDate },
        existentes,
        seasonExist.id,
      );
      if (solape) {
        throw conflicto(
          `La temporada se solapa con "${solape.name}" (${solape.start_date} a ${solape.end_date})`,
        );
      }
    }

    await seasonExist.update({
      ...datos,
      hotel_id: hotelId,
    });
    res.status(200).json(seasonExist);
  }

  public async deleteSeason(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const seasonToDelete = await Season.findByPk(id);
    if (!seasonToDelete || !puedeVerHotel(req, seasonToDelete.hotel_id)) {
      throw noEncontrado("Temporada");
    }

    await seasonToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
