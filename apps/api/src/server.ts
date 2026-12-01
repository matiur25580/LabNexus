import { app } from "./app.js";
import { env } from "./config/env.js";
import mongoose from "mongoose";

async function start() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const server = app.listen(env.API_PORT, () => console.info(`LabNexus API listening on port ${env.API_PORT}`));
  const shutdown = async () => server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
start().catch((error: unknown) => {
  console.error("API startup failed", error instanceof Error ? error.name : "unknown error");
  process.exit(1);
});
