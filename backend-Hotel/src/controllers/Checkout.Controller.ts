import { Request, Response } from "express";
import { Checkout } from "../models/Checkout";
import { listarRegistrosEstancia } from "../services/reservas";

export class CheckoutController {
  public async getAllCheckouts(req: Request, res: Response) {
    const checkouts = await listarRegistrosEstancia(Checkout, req);
    res.status(200).json(checkouts);
  }
}
