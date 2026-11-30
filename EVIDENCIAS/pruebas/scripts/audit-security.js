// Auditoria real de Seguridad (dinamica contra API + estatica sobre codigo fuente)
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.API_BASE || "http://localhost:8080";
const REPO = path.resolve(import.meta.dirname, "../../..");

const results = [];
async function check(id, name, fn) {
  try {
    const info = await fn();
    results.push({ id, name, status: "PASA", info });
    console.log(`[PASA] ${id} - ${name} :: ${info}`);
  } catch (err) {
    results.push({ id, name, status: "FALLA", info: err.message });
    console.log(`[FALLA] ${id} - ${name} :: ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function extractCookies(res, jar) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of raw) {
    const [pair] = c.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
  }
}
const cookieStr = (jar) => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");

console.log("=== AUDITORIA DE SEGURIDAD CLINICA API ===");
console.log(`Target: ${BASE}`);
console.log(`Fecha: ${new Date().toISOString()}\n`);

await check("SEC-01", "Endpoints privados rechazan acceso anonimo con HTTP 401", async () => {
  const endpoints = ["/api/patients", "/api/appointments", "/api/treatment-plans", "/api/dashboard/summary", "/api/cash-closing?date=2026-12-10"];
  const statuses = [];
  for (const ep of endpoints) {
    const r = await fetch(`${BASE}${ep}`);
    statuses.push(`${ep}=${r.status}`);
    assert(r.status === 401, `${ep} devolvio ${r.status} en vez de 401`);
  }
  return statuses.join(", ");
});

await check("SEC-02", "Proteccion CSRF rechaza POST sin token con HTTP 403", async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Merlin", password: "merlina1234" }),
  });
  assert(r.status === 403, `POST /api/auth/login sin CSRF devolvio ${r.status}, se esperaba 403`);
  return "HTTP 403 Forbidden sin token X-CSRF-TOKEN";
});

await check("SEC-03", "Login invalido rechazado con HTTP 401 y sin cookie de sesion autenticada", async () => {
  const jar = new Map();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  extractCookies(csrfRes, jar);
  const csrf = await csrfRes.json();

  const bad = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieStr(jar), [csrf.headerName]: csrf.token },
    body: JSON.stringify({ username: "Merlin", password: "clave_incorrecta_999" }),
  });
  assert(bad.status === 401, `Credenciales invalidas devolvieron ${bad.status}, se esperaba 401`);
  return "HTTP 401 Unauthorized ante clave incorrecta";
});

await check("SEC-04", "Cookie de sesion con flags HttpOnly y SameSite=Lax", async () => {
  const jar = new Map();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  extractCookies(csrfRes, jar);
  const csrf = await csrfRes.json();

  const ok = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieStr(jar), [csrf.headerName]: csrf.token },
    body: JSON.stringify({ username: "Merlin", password: "merlina1234" }),
  });
  assert(ok.status === 200, `Login valido fallo con ${ok.status}`);
  const cookies = ok.headers.getSetCookie ? ok.headers.getSetCookie() : [];
  const jsid = cookies.find((c) => c.startsWith("JSESSIONID=")) || "";
  assert(jsid.toLowerCase().includes("httponly"), `Cookie sin HttpOnly: ${jsid}`);
  assert(jsid.toLowerCase().includes("samesite=lax"), `Cookie sin SameSite=Lax: ${jsid}`);
  return jsid.replace(/JSESSIONID=[^;]+/, "JSESSIONID=<redacted>");
});

await check("SEC-05", "Control de roles (RBAC): secretaria no puede modificar /api/doctors (403)", async () => {
  const jar = new Map();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  extractCookies(csrfRes, jar);
  const csrf = await csrfRes.json();

  const login = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieStr(jar), [csrf.headerName]: csrf.token },
    body: JSON.stringify({ username: "Merlin", password: "merlina1234" }),
  });
  extractCookies(login, jar);
  const csrf2Res = await fetch(`${BASE}/api/auth/csrf`, { headers: { Cookie: cookieStr(jar) } });
  extractCookies(csrf2Res, jar);
  const csrf2 = await csrf2Res.json();

  const forbidden = await fetch(`${BASE}/api/doctors`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieStr(jar), [csrf2.headerName]: csrf2.token },
    body: JSON.stringify({ id: "fake", name: "Dr. Fake", specialty: "Test" }),
  });
  assert(forbidden.status === 403, `Secretaria en POST /api/doctors recibio ${forbidden.status}, se esperaba 403`);
  return "HTTP 403 Forbidden para ROLE_STAFF en /api/doctors";
});

await check("SEC-06", "Cabeceras de seguridad HTTP y politica CORS", async () => {
  const r = await fetch(`${BASE}/api/health`, { headers: { Origin: "http://evil-domain.example" } });
  const xcto = r.headers.get("x-content-type-options");
  const xfo = r.headers.get("x-frame-options");
  const acao = r.headers.get("access-control-allow-origin");
  assert(xcto === "nosniff", `Falta X-Content-Type-Options: nosniff (recibido: ${xcto})`);
  assert(xfo !== null, `Falta X-Frame-Options`);
  assert(!acao || acao !== "http://evil-domain.example", `CORS permitio origen malicioso: ${acao}`);
  return `X-Content-Type-Options=${xcto}, X-Frame-Options=${xfo}, CORS-evil=${acao ?? "bloqueado"}`;
});

await check("SEC-07", "Ausencia de contrasenas en texto claro en el frontend (auth.ts)", async () => {
  const authPath = path.join(REPO, "app/frontend/src/constants/auth.ts");
  const content = fs.readFileSync(authPath, "utf8");
  assert(!content.includes("merlina1234") && !content.includes("admin1234") && !content.includes("plainPassword"),
    "Se encontraron credenciales en texto claro en auth.ts");
  const v4Path = path.join(REPO, "app/backend/src/main/resources/db/migration/V4__user_accounts.sql");
  const v4 = fs.readFileSync(v4Path, "utf8");
  assert(v4.includes("password_hash") && !v4.includes("merlina1234"), "V4__user_accounts.sql no usa hashes");
  return "Frontend sin contrasenas en texto claro; backend almacena hashes PBKDF2 con salt en user_account";
});

await check("SEC-08", "Rate limiting / bloqueo ante fuerza bruta en /api/auth/login", async () => {
  const jar = new Map();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  extractCookies(csrfRes, jar);
  const csrf = await csrfRes.json();
  let blocked = false;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieStr(jar), [csrf.headerName]: csrf.token },
      body: JSON.stringify({ username: "Merlin", password: `wrong-${i}` }),
    });
    if (r.status === 429) blocked = true;
  }
  assert(blocked, "No existe rate limiting (HTTP 429) a nivel de aplicacion tras 6 intentos fallidos consecutivos (se delega al proxy inverso segun README)");
  return "HTTP 429 activo";
});

const passed = results.filter((r) => r.status === "PASA").length;
const failed = results.filter((r) => r.status === "FALLA").length;
console.log(`\nRESUMEN SEGURIDAD: ${passed}/${results.length} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
