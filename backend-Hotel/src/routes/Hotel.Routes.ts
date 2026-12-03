import { Application } from "express";
import { HotelController } from "../controllers/Hotel.Controller";
import { authMiddleware } from "../middleware/auth";

export class HotelRoutes {
  public hotelController: HotelController = new HotelController();

  public routes(app: Application): void {
    app
      .route("/api/hotels")
      .get(authMiddleware, this.hotelController.getAllHotels)
      .post(authMiddleware, this.hotelController.createHotel);

    app
      .route("/api/hotels/:id")
      .get(authMiddleware, this.hotelController.getHotelById)
      .patch(authMiddleware, this.hotelController.updateHotel)
      .delete(authMiddleware, this.hotelController.deleteHotel);
  }
}
