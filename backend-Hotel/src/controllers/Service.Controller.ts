import { Request, Response } from "express";
import { WhereOptions } from "sequelize";
import {
  idParamSchema,
  serviceCreateSchema,
  serviceListQuerySchema,
  serviceUpdateSchema,
} from "../domain/catalogo";
import { noEncontrado } from "../http/errores";
import { validar } from "../http/validar";
import { Service, ServiceI } from "../models/Service";

export class ServiceController {
  public async getAllServices(req: Request, res: Response) {
    const query = validar(serviceListQuerySchema, req.query);
    const where: WhereOptions<ServiceI> = {
      status: query.status ?? "ACTIVE",
    };

    if (query.category !== undefined) {
      where.category = query.category;
    }

    const services = await Service.findAll({
      where,
      order: [["id", "ASC"]],
    });
    res.status(200).json(services);
  }

  public async getServiceById(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const service = await Service.findByPk(id);
    if (!service) {
      throw noEncontrado("Servicio");
    }
    res.status(200).json(service);
  }

  public async createService(req: Request, res: Response) {
    const datos = validar(serviceCreateSchema, req.body);
    const newService = await Service.create({
      ...datos,
      status: datos.status ?? "ACTIVE",
    });
    res.status(201).json(newService);
  }

  public async updateService(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const datos = validar(serviceUpdateSchema, req.body);

    const serviceExist = await Service.findByPk(id);
    if (!serviceExist) {
      throw noEncontrado("Servicio");
    }

    await serviceExist.update(datos);
    res.status(200).json(serviceExist);
  }

  public async deleteService(req: Request, res: Response) {
    const { id } = validar(idParamSchema, req.params);
    const serviceToDelete = await Service.findByPk(id);
    if (!serviceToDelete) {
      throw noEncontrado("Servicio");
    }

    await serviceToDelete.update({ status: "INACTIVE" });
    res.status(204).send();
  }
}
