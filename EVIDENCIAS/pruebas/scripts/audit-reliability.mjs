// Pruebas No Funcionales de Fiabilidad contra el backend HTTP real
const BASE = process.env.API_BASE || "http://localhost:8080";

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
const assert = (c, m) => { if (!c) throw new Error(m); };

console.log("=== AUDITORIA DE FIABILIDAD ===");
console.log(`Target: ${BASE}`);
console.log(`Fecha: ${new Date().toISOString()}\n`);

await check("FIA-01", "Disponibilidad de endpoints de salud (/api/health y /actuator/health)", async () => {
  const h1 = await fetch(`${BASE}/api/health`);
  const h2 = await fetch(`${BASE}/actuator/health`);
  assert(h1.status === 200, `/api/health=${h1.status}`);
  assert(h2.status === 200, `/actuator/health=${h2.status}`);
  const b2 = await h2.json();
  assert(b2.status === "UP", `Actuator status=${b2.status}`);
  return `/api/health=200, /actuator/health=${b2.status}`;
});

// Autenticar para pruebas de tolerancia a fallos de entrada
const jar = new Map();
const store = (r) => {
  for (const c of (r.headers.getSetCookie ? r.headers.getSetCookie() : [])) {
    const [p] = c.split(";");
    const i = p.indexOf("=");
    if (i > 0) jar.set(p.slice(0, i).trim(), p.slice(i + 1).trim());
  }
};
const cookie = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
const csrf1 = await fetch(`${BASE}/api/auth/csrf`);
store(csrf1);
const c1 = await csrf1.json();
const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: cookie(), [c1.headerName]: c1.token },
  body: JSON.stringify({ username: "Merlin", password: "merlina1234" }),
});
store(login);
const csrf2 = await fetch(`${BASE}/api/auth/csrf`, { headers: { Cookie: cookie() } });
store(csrf2);
const c2 = await csrf2.json();

await check("FIA-02", "Tolerancia a entradas malformadas sin error 500 (JSON roto y recurso inexistente)", async () => {
  const badJson = await fetch(`${BASE}/api/patients`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie(), [c2.headerName]: c2.token },
    body: "{esto-no-es-json",
  });
  assert(badJson.status === 400, `JSON invalido devolvio ${badJson.status}, se esperaba 400`);

  const notFound = await fetch(`${BASE}/api/patients/999999`, {
    headers: { Cookie: cookie() },
  });
  assert(notFound.status === 404, `ID inexistente devolvio ${notFound.status}, se esperaba 404`);
  return `JSON malformado=400, recurso inexistente=404 (sin 500)`;
});

await check("FIA-03", "Consistencia ante 15 lecturas concurrentes de /api/patients", async () => {
  const reqs = Array.from({ length: 15 }, () =>
    fetch(`${BASE}/api/patients`, { headers: { Cookie: cookie() } })
  );
  const resps = await Promise.all(reqs);
  const all200 = resps.every((r) => r.status === 200);
  assert(all200, `Algunas peticiones fallaron: ${resps.map((r) => r.status).join(",")}`);
  const bodies = await Promise.all(resps.map((r) => r.json()));
  const counts = new Set(bodies.map((b) => b.length));
  assert(counts.size === 1, `Conteo inconsistente de pacientes: ${[...counts].join(",")}`);
  return `15/15 HTTP 200 con conteo identico (${[...counts][0]} pacientes)`;
});

await check("FIA-04", "Respaldo automatico programado de base de datos (RNF05)", async () => {
  // Verificacion honesta: existe script reset-demo.sql pero no hay job/script de backup automatico de PostgreSQL
  throw new Error("No implementado en codigo: no existe script ni tarea programada de respaldo/restauracion automatica (RNF05)");
});

const passed = results.filter((r) => r.status === "PASA").length;
const failed = results.filter((r) => r.status === "FALLA").length;
console.log(`\nRESUMEN FIABILIDAD: ${passed}/${results.length} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
