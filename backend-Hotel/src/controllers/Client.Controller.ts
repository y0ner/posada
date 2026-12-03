import { Request, Response } from "express";
import { Op, WhereOptions } from "sequelize";
import {
  clientCreateSchema,
  clientListQuerySchema,
  clientUpdateSchema,
  idParamSchema,
} from "../domain/catalogo";
import { conflicto, noEncontrado } from "../http/errores";
import { esAdmin, hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Client, ClientI } from "../models/Client";
import { Hotel } from "../models/Hotel";

export class ClientController {
  public async getAllClients(req: Request, res: Response) {
    const query = validar(clientListQuerySchema, req.query);
    const condiciones: WhereOptions<ClientI>[] = [
      {
        hotel_id: hotelActivo(req),
        status: query.status ?? "ACTIVE",
      },
    ];

    if (query.q) {
      const patron = `%${query.q}%`;
      condiciones.push({
        [Op.or]: [
          { first_name: { [Op.like]: patron } },
          { last_name: { [Op.like]: patron } },
          { document: { [Op.like]: patron } },
          { email: { [Op.like]: patron } },
        ],
      });
    }

    const clients = await Client.findAll({
      where: { [Op.and]: condiciones },
      order: [["id", "ASC"]],
    });
    res.status(200).json(clients);
  }

  public async getClientById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const client = await Client.findByPk(id);
    if (!client || !puedeVerHotel(req, client.hotel_id)) {
      throw noEncontrado("Cliente");
    }
    res.status(200).json(client);
  }

  public async createClient(req: Request, res: Response) {
    const datos = validar(clientCreateSchema, req.body);
    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : hotelActivo(req);

    const hotel = await Hotel.findByPk(hotelId);
    if (!hotel) {
      throw noEncontrado("Hotel");
    }

    const duplicado = await Client.findOne({
      where: { hotel_id: hotelId, document: datos.document },
    });
    if (duplicado) {
      throw conflicto(
        `Ya existe un cliente con el documento ${datos.document} en este hotel`,
      );
    }

    const newClient = await Client.create({
      ...datos,
      hotel_id: hotelId,
      status: datos.status ?? "ACTIVE",
    });
    res.status(201).json(newClient);
  }

  public async updateClient(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(clientUpdateSchema, req.body);

    const clientExist = await Client.findByPk(id);
    if (!clientExist || !puedeVerHotel(req, clientExist.hotel_id)) {
      throw noEncontrado("Cliente");
    }

    const hotelId =
      esAdmin(req) && datos.hotel_id !== undefined
        ? datos.hotel_id
        : clientExist.hotel_id;

    if (hotelId !== clientExist.hotel_id) {
      const hotel = await Hotel.findByPk(hotelId);
      if (!hotel) {
        throw noEncontrado("Hotel");
      }
    }

    const targetDocument = datos.document ?? clientExist.document;
    const duplicado = await Client.findOne({
      where: {
        hotel_id: hotelId,
        document: targetDocument,
        id: { [Op.ne]: clientExist.id },
      },
    });
    if (duplicado) {
      throw conflicto(
        `Ya existe un cliente con el documento ${targetDocument} en este hotel`,
      );
    }

    await clientExist.update({
      ...datos,
      hotel_id: hotelId,
    });
    res.status(200).json(clientExist);
  }

  public async deleteClient(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const clientToDelete = await Client.findByPk(id);
    if (!clientToDelete || !puedeVerHotel(req, clientToDelete.hotel_id)) {
      throw noEncontrado("Cliente");
    }

    await clientToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
