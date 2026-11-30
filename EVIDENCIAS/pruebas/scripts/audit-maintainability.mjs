// Pruebas No Funcionales de Mantenibilidad
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const REPO = path.resolve(import.meta.dirname, "../../..");
const FRONTEND = path.join(REPO, "app/frontend");
const BACKEND = path.join(REPO, "app/backend");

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

function walk(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", "dist", "target", ".git"].includes(entry.name)) continue;
      walk(full, exts, out);
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

console.log("=== AUDITORIA DE MANTENIBILIDAD ===");
console.log(`Fecha: ${new Date().toISOString()}\n`);

check("MNT-01", "Tipado estricto TypeScript sin errores (tsc --noEmit)", () => {
  execSync("npx tsc --noEmit", { cwd: FRONTEND, stdio: "pipe" });
  return "0 errores de tipos en frontend";
});

check("MNT-02", "Build de produccion de frontend limpio (pnpm build)", () => {
  execSync("pnpm build", { cwd: FRONTEND, stdio: "pipe" });
  const distFiles = fs.readdirSync(path.join(FRONTEND, "dist"));
  return `Build OK (${distFiles.length} entradas en dist/)`;
});

check("MNT-03", "Separacion en capas del backend (domain, repository, service, web, dto, config)", () => {
  const base = path.join(BACKEND, "src/main/java/co/graciaosorio/clinica");
  const expected = ["config", "domain", "dto", "repository", "service", "web"];
  const missing = expected.filter((d) => !fs.existsSync(path.join(base, d)));
  if (missing.length) throw new Error(`Faltan paquetes: ${missing.join(", ")}`);
  const javaFiles = walk(base, [".java"]);
  return `${expected.length}/6 capas presentes, ${javaFiles.length} archivos .java`;
});

check("MNT-04", "Versionado de esquema de base de datos con migraciones Flyway (V1..V7)", () => {
  const migDir = path.join(BACKEND, "src/main/resources/db/migration");
  const files = fs.readdirSync(migDir).filter((f) => /^V\d+__.*\.sql$/.test(f)).sort();
  if (files.length < 2) throw new Error(`Solo ${files.length} migraciones encontradas`);
  return `${files.length} migraciones secuenciales (${files[0]} .. ${files[files.length - 1]})`;
});

check("MNT-05", "Tamano de archivos fuente (umbral <= 400 lineas por archivo)", () => {
  const feFiles = walk(path.join(FRONTEND, "src"), [".ts", ".tsx"]).filter((f) => !f.includes(".test."));
  const beFiles = walk(path.join(BACKEND, "src/main/java"), [".java"]);
  const all = [...feFiles, ...beFiles];
  const oversized = all
    .map((f) => ({ rel: path.relative(REPO, f), lines: fs.readFileSync(f, "utf8").split(/\r?\n/).length }))
    .filter((x) => x.lines > 400)
    .sort((a, b) => b.lines - a.lines);
  if (oversized.length > 0) {
    throw new Error(
      `${oversized.length} archivos superan 400 lineas (complejidad alta): ` +
      oversized.map((o) => `${o.rel} (${o.lines}L)`).join(", ")
    );
  }
  return `Todos los ${all.length} archivos fuente tienen <= 400 lineas`;
});

check("MNT-06", "Ausencia de deuda tecnica explicita (TODO / FIXME) en codigo fuente", () => {
  const all = [
    ...walk(path.join(FRONTEND, "src"), [".ts", ".tsx"]),
    ...walk(path.join(BACKEND, "src/main/java"), [".java"]),
  ];
  const hits = [];
  for (const f of all) {
    const text = fs.readFileSync(f, "utf8");
    const m = text.match(/\b(TODO|FIXME|HACK)\b/g);
    if (m) hits.push(`${path.relative(REPO, f)} (${m.length})`);
  }
  if (hits.length > 0) throw new Error(`Marcadores encontrados: ${hits.join(", ")}`);
  return `0 marcadores TODO/FIXME/HACK en ${all.length} archivos`;
});

const passed = results.filter((r) => r.status === "PASA").length;
const failed = results.filter((r) => r.status === "FALLA").length;
console.log(`\nRESUMEN MANTENIBILIDAD: ${passed}/${results.length} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
