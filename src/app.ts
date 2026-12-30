import { Elysia } from "elysia";
import { healthRoutes } from "./routes/health";

export const app = new Elysia()
  .get("/", () => ({
    name: "belajar-vibe-coding",
    status: "ok",
  }))
  .use(healthRoutes);

export type App = typeof app;
