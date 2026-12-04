import { Application } from "express";
import { DashboardController } from "../controllers/Dashboard.Controller";
import { authMiddleware } from "../middleware/auth";

export class DashboardRoutes {
  public dashboardController: DashboardController = new DashboardController();

  public routes(app: Application): void {
    app
      .route("/api/dashboard")
      .get(authMiddleware, this.dashboardController.getDashboard);
  }
}
