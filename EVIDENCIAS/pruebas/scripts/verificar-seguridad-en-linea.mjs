// Node.js 22+. Las únicas mutaciones son abrir y cerrar la sesión de prueba.
const frontend = new URL(process.env.CLINIC_FRONTEND_URL ?? "https://odontologia-garcia-osorio.web.app");
const api = new URL(process.env.CLINIC_API_URL ?? "https://3-133-203-31.sslip.io");
const username = process.env.CLINIC_TEST_USER;
const password = process.env.CLINIC_TEST_PASSWORD;

if ([frontend, api].some((url) => url.protocol !== "https:")) {
  throw new Error("El frontend y la API deben usar HTTPS.");
}
if (Boolean(username) !== Boolean(password)) {
  throw new Error("Configura ambas variables CLINIC_TEST_USER y CLINIC_TEST_PASSWORD.");
}

let failures = 0;
const results = [];
const check = (name, passed, detail) => {
  if (!passed) failures += 1;
  results.push({ name, result: passed ? "Conforme" : "Falló", detail });
};

const request = (url, options) => fetch(url, {
  redirect: "error",
  signal: AbortSignal.timeout(10000),
  ...options,
});
const publicRequest = (path, options) => request(new URL(path, api), options);
const cookies = new Map();
const sessionRequest = async (path, { headers = {}, ...options } = {}) => {
  const cookieHeader = [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  const response = await publicRequest(path, {
    ...options,
    headers: { Origin: frontend.origin, ...(cookieHeader ? { Cookie: cookieHeader } : {}), ...headers },
  });
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(";", 1)[0];
    const splitAt = pair.indexOf("=");
    const key = pair.slice(0, splitAt);
    const value = pair.slice(splitAt + 1);
    if (/;\s*Max-Age=0(?:;|$)/i.test(header) || !value) cookies.delete(key);
    else cookies.set(key, value);
  }
  return response;
};

try {
  const [site, health, patients, session, allowed, denied, csrfMissing] = await Promise.all([
    request(frontend),
    publicRequest("/api/health"),
    publicRequest("/api/patients"),
    publicRequest("/api/auth/session"),
    publicRequest("/api/auth/session", {
      method: "OPTIONS",
      headers: { Origin: frontend.origin, "Access-Control-Request-Method": "GET" },
    }),
    publicRequest("/api/auth/session", {
      method: "OPTIONS",
      headers: { Origin: "https://example.invalid", "Access-Control-Request-Method": "GET" },
    }),
    publicRequest("/api/auth/login", {
      method: "POST",
      headers: { Origin: frontend.origin, "Content-Type": "application/json" },
      body: "{}",
    }),
  ]);
  check("Firebase Hosting por HTTPS", site.status === 200, `HTTP ${site.status}`);
  check("Salud de la API por HTTPS", health.status === 200, `HTTP ${health.status}`);
  check("Pacientes exige autenticación", patients.status === 401, `HTTP ${patients.status}`);
  check("Sesión anónima rechazada", session.status === 401, `HTTP ${session.status}`);
  check("CORS para Firebase Hosting", allowed.ok
    && allowed.headers.get("access-control-allow-origin") === frontend.origin
    && allowed.headers.get("access-control-allow-credentials") === "true", `HTTP ${allowed.status}`);
  check("CORS para un origen ajeno", denied.status === 403
    && !denied.headers.has("access-control-allow-origin"), `HTTP ${denied.status}`);
  check("Solicitud de acceso sin token CSRF", csrfMissing.status === 403, `HTTP ${csrfMissing.status}`);

  if (username && password) {
    const csrfResponse = await sessionRequest("/api/auth/csrf");
    if (!csrfResponse.ok) throw new Error(`Token CSRF: HTTP ${csrfResponse.status}`);
    const csrf = await csrfResponse.json();
    const login = await sessionRequest("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", [csrf.headerName]: csrf.token },
      body: JSON.stringify({ username, password }),
    });
    check("Inicio de sesión autorizado", login.status === 200, `HTTP ${login.status}`);
    if (login.ok) {
      const sessionCookie = login.headers.getSetCookie().find((cookie) => /^JSESSIONID=/i.test(cookie)) ?? "";
      try {
        check("Atributos de seguridad de la cookie", /;\s*Secure(?:;|$)/i.test(sessionCookie)
          && /;\s*HttpOnly(?:;|$)/i.test(sessionCookie)
          && /;\s*SameSite=None(?:;|$)/i.test(sessionCookie)
          && /;\s*Partitioned(?:;|$)/i.test(sessionCookie), "Secure, HttpOnly, SameSite=None y Partitioned");
        const authorized = await sessionRequest("/api/auth/session");
        check("Sesión autenticada disponible", authorized.status === 200, `HTTP ${authorized.status}`);
      } finally {
        const logoutCsrfResponse = await sessionRequest("/api/auth/csrf");
        if (!logoutCsrfResponse.ok) throw new Error(`Token CSRF para cierre: HTTP ${logoutCsrfResponse.status}`);
        const logoutCsrf = await logoutCsrfResponse.json();
        const previousSession = cookies.get("JSESSIONID");
        const logout = await sessionRequest("/api/auth/session", {
          method: "DELETE",
          headers: { [logoutCsrf.headerName]: logoutCsrf.token },
        });
        const after = await publicRequest("/api/auth/session", {
          headers: {
            Origin: frontend.origin,
            ...(previousSession ? { Cookie: `JSESSIONID=${previousSession}` } : {}),
          },
        });
        check("Cierre e invalidación de la sesión", Boolean(previousSession) && logout.status === 204 && after.status === 401,
          `HTTP ${logout.status}, luego HTTP ${after.status}`);
      }
    }
  } else {
    results.push({ name: "Inicio, cookie y cierre de sesión", result: "Omitido", detail: "Sin credenciales de prueba." });
  }
} catch (error) {
  check("Ejecución de la verificación", false, error.message);
}

console.log(JSON.stringify({ date: new Date().toISOString(), frontend: frontend.origin, api: api.origin, results, failures }, null, 2));
process.exitCode = failures > 0 ? 1 : 0;
