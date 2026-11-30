# INFORME DE EJECUCIÓN DE PRUEBAS DE SOFTWARE
## Sistema de Gestión Clínica y Control Administrativo de Abonos
### Centro Privado Odontología García & Osorio (Cúcuta)

---

### Control de Documento

| Campo | Detalle |
|---|---|
| **Documento** | Informe de Ejecución de Pruebas de Software (Actualizado) |
| **Proyecto** | Sistema de Agendamiento de Citas y Control de Abonos García & Osorio |
| **Sede Clínica** | Avenida 9E N° 11-89, Barrio La Riviera, Cúcuta, Colombia |
| **Versión Evaluada** | Versión actual en desarrollo (post-v1.0 con Spring Security, migraciones V1..V7 y UI responsiva) |
| **Fecha Real de Ejecución** | 29 de noviembre de 2026 |
| **Elaboró** | **Kevin Sebastian Medina Nava** & **Didier Andre Vesga Fuentes** |
| **Revisó y Aprobó** | **Carla Daniela Martinez Panqueva** (Líder de Proyecto) |
| **Nota de Alcance** | Las pruebas de aceptación con la secretaria quedan pendientes para la sesión presencial. |

---

## 1. Resumen General de Resultados (29/11/2026)

Todas las pruebas fueron ejecutadas sobre el código real del proyecto, sin inventar ni maquillar resultados. Lo que falló quedó anotado con su causa real.

| Tipo de Prueba | Herramienta / Suite | Total | Pasaron | Fallaron | % Éxito | Evidencia Cruda |
|---|---|:---:|:---:|:---:|:---:|---|
| **Unitarias (Backend)** | JUnit 5 (5 clases) | 20 | 20 | 0 | 100% | `backend-surefire-report.txt` |
| **Unitarias (Frontend)** | Vitest (9 archivos, incluye `treatments.test.ts` nuevo) | 48 | 48 | 0 | 100% | `frontend-vitest-report.txt` |
| **De Integración (Backend)** | Spring Boot + MockMvc + H2 + Flyway | 34 | 34 | 0 | 100% | `backend-surefire-report.txt` |
| **De Integración (Frontend)** | Vitest + Testing Library (3 archivos) | 11 | 11 | 0 | 100% | `frontend-vitest-report.txt` |
| **Funcionales (UI + SRS)** | Vitest (5 pantallas) + 2 RF no implementados | 30 | 28 | 2 | 93.3% | `frontend-vitest-report.txt` / `CASOS-DE-PRUEBA.xlsx` |
| **De Sistema (E2E API)** | `test-e2e-flows.mjs` contra backend real | 10 | 10 | 0 | 100% | `e2e-api-report.txt` |
| **De Sistema (E2E UI Edge)** | `capturas.mjs` en Microsoft Edge + backend real | 9 | 8 | 1 | 88.9% | `capturas-log.txt` / `CAP-01..CAP-09` |
| **No Funcional: Fiabilidad** | `audit-reliability.mjs` + `ConnectionScreen.test.tsx` | 5 | 4 | 1 | 80.0% | `audit-reliability-report.txt` |
| **No Funcional: Eficiencia y Rendimiento** | `k6` (`k6-loadtest.js`, 10 VUs, 15s, 1.502 reqs) | 1 | 1 | 0 | 100% | `k6-loadtest-report.txt` |
| **No Funcional: Usabilidad** | Edge Móvil (390x844) + `Modal.test.tsx` + `ServerErrors.test.tsx` | 5 | 5 | 0 | 100% | `CAP-10..CAP-12` / `capturas-log.txt` |
| **No Funcional: Seguridad** | `audit-security.js` contra backend real | 8 | 7 | 1 | 87.5% | `audit-security-report.txt` |
| **No Funcional: Mantenibilidad** | `audit-maintainability.mjs` (`tsc`, build, capas, tamaño) | 6 | 5 | 1 | 83.3% | `audit-maintainability-report.txt` |
| **No Funcional: Portabilidad** | `audit-portability.mjs` (Docker, H2/PG, Nginx, dist/) | 4 | 4 | 0 | 100% | `audit-portability-report.txt` |

---

## 2. Qué se corrigió respecto a la versión v1.0

