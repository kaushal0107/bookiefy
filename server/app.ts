import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { ZodError } from "zod";
import { ApiError } from "./lib/errors.js";
import { pingPostgres } from "./db/postgres.js";
import { pingMongo } from "./db/mongo.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(",") ?? true,
      credentials: true,
    }),
  );
  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  app.get("/api/health", async (_req, res) => {
    const [postgres, mongodb] = await Promise.all([pingPostgres(), pingMongo()]);
    const healthy = postgres && mongodb;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      services: { postgres, mongodb },
      uptime: Math.round(process.uptime()),
    });
  });

  app.use((_req, _res, next) => {
    next(ApiError.notFound("No such endpoint."));
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) {
      res.status(422).json({
        error: {
          code: "validation_failed",
          message: "Please check the submitted values.",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      });
      return;
    }

    if (error instanceof ApiError) {
      res.status(error.status).json({
        error: { code: error.code, message: error.message, details: error.details },
      });
      return;
    }

    console.error("unhandled error", error);
    res.status(500).json({
      error: { code: "internal_error", message: "Something went wrong on our side." },
    });
  });

  return app;
}
