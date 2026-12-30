import { app } from "./app";
import { env } from "./config/env";
import { closeDb } from "./db";

const shutdown = async () => {
  await app.stop();
  await closeDb();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

app.listen(env.PORT, (server) => {
  console.log(
    `Server running at http://${server.hostname}:${server.port}`,
  );
});
