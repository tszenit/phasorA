import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app";
import { modelProblem, readConfig } from "./config";

const config = readConfig(process.env, resolve(dirname(fileURLToPath(import.meta.url)), "../dist"));
const server = createServer(createApp(config));
server.listen(config.port, config.host, () => {
  console.log(`PhasorA on http://${config.host}:${config.port}`);
  console.log(modelProblem(config) ?? `Model: ${config.model} (${config.provider})${config.accessCode ? ", access code required" : ""}`);
  if (!config.accessCode && !modelProblem(config) && config.host !== "127.0.0.1") console.warn("ACCESS_CODE is empty: anyone who reaches this server can spend your model credit.");
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.close(() => process.exit(0)));
