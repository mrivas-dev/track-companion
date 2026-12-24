import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repo = join(__dirname, "..");

const portVite = process.env.VITE_PORT ?? "5273";
const portApi = process.env.PORT ?? "3001";

const hijos = [];

function lanzar(comando, args, env = {}) {
  const proc = spawn(comando, args, {
    cwd: repo,
    stdio: "inherit",
    env: { ...process.env, PORT: portApi, ...env },
  });
  proc.on("exit", (code) => {
    for (const h of hijos) {
      if (h !== proc && !h.killed) h.kill("SIGTERM");
    }
    process.exit(code ?? 0);
  });
  hijos.push(proc);
  return proc;
}

async function esperarApi() {
  const url = `http://127.0.0.1:${portApi}/api/health`;
  for (let intento = 0; intento < 60; intento += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // API aún no escucha
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`La API no respondió en ${url}`);
}

lanzar("npx", ["tsx", "src/servidor/arranque-cli.ts"]);
await esperarApi();
lanzar("npm", ["run", "dev", "--", "--port", portVite, "--strictPort"], { PORT: portApi });

// Mantener el proceso vivo mientras hijos corren
await new Promise(() => {});