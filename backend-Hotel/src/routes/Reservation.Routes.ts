import { Application } from "express";
import { ReservationController } from "../controllers/Reservation.Controller";
import { authMiddleware } from "../middleware/auth";

export class ReservationRoutes {
  public reservationController: ReservationController = new ReservationController();

  public routes(app: Application): void {
    app
      .route("/api/reservations")
      .get(authMiddleware, this.reservationController.getAllReservations)
      .post(authMiddleware, this.reservationController.createReservation);

    // Las rutas específicas deben registrarse antes que /:id
    app
      .route("/api/reservations/quote")
      .get(authMiddleware, this.reservationController.quoteReservation);

    app
      .route("/api/reservations/availability")
      .get(authMiddleware, this.reservationController.checkAvailability);

    app
      .route("/api/reservations/:id")
      .get(authMiddleware, this.reservationController.getReservationById)
      .patch(authMiddleware, this.reservationController.updateReservation);

    app
      .route("/api/reservations/:id/confirm")
      .post(authMiddleware, this.reservationController.confirmReservation);

    app
      .route("/api/reservations/:id/cancel")
      .post(authMiddleware, this.reservationController.cancelReservation);

    app
      .route("/api/reservations/:id/check-in")
      .post(authMiddleware, this.reservationController.checkInReservation);

    app
      .route("/api/reservations/:id/check-out")
      .post(authMiddleware, this.reservationController.checkOutReservation);
  }
}
