import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ArchivoPista } from "../geometria/index.js";
import { arrancarServidorDesdeCli } from "./arranque.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repo = join(__dirname, "../..");
const datosPista = JSON.parse(readFileSync(join(repo, "data/pista-1.json"), "utf8")) as ArchivoPista;
const puerto = Number(process.env.PORT ?? "3001");

await arrancarServidorDesdeCli({ puerto, datosPista });