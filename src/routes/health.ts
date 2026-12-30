import { Elysia, status } from "elysia";
import { checkDatabaseConnection } from "../db";

export const healthRoutes = new Elysia({ name: "health-routes" }).get(
  "/health",
  async () => {
    const database = await checkDatabaseConnection();
    const isHealthy = database.status === "connected";

    const payload = {
      status: isHealthy ? "ok" : "degraded",
      database,
      timestamp: new Date().toISOString(),
    };

    if (!isHealthy) {
      return status(503, payload);
    }

    return payload;
  },
);
