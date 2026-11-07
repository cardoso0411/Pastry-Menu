import { config } from "dotenv";
import { fileURLToPath } from "node:url";
// Explicit paths work from the repository root, workspace scripts and compiled server.
config({ path: fileURLToPath(new URL("../.env.backend", import.meta.url)) });
config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });
