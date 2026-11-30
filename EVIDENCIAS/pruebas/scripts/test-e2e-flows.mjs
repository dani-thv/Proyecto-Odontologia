// Pruebas de Sistema (E2E) reales contra la API Spring Boot en http://localhost:8080
// Ejecuta el ciclo completo de negocio: Salud -> CSRF -> Login -> Pacientes -> Citas -> Cruce 409 -> Recordatorios -> Plan y Abono -> Recibo HTML/JSON -> Cierre de caja -> Logout

const BASE = process.env.API_BASE || "http://localhost:8080";

class HttpSession {
  constructor() {
    this.cookies = new Map();
    this.csrf = null;
  }

  _storeCookies(res) {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of raw) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }

  _cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  async fetchCsrf() {
    const res = await this.req("GET", "/api/auth/csrf");
    if (res.status !== 200) throw new Error(`CSRF endpoint retorno ${res.status}`);
    this.csrf = res.body;
    return this.csrf;
  }

  async req(method, path, body) {
    const headers = {};
    const cookie = this._cookieHeader();
    if (cookie) headers["Cookie"] = cookie;
    if (method !== "GET" && method !== "HEAD" && this.csrf) {
      headers[this.csrf.headerName] = this.csrf.token;
    }
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this._storeCookies(res);
    const ct = res.headers.get("content-type") || "";
    const parsed = ct.includes("json")
      ? await res.json().catch(() => null)
      : await res.text().catch(() => "");
    return { status: res.status, headers: res.headers, body: parsed };
  }
}

const results = [];
async function test(id, name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    results.push({ id, name, status: "PASA", ms: Date.now() - start, detail: detail || "OK" });
    console.log(`[PASA] ${id} - ${name} (${Date.now() - start}ms)${detail ? " :: " + detail : ""}`);
  } catch (err) {
    results.push({ id, name, status: "FALLA", ms: Date.now() - start, detail: err.message });
    console.log(`[FALLA] ${id} - ${name} (${Date.now() - start}ms) :: ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const session = new HttpSession();
let createdPatientId = null;
let createdPlanId = null;
let createdPaymentId = null;

console.log("=== PRUEBAS DE SISTEMA E2E (API REAL) ===");
console.log(`Target: ${BASE}`);
console.log(`Fecha: ${new Date().toISOString()}\n`);

await test("SYS-E2E-01", "Healthcheck del backend (/api/health)", async () => {
  const r = await session.req("GET", "/api/health");
  assert(r.status === 200, `Esperaba 200, recibio ${r.status}`);
  return `HTTP 200 (${JSON.stringify(r.body)})`;
});

await test("SYS-E2E-02", "Autenticacion con CSRF y sesion (Merlin)", async () => {
  await session.fetchCsrf();
  const r = await session.req("POST", "/api/auth/login", { username: "Merlin", password: "merlina1234" });
  assert(r.status === 200, `Login fallo con ${r.status}: ${JSON.stringify(r.body)}`);
  assert(r.body.username === "Merlin" && r.body.role === "secretaria", "Perfil inesperado");
  await session.fetchCsrf(); // refrescar CSRF tras cambio de sesion
  return `Sesion creada para ${r.body.name} (${r.body.roleLabel})`;
});

await test("SYS-E2E-03", "Resumen del dashboard y catalogos (/api/dashboard/summary, /api/doctors, /api/treatments)", async () => {
  const dash = await session.req("GET", "/api/dashboard/summary");
  assert(dash.status === 200, `dashboard/summary retorno ${dash.status}`);
  const docs = await session.req("GET", "/api/doctors");
  assert(docs.status === 200 && Array.isArray(docs.body) && docs.body.length >= 2, "Sin doctores");
  const treats = await session.req("GET", "/api/treatments");
  assert(treats.status === 200 && Array.isArray(treats.body) && treats.body.length > 0, "Sin tratamientos");
  return `${docs.body.length} doctores, ${treats.body.length} tratamientos, ${dash.body.totalPatients} pacientes`;
});

await test("SYS-E2E-04", "Registro de paciente y rechazo de cedula duplicada (409)", async () => {
  const cedula = `99${Date.now().toString().slice(-8)}`;
  const create = await session.req("POST", "/api/patients", {
    name: "Paciente Prueba E2E",
    cedula,
    phone: "3001112233",
    doctorId: "carlos",
  });
  assert(create.status === 201, `Esperaba 201, recibio ${create.status}: ${JSON.stringify(create.body)}`);
  createdPatientId = create.body.id;

  const dup = await session.req("POST", "/api/patients", {
    name: "Paciente Duplicado",
    cedula,
    phone: "3009998877",
    doctorId: "carlos",
  });
  assert(dup.status === 409, `Esperaba 409 por cedula duplicada, recibio ${dup.status}`);
  return `Creado ID=${createdPatientId}, duplicado rechazado con 409`;
});

await test("SYS-E2E-05", "Agendamiento de cita valida y deteccion de cruce horario (409)", async () => {
  assert(createdPatientId, "Requiere paciente creado");
  const date = "2026-12-10"; // jueves habil
  const c1 = await session.req("POST", "/api/appointments", {
    patientId: createdPatientId,
    patient: "Paciente Prueba E2E",
    doctorId: "carlos",
    treatment: "Valoracion E2E",
    date,
    startHour: 15,
    startMin: 0,
    durationMin: 60,
    status: "confirmed",
  });
  assert(c1.status === 201, `Esperaba 201, recibio ${c1.status}: ${JSON.stringify(c1.body)}`);

  const c2 = await session.req("POST", "/api/appointments", {
    patientId: createdPatientId,
    patient: "Paciente Prueba E2E",
    doctorId: "carlos",
    treatment: "Cruce E2E",
    date,
    startHour: 15,
    startMin: 30,
    durationMin: 60,
    status: "confirmed",
  });
  assert(c2.status === 409, `Esperaba 409 por cruce, recibio ${c2.status}`);
  return `Cita ID=${c1.body.id} agendada; solapamiento 15:30 bloqueado con 409`;
});

await test("SYS-E2E-06", "Recordatorios con enlace WhatsApp (?text=) en API", async () => {
  const r = await session.req("GET", "/api/reminders");
  assert(r.status === 200, `Esperaba 200, recibio ${r.status}`);
  assert(Array.isArray(r.body) && r.body.length > 0, "Sin recordatorios");
  const hasWa = r.body.every((x) => typeof x.whatsappUrl === "string" && x.whatsappUrl.includes("wa.me/57") && x.whatsappUrl.includes("?text="));
  assert(hasWa, "Algun recordatorio no incluye whatsappUrl con ?text=");
  return `${r.body.length} recordatorios con enlace wa.me + ?text= valido`;
});

await test("SYS-E2E-07", "Plan de tratamiento, registro de abono y calculo de saldo", async () => {
  assert(createdPatientId, "Requiere paciente creado");
  const plan = await session.req("POST", "/api/treatment-plans", {
    patientId: createdPatientId,
    concept: "Ortodoncia E2E",
    totalCost: 850000,
  });
  assert(plan.status === 201, `Plan fallo con ${plan.status}: ${JSON.stringify(plan.body)}`);
  createdPlanId = plan.body.id;

  const pay = await session.req("POST", `/api/treatment-plans/${createdPlanId}/payments`, {
    date: "2026-12-10",
    concept: "Abono inicial E2E",
    amount: 500000,
    method: "Efectivo",
  });
  assert(pay.status === 201, `Abono fallo con ${pay.status}: ${JSON.stringify(pay.body)}`);
  assert(pay.body.pending === 350000, `Saldo esperado 350000, recibido ${pay.body.pending}`);
  createdPaymentId = pay.body.payments[0]?.id;

  const overpay = await session.req("POST", `/api/treatment-plans/${createdPlanId}/payments`, {
    date: "2026-12-10",
    concept: "Sobreabono",
    amount: 999999,
    method: "Efectivo",
  });
  assert(overpay.status === 422, `Esperaba 422 por sobreabono, recibio ${overpay.status}`);
  return `Plan=${createdPlanId}, abono=$500.000, saldo=$350.000, sobreabono=422`;
});

await test("SYS-E2E-08", "Generacion de recibo contable JSON y HTML (verifica correccion DEF-001)", async () => {
  assert(createdPaymentId, "Requiere abono creado");
  const jsonRec = await session.req("GET", `/api/payments/${createdPaymentId}/receipt`);
  assert(jsonRec.status === 200, `Recibo JSON fallo con ${jsonRec.status}`);
  const htmlRec = await session.req("GET", `/api/payments/${createdPaymentId}/receipt/html`);
  assert(htmlRec.status === 200, `Recibo HTML fallo con ${htmlRec.status}`);
  assert(typeof htmlRec.body === "string" && htmlRec.body.includes("<!DOCTYPE html>"), "HTML invalido");
  return `Recibo ${jsonRec.body.receiptNumber} generado en JSON (200) y HTML (200)`;
});

await test("SYS-E2E-09", "Cierre diario de caja con arqueo (/api/cash-closing)", async () => {
  const r = await session.req("GET", "/api/cash-closing?date=2026-12-10&countedCash=470000");
  assert(r.status === 200, `Esperaba 200, recibio ${r.status}`);
  assert(r.body.expectedCash >= 500000, `Efectivo esperado inconsistente: ${r.body.expectedCash}`);
  return `Total=${r.body.total}, efectivoEsperado=${r.body.expectedCash}, diferencia=${r.body.cashDifference}`;
});

await test("SYS-E2E-10", "Cierre de sesion (DELETE /api/auth/session) invalida acceso posterior", async () => {
  const del = await session.req("DELETE", "/api/auth/session");
  assert(del.status === 204, `Esperaba 204, recibio ${del.status}`);
  const after = await session.req("GET", "/api/patients");
  assert(after.status === 401, `Esperaba 401 tras logout, recibio ${after.status}`);
  return "Logout 204 y acceso posterior bloqueado con 401";
});

const passed = results.filter((r) => r.status === "PASA").length;
const failed = results.filter((r) => r.status === "FALLA").length;
console.log(`\nRESUMEN E2E: ${passed}/${results.length} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
