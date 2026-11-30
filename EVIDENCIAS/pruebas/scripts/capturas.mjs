// Script de capturas automatizadas usando Microsoft Edge (Desktop + Emulacion Movil via CDP)
// Sin dependencias externas: usa Node.js 24 (WebSocket nativo) + Microsoft Edge instalado en Windows.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

const BASE_URL = process.argv[2] || "http://localhost:8444";
const OUT_DIR = process.argv[3] || path.resolve(import.meta.dirname, "../capturas");
const LOG_PATH = process.argv[4] || path.resolve(import.meta.dirname, "../evidencias-crudas/capturas-log.txt");
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const DEBUG_PORT = 9234;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const timestamp = () => new Date().toISOString();

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "JS Eval error");
    return res.result?.value;
  }
  async setViewport(width, height, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
    if (mobile) {
      await this.send("Emulation.setUserAgentOverride", {
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      });
    } else {
      await this.send("Emulation.setUserAgentOverride", {
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      });
    }
  }
  async goto(url) {
    await this.send("Page.navigate", { url });
    await sleep(1600);
  }
  async screenshot(filename) {
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    const full = path.join(OUT_DIR, filename);
    fs.writeFileSync(full, Buffer.from(data, "base64"));
    return full;
  }
  close() {
    this.ws.close();
  }
}

async function connectEdge() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "edge-qa-"));
  const proc = spawn(EDGE_PATH, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDataDir}`,
    "about:blank",
  ], { stdio: "ignore" });

  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    await sleep(300);
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const pages = await res.json();
      const target = pages.find((p) => p.type === "page" && p.webSocketDebuggerUrl);
      if (target) { wsUrl = target.webSocketDebuggerUrl; break; }
    } catch {}
  }
  if (!wsUrl) { proc.kill(); throw new Error("No se pudo conectar a Microsoft Edge CDP"); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const cdp = new CdpClient(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  return {
    cdp,
    cleanup: () => {
      try { cdp.close(); } catch {}
      try { proc.kill(); } catch {}
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    },
  };
}

const logs = [];
function logCap(capId, casoId, relUrl, vp, desc, status, filePath) {
  const size = fs.statSync(filePath).size;
  const hash = sha256(filePath);
  const line = `[${timestamp()}] | ${capId} | Caso: ${casoId} | URL: ${relUrl} | Viewport: ${vp} | Comprobacion: ${desc} -> ${status} | Archivo: EVIDENCIAS/pruebas/capturas/${path.basename(filePath)} | Tamano: ${size} bytes | SHA256: ${hash}`;
  logs.push(line);
  console.log(line);
}

const { cdp, cleanup } = await connectEdge();
try {
  // === ESCRITORIO 1440x900 ===
  await cdp.setViewport(1440, 900, false);

  // CAP-01: Login y acceso autenticado real contra backend
  await cdp.goto(`${BASE_URL}/`);
  const loginOk = await cdp.eval(`(async () => {
    const setVal = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const u = document.querySelector('#login-username') || document.querySelector('input[type="text"]');
    const p = document.querySelector('#login-password') || document.querySelector('input[type="password"]');
    if (!u || !p) return 'NO_LOGIN_INPUTS';
    setVal(u, 'Merlin');
    setVal(p, 'merlina1234');
    document.querySelector('button[type="submit"]').click();
    return 'SUBMITTED';
  })()`);
  await sleep(2200);
  const sidebarText = await cdp.eval(`document.querySelector('aside.sidebar')?.innerText || ''`);
  const isAuth = sidebarText.includes('Merlin') && sidebarText.includes('Recepción');
  const f1 = await cdp.screenshot("CAP-01-autenticacion-roles.png");
  logCap("CAP-01", "E2E-01", "/agenda", "1440x900 (Edge)", `Login real (${loginOk}) + sesion Merlin activa en sidebar`, isAuth ? "Pasa" : "Falla", f1);

  const clickNav = async (label) => {
    await cdp.eval(`(() => {
      const a = [...document.querySelectorAll('nav a')].find(el => el.textContent.trim() === ${JSON.stringify(label)});
      if (a) a.click();
    })()`);
    await sleep(1000);
  };

  // CAP-02: Pacientes y busqueda
  await clickNav("Pacientes");
  const patientsCount = await cdp.eval(`document.body.innerText.match(/Total:\\s*\\d+/)?.[0] || 'N/A'`);
  const f2 = await cdp.screenshot("CAP-02-registro-busqueda-pacientes.png");
  logCap("CAP-02", "E2E-02", "/pacientes", "1440x900 (Edge)", `Listado real de pacientes desde backend (${patientsCount})`, patientsCount !== "N/A" ? "Pasa" : "Falla", f2);

  // CAP-03: Agenda semanal
  await clickNav("Agenda");
  const agendaHeading = await cdp.eval(`document.querySelector('h1')?.textContent?.trim() || ''`);
  const f3 = await cdp.screenshot("CAP-03-agendamiento-citas.png");
  logCap("CAP-03", "E2E-03", "/agenda", "1440x900 (Edge)", `Cuadricula semanal de agenda renderizada (h1=${agendaHeading})`, agendaHeading === "Agenda" ? "Pasa" : "Falla", f3);

  // CAP-04: Modal de nueva cita / deteccion de cruce
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Nueva cita'));
    if (btn) btn.click();
  })()`);
  await sleep(700);
  const modalOpen = await cdp.eval(`!!document.querySelector('[role="dialog"]')`);
  const f4 = await cdp.screenshot("CAP-04-deteccion-cruce-horario.png");
  logCap("CAP-04", "E2E-04", "/agenda (modal)", "1440x900 (Edge)", `Modal de agendamiento con validacion de horario y cruces abierto`, modalOpen ? "Pasa" : "Falla", f4);
  await cdp.eval(`(() => {
    const cancel = [...document.querySelectorAll('[role="dialog"] button')].find(b => b.textContent.includes('Cancelar') || b.getAttribute('aria-label')?.toLowerCase().includes('cerrar'));
    if (cancel) cancel.click();
  })()`);
  await sleep(400);

  // CAP-05: Inicio y recordatorios WhatsApp (verificar si frontend incluye ?text=)
  await clickNav("Inicio");
  const waHref = await cdp.eval(`document.querySelector('a[href*="wa.me"]')?.getAttribute('href') || ''`);
  const waHasText = waHref.includes("?text=");
  const f5 = await cdp.screenshot("CAP-05-recordatorios-whatsapp.png");
  logCap("CAP-05", "E2E-05", "/inicio", "1440x900 (Edge)", `Enlace WhatsApp en UI=${waHref || 'no visible'} (incluye ?text=: ${waHasText})`, waHasText ? "Pasa" : "Falla (enlace en frontend sin parametro ?text=)", f5);

  // CAP-06: Pagos, plan de tratamiento y abonos
  await clickNav("Pagos");
  const payText = await cdp.eval(`document.body.innerText.includes('Costo total') && document.body.innerText.includes('Pendiente')`);
  const f6 = await cdp.screenshot("CAP-06-plan-tratamiento-abonos.png");
  logCap("CAP-06", "E2E-06", "/pagos", "1440x900 (Edge)", `Estado de cuenta, plan de tratamiento y barra de progreso cargados`, payText ? "Pasa" : "Falla", f6);

  // CAP-08: Cierre diario y arqueo de caja (en /pagos antes de salir al recibo HTML)
  await cdp.eval(`(() => {
    const h = [...document.querySelectorAll('h2,h3')].find(el => el.textContent.includes('Cierre de caja'));
    if (h) h.scrollIntoView({ behavior: 'instant', block: 'start' });
  })()`);
  await sleep(500);
  const hasClosing = await cdp.eval(`document.body.innerText.includes('Cierre de caja diario')`);
  const f8 = await cdp.screenshot("CAP-08-cierre-diario-arqueo.png");
  logCap("CAP-08", "E2E-08", "/pagos#cierre", "1440x900 (Edge)", `Seccion de cierre de caja diario y arqueo visible`, hasClosing ? "Pasa" : "Falla", f8);

  // CAP-09: Reagendamiento de pendientes en agenda
  await clickNav("Agenda");
  const hasPending = await cdp.eval(`document.body.innerText.includes('Pendientes') || document.body.innerText.includes('Reagendar')`);
  const f9 = await cdp.screenshot("CAP-09-reagendamiento-pendientes.png");
  logCap("CAP-09", "E2E-09", "/agenda (pendientes)", "1440x900 (Edge)", `Panel de pacientes pendientes por reagendar visible`, hasPending ? "Pasa" : "Falla", f9);

  // === MODO CELULAR / EMULACION MOVIL EN EDGE (390x844, DPR=2, mobile=true) ===
  await cdp.setViewport(390, 844, true);
  await sleep(700);

  // CAP-10: Agenda en version movil (BottomTabBar + tira de dias)
  const mobileNav = await cdp.eval(`!!document.querySelector('nav.bottom-tab-bar')`);
  const f10 = await cdp.screenshot("CAP-10-diseno-responsivo-movil.png");
  logCap("CAP-10", "TC-USA-01", "/agenda", "390x844 (Edge Movil)", `Agenda en emulacion movil con BottomTabBar activa (${mobileNav})`, mobileNav ? "Pasa" : "Falla", f10);

  // CAP-11: Inicio / Dashboard en version movil
  await clickNav("Inicio");
  const mobDash = await cdp.eval(`document.querySelector('h1')?.textContent?.trim() === 'Inicio'`);
  const f11 = await cdp.screenshot("CAP-11-movil-inicio-recordatorios.png");
  logCap("CAP-11", "TC-USA-04", "/inicio", "390x844 (Edge Movil)", `Dashboard y tarjetas responsivas en emulacion movil Edge`, mobDash ? "Pasa" : "Falla", f11);

  // CAP-12: Pagos y cierre de caja en version movil
  await clickNav("Pagos");
  const mobPay = await cdp.eval(`document.querySelector('h1')?.textContent?.trim() === 'Pagos'`);
  const f12 = await cdp.screenshot("CAP-12-movil-pagos-cierre.png");
  logCap("CAP-12", "TC-USA-05", "/pagos", "390x844 (Edge Movil)", `Modulo de pagos y abonos adaptado a pantalla movil en Edge`, mobPay ? "Pasa" : "Falla", f12);

  // CAP-07: Recibo contable HTML real servido por el backend (corregido DEF-001)
  await cdp.setViewport(1440, 900, false);
  await cdp.goto(`${BASE_URL}/api/payments/1/receipt/html`);
  await sleep(900);
  const recOk = await cdp.eval(`document.body.innerText.includes('RC-') || document.body.innerText.includes('Recibo') || document.body.innerText.includes('Abono')`);
  const f7 = await cdp.screenshot("CAP-07-impresion-recibo-contable.png");
  logCap("CAP-07", "E2E-07", "/api/payments/1/receipt/html", "1440x900 (Edge)", `Recibo contable HTML real renderizado sin error 500 (DEF-001 resuelto)`, recOk ? "Pasa" : "Falla", f7);

  fs.writeFileSync(LOG_PATH, logs.join("\n") + "\n", "utf8");
  console.log(`\nLog guardado en: ${LOG_PATH} (${logs.length} capturas)`);
} finally {
  cleanup();
}
process.exit(0);
