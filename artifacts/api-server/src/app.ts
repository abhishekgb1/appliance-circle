import express, { type Express } from "express";
import type { NextFunction, Request, Response } from "express";
import { resolve } from "node:path";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
const allowedOrigins = (process.env.CORS_ORIGIN ?? "").split(",").map((origin) => origin.trim()).filter(Boolean);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

const frontendPath = resolve(process.cwd(), "../appliance-circle/dist/public");
app.use(express.static(frontendPath));
app.use((req, res, next) => {
  if ((req.method !== "GET" && req.method !== "HEAD") || req.path === "/api" || req.path.startsWith("/api/")) {
    next();
    return;
  }
  res.sendFile("index.html", { root: frontendPath }, (error) => {
    if (error) next(error);
  });
});

app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  logger.error({ err: error }, "Unhandled API request error");
  res.status(500).json({
    error: "The service could not complete the request. Check the API and database configuration, then try again.",
  });
});

export default app;
