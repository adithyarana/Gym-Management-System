import type { Router } from "express";
import express, { type ErrorRequestHandler } from "express";

export function createApp(checkDatabase: () => Promise<void>, routes?: Router, webhook?: Router) {
  const app = express();
  app.disable("x-powered-by");
  if(webhook) app.use("/api/whatsapp/webhook",webhook);
  app.use("/api/admin/payment-qr",express.json({limit:"1450kb"}));
  app.use("/api/owner/import",express.json({limit:"3mb"}));
  app.use("/api/owner/reminders",express.json({limit:"1450kb"}));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      await checkDatabase();
      res.json({ status: "ok", database: "connected" });
    } catch {
      res.status(503).json({ status: "degraded", database: "unavailable" });
    }
  });

  if (routes) app.use("/api", routes);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status;
    if (Number.isInteger(status) && status >= 400 && status < 500) {
      res.status(status).json({ error: "Invalid request" });
      return;
    }
    console.error("Unexpected API error", error.name);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(handleError);
  return app;
}
