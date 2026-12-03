import { Request, Response } from "express";
import { Op, WhereOptions } from "sequelize";
import {
  idParamSchema,
  rateCreateSchema,
  rateListQuerySchema,
  rateUpdateSchema,
} from "../domain/catalogo";
import { conflicto, noEncontrado } from "../http/errores";
import { hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Rate, RateI } from "../models/Rate";
import { RoomType, RoomTypeI } from "../models/RoomType";
import { Season, SeasonI } from "../models/Season";

type RateConRelaciones = Rate & {
  Season?: Season;
  RoomType?: RoomType;
};

function serializarRate(rate: Rate) {
  const data = rate.toJSON() as RateI & {
    Season?: SeasonI;
    RoomType?: RoomTypeI;
  };
  const { Season: season, RoomType: roomtype, ...rest } = data;
  return {
    ...rest,
    season: season ?? null,
    roomtype: roomtype ?? null,
  };
}

export class RateController {
  public async getAllRates(req: Request, res: Response) {
    const query = validar(rateListQuerySchema, req.query);
    const where: WhereOptions<RateI> = {
      status: query.status ?? "ACTIVE",
    };

    if (query.season_id !== undefined) {
      where.season_id = query.season_id;
    }
    if (query.roomtype_id !== undefined) {
      where.roomtype_id = query.roomtype_id;
    }

    const rates = await Rate.findAll({
      where,
      include: [
        {
          model: Season,
          where: { hotel_id: hotelActivo(req) },
          required: true,
        },
        { model: RoomType },
      ],
      order: [["id", "ASC"]],
    });
    res.status(200).json(rates.map(serializarRate));
  }

  public async getRateById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const rate = (await Rate.findByPk(id, {
      include: [{ model: Season }, { model: RoomType }],
    })) as RateConRelaciones | null;

    if (!rate || !rate.Season || !puedeVerHotel(req, rate.Season.hotel_id)) {
      throw noEncontrado("Tarifa");
    }

    res.status(200).json(serializarRate(rate));
  }

  public async createRate(req: Request, res: Response) {
    const datos = validar(rateCreateSchema, req.body);

    const season = await Season.findByPk(datos.season_id);
    if (!season || !puedeVerHotel(req, season.hotel_id)) {
      throw noEncontrado("Temporada");
    }

    const roomType = await RoomType.findByPk(datos.roomtype_id);
    if (!roomType) {
      throw noEncontrado("Tipo de habitación");
    }

    const status = datos.status ?? "ACTIVE";
    if (status === "ACTIVE") {
      const existente = await Rate.findOne({
        where: {
          season_id: datos.season_id,
          roomtype_id: datos.roomtype_id,
          status: "ACTIVE",
        },
      });
      if (existente) {
        throw conflicto(
          "Ya existe una tarifa activa para esta temporada y tipo de habitación",
        );
      }
    }

    const newRate = await Rate.create({
      ...datos,
      status,
    });

    const cargada = await Rate.findByPk(newRate.id, {
      include: [{ model: Season }, { model: RoomType }],
    });
    res.status(201).json(serializarRate(cargada ?? newRate));
  }

  public async updateRate(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(rateUpdateSchema, req.body);

    const rateExist = (await Rate.findByPk(id, {
      include: [{ model: Season }],
    })) as RateConRelaciones | null;

    if (
      !rateExist ||
      !rateExist.Season ||
      !puedeVerHotel(req, rateExist.Season.hotel_id)
    ) {
      throw noEncontrado("Tarifa");
    }

    const seasonId = datos.season_id ?? rateExist.season_id;
    if (seasonId !== rateExist.season_id) {
      const nuevaSeason = await Season.findByPk(seasonId);
      if (!nuevaSeason || !puedeVerHotel(req, nuevaSeason.hotel_id)) {
        throw noEncontrado("Temporada");
      }
    }

    const roomtypeId = datos.roomtype_id ?? rateExist.roomtype_id;
    if (roomtypeId !== rateExist.roomtype_id) {
      const roomType = await RoomType.findByPk(roomtypeId);
      if (!roomType) {
        throw noEncontrado("Tipo de habitación");
      }
    }

    const status = datos.status ?? rateExist.status;
    if (status === "ACTIVE") {
      const existente = await Rate.findOne({
        where: {
          season_id: seasonId,
          roomtype_id: roomtypeId,
          status: "ACTIVE",
          id: { [Op.ne]: rateExist.id },
        },
      });
      if (existente) {
        throw conflicto(
          "Ya existe una tarifa activa para esta temporada y tipo de habitación",
        );
      }
    }

    await rateExist.update(datos);

    const cargada = await Rate.findByPk(rateExist.id, {
      include: [{ model: Season }, { model: RoomType }],
    });
    res.status(200).json(serializarRate(cargada ?? rateExist));
  }

  public async deleteRate(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const rateToDelete = (await Rate.findByPk(id, {
      include: [{ model: Season }],
    })) as RateConRelaciones | null;

    if (
      !rateToDelete ||
      !rateToDelete.Season ||
      !puedeVerHotel(req, rateToDelete.Season.hotel_id)
    ) {
      throw noEncontrado("Tarifa");
    }

    await rateToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
