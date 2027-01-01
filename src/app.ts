import { Elysia } from "elysia";
import { healthRoutes } from "./routes/health";
import { usersRoutes } from "./routes/users-route";

export const app = new Elysia()
  .get("/", () => ({
    name: "belajar-vibe-coding",
    status: "ok",
  }))
  .use(healthRoutes)
  .use(usersRoutes);

export type App = typeof app;
