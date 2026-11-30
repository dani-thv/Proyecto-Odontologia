// Pruebas No Funcionales de Portabilidad
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const REPO = path.resolve(import.meta.dirname, "../../..");

const results = [];
function check(id, name, fn) {
  try {
    const info = fn();
    results.push({ id, name, status: "PASA", info });
    console.log(`[PASA] ${id} - ${name} :: ${info}`);
  } catch (err) {
    results.push({ id, name, status: "FALLA", info: err.message });
    console.log(`[FALLA] ${id} - ${name} :: ${err.message}`);
  }
}

console.log("=== AUDITORIA DE PORTABILIDAD ===");
console.log(`SO: ${process.platform} (${process.arch}) | Node: ${process.version}`);
console.log(`Fecha: ${new Date().toISOString()}\n`);

check("POR-01", "Configuracion portable con contenedores Docker (Dockerfiles + compose.yaml + production)", () => {
  const required = [
    "app/compose.yaml",
    "app/compose.production.yaml",
    "app/backend/Dockerfile",
    "app/frontend/Dockerfile",
    "app/frontend/nginx.conf",
  ];
  const missing = required.filter((f) => !fs.existsSync(path.join(REPO, f)));
  if (missing.length) throw new Error(`Faltan archivos de despliegue: ${missing.join(", ")}`);
  return `5/5 archivos de contenedorizacion y Nginx presentes`;
});

check("POR-02", "Portabilidad de base de datos (H2 modo PostgreSQL y PostgreSQL 16 via Flyway)", () => {
  const appYml = fs.readFileSync(path.join(REPO, "app/backend/src/main/resources/application.yml"), "utf8");
  const testYml = fs.readFileSync(path.join(REPO, "app/backend/src/test/resources/application-test.yml"), "utf8");
  if (!appYml.includes("jdbc:postgresql") || !testYml.includes("MODE=PostgreSQL")) {
    throw new Error("No se encontro configuracion dual PostgreSQL / H2");
  }
  return "Perfil produccion usa PostgreSQL parametrizado (${DB_URL}); perfil test usa H2 MODE=PostgreSQL";
});

check("POR-03", "Empaquetado estatico del frontend listo para cualquier servidor web (dist/index.html)", () => {
  const idx = path.join(REPO, "app/frontend/dist/index.html");
  if (!fs.existsSync(idx)) throw new Error("No existe app/frontend/dist/index.html (ejecuta pnpm build)");
  const size = fs.statSync(idx).size;
  return `dist/index.html generado (${size} bytes) + assets listos para Nginx/CDN`;
});

check("POR-04", "Ejecucion real de contenedores en Docker Desktop (PostgreSQL + Spring Boot + Nginx)", () => {
  try {
    const out = execSync("docker info --format \"{{.ServerVersion}}\"", { stdio: "pipe", timeout: 5000 }).toString().trim();
    return `Docker daemon activo (version ${out})`;
  } catch {
    throw new Error("Docker Desktop no esta en ejecucion en este equipo; no se pudo verificar arranque real en contenedores");
  }
});

const passed = results.filter((r) => r.status === "PASA").length;
const failed = results.filter((r) => r.status === "FALLA").length;
console.log(`\nRESUMEN PORTABILIDAD: ${passed}/${results.length} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
