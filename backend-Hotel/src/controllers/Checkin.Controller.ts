import { Request, Response } from "express";
import { Checkin } from "../models/Checkin";
import { listarRegistrosEstancia } from "../services/reservas";

export class CheckinController {
  public async getAllCheckins(req: Request, res: Response) {
    const checkins = await listarRegistrosEstancia(Checkin, req);
    res.status(200).json(checkins);
  }
}
