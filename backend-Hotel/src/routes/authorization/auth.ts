import { Application } from "express";
import rateLimit from "express-rate-limit";
import { AuthController } from "../../controllers/authorization/auth.controller";
import { authMiddleware } from "../../middleware/auth";

export class AuthRoutes {
  public authController: AuthController = new AuthController();

  public routes(app: Application): void {
    const loginLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Demasiados intentos, espera unos minutos" },
    });

    app.route("/api/auth/login")
      .post(loginLimiter, this.authController.login);

    app.route("/api/auth/refresh")
      .post(this.authController.refresh);

    app.route("/api/auth/logout")
      .post(authMiddleware, this.authController.logout);

    app.route("/api/auth/me")
      .get(authMiddleware, this.authController.me);
  }
}