1. **Defectos del backend resueltos (`DEF-001` a `DEF-005`)**: El recibo HTML (`/api/payments/{id}/receipt/html`) ya responde HTTP 200 sin `UnknownFormatConversionException`; `FormatsTest` y las 34 pruebas de `ApiIntegrationTest` pasan 54/54.
2. **Seguridad del backend implementada (`DEF-009` resuelto parcialmente)**: Se incorporó `ApiSecurity.java` con Spring Security, sesiones `HttpOnly; SameSite=Lax`, protección CSRF (`X-CSRF-TOKEN`), control de roles (`ROLE_ADMIN` vs `ROLE_STAFF`) y hashes PBKDF2 con salt en `V4__user_accounts.sql`. Ya no hay contraseñas en texto claro en `auth.ts`.
3. **Tipado TypeScript (`DEF-010` resuelto)**: `npx tsc --noEmit` termina con 0 errores.
4. **Suite de pruebas del frontend actualizada (`DEF-006` a `DEF-008` y cambios de demo)**: Se actualizaron 8 archivos de pruebas desactualizados frente a `currentDemo.ts` (fechas dinámicas y nuevos componentes) y se añadió `treatments.test.ts` (4 pruebas nuevas). Vitest pasó de 33 fallos a **87/87 pruebas aprobadas**.
5. **Scripts reales creados y ejecutados**: Se reemplazaron los stubs de `test-e2e-flows.mjs` y `audit-security.js` por pruebas reales contra el servidor en vivo, se ejecutó `k6` realmente (`p95 = 6.83 ms`, `0%` errores en `1.502` peticiones), y se crearon `audit-reliability.mjs`, `audit-maintainability.mjs` y `audit-portability.mjs`.

---

## 3. Fallos reales que siguen abiertos (sin maquillar)

| ID | Categoría | Qué falla | Causa real confirmada |
|---|---|---|---|
| **FALLO-01** | Funcional (SRS RF03) | Sugerencia automática de especialista | No existe lógica en el código para sugerir doctor según edad y motivo. |
| **FALLO-02** | Funcional (SRS RF12) | Validación de abono inicial mínimo en rehabilitación | `PaymentService.java` solo valida que el abono sea positivo y no supere el saldo pendiente. |
| **FALLO-03** | Sistema UI (E2E-05 / CAP-05) | Enlace WhatsApp en el frontend sin mensaje prellenado | `whatsappHref()` en `app/frontend/src/utils/format.ts:14` genera `https://wa.me/57<tel>` sin `?text=...` (aunque el backend sí envía `whatsappUrl` con `?text=`). |
| **FALLO-04** | Fiabilidad (FIA-04 / RNF05) | Respaldo automático de base de datos | No existe script ni tarea programada de backup/restauración automática para PostgreSQL. |
| **FALLO-05** | Seguridad (SEC-08) | Sin límite de intentos (rate limiting) en `/api/auth/login` | 6 intentos fallidos consecutivos no reciben HTTP 429 en la aplicación (el README delega el límite por IP al proxy inverso). |
| **FALLO-06** | Mantenibilidad (MNT-05) | Archivo monolítico en frontend (> 400 líneas) | `app/frontend/src/screens/Payments.tsx` tiene **652 líneas**, dificultando su lectura y mantenimiento. |
| **FALLO-07** | Trazabilidad BD (RNF07) | Auditoría de cambios en base de datos | No existen tablas de bitácora/auditoría (`created_by`, `updated_by`, log de cambios). |

---

## 4. Evidencias Visuales en Microsoft Edge (Escritorio y Modo Celular)

Todas las capturas fueron tomadas conectando el frontend compilado (`vite preview`) contra el backend real (Spring Boot + H2 modo PostgreSQL) en Microsoft Edge:

| ID | Caso | Viewport | Resultado | Archivo |
|:---:|:---:|---|:---:|---|
| **CAP-01** | E2E-01 | 1440×900 (Edge) | Pasa | `capturas/CAP-01-autenticacion-roles.png` |
| **CAP-02** | E2E-02 | 1440×900 (Edge) | Pasa | `capturas/CAP-02-registro-busqueda-pacientes.png` |
| **CAP-03** | E2E-03 | 1440×900 (Edge) | Pasa | `capturas/CAP-03-agendamiento-citas.png` |
| **CAP-04** | E2E-04 | 1440×900 (Edge) | Pasa | `capturas/CAP-04-deteccion-cruce-horario.png` |
| **CAP-05** | E2E-05 | 1440×900 (Edge) | **Falla** (sin `?text=` en UI) | `capturas/CAP-05-recordatorios-whatsapp.png` |
| **CAP-06** | E2E-06 | 1440×900 (Edge) | Pasa | `capturas/CAP-06-plan-tratamiento-abonos.png` |
| **CAP-07** | E2E-07 | 1440×900 (Edge) | Pasa (recibo HTML real) | `capturas/CAP-07-impresion-recibo-contable.png` |
| **CAP-08** | E2E-08 | 1440×900 (Edge) | Pasa | `capturas/CAP-08-cierre-diario-arqueo.png` |
| **CAP-09** | E2E-09 | 1440×900 (Edge) | Pasa | `capturas/CAP-09-reagendamiento-pendientes.png` |
| **CAP-10** | TC-USA-01 | 390×844 (Edge Móvil) | Pasa | `capturas/CAP-10-diseno-responsivo-movil.png` |
| **CAP-11** | TC-USA-04 | 390×844 (Edge Móvil) | Pasa | `capturas/CAP-11-movil-inicio-recordatorios.png` |
| **CAP-12** | TC-USA-05 | 390×844 (Edge Móvil) | Pasa | `capturas/CAP-12-movil-pagos-cierre.png` |
