# INFORME DE CUMPLIMIENTO FINAL DEL PLAN DE RIESGOS
## Aplicación web de agendamiento de citas y control administrativo de abonos financieros clasificados por profesional clínico — Odontología García & Osorio

---

### Control del Documento

| Campo | Detalle |
|---|---|
| **Documento** | Informe de Seguimiento y Cumplimiento Final del Plan de Riesgos |
| **Proyecto** | Sistema de Agendamiento de Citas y Control de Abonos — Odontología García & Osorio |
| **Cliente / Sede** | Centro Privado Odontología García & Osorio (Av. 9E N° 11-89, Barrio La Riviera, Cúcuta) |
| **Documento Base** | `ENTREGAS/PLAN_RIESGOS.pdf` y línea base de `ENTREGAS/METRICAS.docx` |
| **Fecha de Cierre** | 12 de diciembre de 2026 |
| **Equipo Responsable** | Carla Daniela Martinez Panqueva (Líder / Documentación / Frontend), Didier Andre Vesga Fuentes (Full-Stack), Kevin Sebastian Medina Nava (Backend) |

---

## 1. Propósito y Alcance

Este informe documenta el grado de cumplimiento real de los **14 riesgos (`R01` a `R14`)** definidos en el Plan de Riesgos del proyecto al cierre del desarrollo y despliegue (12 de diciembre de 2026). Cada riesgo se contrasta con:

1. La **evaluación inicial** registrada en fase de diseño (`ENTREGAS/METRICAS.docx`, donde el índice de cobertura fue de 64 %).
2. Las **medidas implementadas** en el código fuente, la base de datos y la infraestructura desplegada (Firebase Hosting + AWS EC2 con Docker, Caddy, Spring Boot y PostgreSQL).
3. Las **evidencias verificables** de pruebas automatizadas, auditorías técnicas y pruebas realizadas con el cliente.

> **Nota sobre la validación con el cliente:** El cliente probó el sistema y el equipo registró evidencias fotográficas de la sesión y de los ajustes incorporados (edición de teléfono y desactivación lógica de pacientes), aunque no se suscribió un acta formal firmada. Este hecho queda documentado con transparencia en los riesgos correspondientes (`R07` y `R08`).

---

## 2. Resumen Ejecutivo de Cumplimiento

Comparación entre la línea base de diseño (`METRICAS.docx`) y el estado real al cierre del proyecto:

| Estado de Cumplimiento | Ponderación | Evaluación Inicial (Diseño) | Evaluación Final (Cierre) | Variación |
|---|:---:|:---:|:---:|:---:|
| **Cumplido** | 1,0 | 5 | **8** | +3 |
| **Cumplido parcialmente** | 0,5 | 8 | **5** | -3 |
| **No cumplido** | 0,0 | 1 | **1** | 0 |
| **Total de riesgos** | — | **14** | **14** | — |
| **Índice de cobertura / EED** | `E / 14` | **64,3 %** (`9,0 / 14`) | **75,0 %** (`10,5 / 14`) | **+10,7 %** |

### Distribución por prioridad al cierre

| Prioridad | Total | Cumplidos | Cumplidos parcialmente | No cumplidos |
|---|:---:|:---:|:---:|:---:|
| **Alta** (`R01`–`R07`) | 7 | 3 (`R02`, `R03`, `R07`) | 4 (`R01`, `R04`, `R05`, `R06`) | 0 |
| **Media** (`R08`–`R13`) | 6 | 4 (`R08`, `R09`, `R10`, `R13`) | 1 (`R11`) | 1 (`R12`) |
| **Baja** (`R14`) | 1 | 1 (`R14`) | 0 | 0 |
| **Total** | **14** | **8** | **5** | **1** |

Ningún riesgo de prioridad **Alta** quedó sin controles técnicos activos; los 4 riesgos altos en estado parcial cuentan con sus controles principales implementados y verificados, dejando documentadas las brechas residuales concretas.

---

## 3. Matriz de Cumplimiento Final del Plan de Riesgos (`R01`–`R14`)

| ID | Riesgo | Prioridad | Estado Inicial | Estado Final | Acciones Implementadas y Evidencia Verificada | Brecha Residual / Acción Recomendada |
|---|---|---|---|---|---|---|
| **R01** | Indisponibilidad de internet o del servicio, especialmente los sábados (`RNF03`, `RF17`) | Alta | Parcial | **Cumplido parcialmente** | Sistema desplegado en nube (Firebase Hosting + AWS EC2 con Docker/Caddy por HTTPS). Horario programado en `app/deploy/aws-demo-schedule.yaml` (L–S 07:30 a 19:15, cubriendo sábados). Endpoints de salud verificados (`/api/health=200`, `/actuator/health=UP` en `audit-reliability-report.txt`), pantalla de reconexión (`ConnectionScreen.test.tsx`) y acceso móvil operativo (`CAP-10` a `CAP-12`). | Sin modo offline nativo; ante caída total de conectividad se mantiene la contingencia documentada (datos móviles o bitácora temporal en papel). |
| **R02** | Falla eléctrica o daño del computador principal (`RNF03`, `RF17`) | Alta | Cubierto | **Cumplido** | Aplicación web responsiva accesible desde cualquier navegador de celular o equipo alterno sin instalación local. Verificada en Microsoft Edge móvil 390×844 (`CAP-10`, `CAP-11`, `CAP-12`) con datos almacenados en servidor remoto (AWS EC2), independientes del equipo de recepción. | Ninguna crítica. Mantener la recomendación de UPS/protector eléctrico en sede. |
| **R03** | Doble agendamiento o conflicto al insertar una urgencia (`RF04`, `RF05`, `RF08`) | Alta | Parcial | **Cumplido** | Validación de disponibilidad y detección de cruces en backend (`AppointmentService.java`, `ClinicSchedule.java`) y selector de fecha/hora en 24h en frontend (`AppointmentDatePicker.tsx`, `AppointmentTimePicker.tsx`) con agendas independientes por profesional. Creación transaccional de plan + primera cita. Verificado en pruebas backend (58/58), E2E API (`e2e-api-report.txt`), `CAP-04-deteccion-cruce-horario.png` y 15 lecturas concurrentes (`FIA-03`). | Ninguna crítica. |
| **R04** | Descuadre de pagos, abonos o cierre de caja (`RF10`–`RF15`) | Alta | Cubierto | **Cumplido parcialmente** | Saldo pendiente calculado automáticamente desde la vista SQL `patient_balance`, validación de abonos positivos sin exceder saldo (`PaymentService.java`), cuenta consolidada por paciente, discriminación por profesional y método/banco, campo monetario COP unificado (`CopInput.tsx`), recibos HTML imprimibles (`CAP-07`) y cierre diario con arqueo automático (`CashClosingService.java`, `CAP-08`, `CAP-12`). | No se implementó la validación automática del abono inicial mínimo del 50 % en rehabilitación (`FALLO-02` / `RF12`) ni tabla de auditoría de modificaciones (`FALLO-07`). |
| **R05** | Pérdida, corrupción o eliminación accidental de datos (`RNF05`, `RI12`) | Alta | Parcial | **Cumplido parcialmente** | Volumen EBS cifrado en EC2 (`SEGURIDAD-DEL-DESPLIEGUE-AWS.md`), respaldo manual verificado en EC2 antes de `V12` y scripts locales de backup/restore (`app/database/README.md`). Eliminación lógica (`active = false` en `V12__patient_active.sql`) con confirmación explícita (`ConfirmDialog.tsx`, `CAP-PA08`) que preserva citas, tratamientos y pagos (`PA-08`). Restricción por roles (`SEC-05`). | Falta automatizar respaldos periódicos programados con pruebas de restauración (`FIA-04` / `FALLO-04`) y agregar bitácora de auditoría en BD (`FALLO-07` / `RI12`). |
| **R06** | Acceso no autorizado a datos personales o registros financieros (`RF01`, `RNF04`) | Alta | Parcial | **Cumplido parcialmente** | Spring Security (`ApiSecurity.java`) con cookies `HttpOnly`, `Secure`, `SameSite=None; Partitioned` en producción, protección CSRF (`X-CSRF-TOKEN`), contraseñas con hash PBKDF2 + salt (`V4__user_accounts.sql`), invalidación de sesión al cerrar (`HTTP 204` → `HTTP 401`), RBAC (`ROLE_ADMIN` / `ROLE_STAFF`), cabeceras de seguridad y CORS restringido. Verificado en `audit-security-report.txt` (7/8) y en línea con `seguridad-en-linea.json` (**11/11 conformes, 0 fallos**). | Falta implementar rate limiting / bloqueo tras intentos fallidos en `/api/auth/login` (`SEC-08` / `FALLO-05`, delegado al proxy/WAF) y auditoría en BD (`FALLO-07`). |
| **R07** | Baja adopción o rechazo por dificultad de uso (`RNF01`, `RNF02`) | Alta | Cubierto | **Cumplido** | Interfaz en español, flujos simples con código de colores por estado similar a la libreta física y navegación móvil inferior. 5/5 pruebas de usabilidad aprobadas (`CAP-10` a `CAP-12`, `Modal.test.tsx`, `ServerErrors.test.tsx`). El cliente probó el sistema con acompañamiento y evidencias fotográficas, incorporando sus observaciones de uso (`PA-07`, `PA-08`). | Formalizar un acta de aceptación firmada si la clínica o la entrega académica lo requieren posteriormente. |
| **R08** | Cambios de alcance o requisitos durante el desarrollo (Proceso incremental) | Media | Parcial | **Cumplido** | El enfoque incremental permitió integrar mejoras surgidas de las revisiones y la demostración al cliente (selector de fecha/hora, vista conjunta de profesionales, cuenta consolidada en Pagos, edición y desactivación de pacientes) sin desestabilizar el núcleo. Cada mejora quedó documentada con criterios de verificación en `app/README.md` y `PRUEBAS-DE-ACEPTACION-PACIENTES.md`, bajo control en GitHub (168 commits). | Consolidar criterios de aceptación en un documento único firmado al pasar a operación definitiva. |
| **R09** | Rendimiento insuficiente o incompatibilidad en móvil y navegadores (`RNF01`, `RNF06`) | Media | Cubierto | **Cumplido** | Prueba de carga con `k6` (`k6-loadtest-report.txt`, 10 VUs, 15 s, 1.502 peticiones): **0 % errores** y **p95 = 6,83 ms** (meta SRS: ≤ 6 s). Verificación visual y funcional en Microsoft Edge (escritorio 1440×900 y móvil 390×844) y Brave; auditoría de portabilidad 4/4 (`audit-portability-report.txt`). | Ninguna crítica. |
| **R10** | Migración inicial incompleta o duplicada de pacientes y pagos en papel (`RI02`–`RI10`) | Media | No cubierto | **Cumplido** | Validación de cédula única en backend/BD (`PF-01`) e inicio en limpio acordado para evitar duplicados de papel. Se ejecutó el script transaccional `app/deploy/deactivate-demo-patients.sql` con guarda de seguridad, dejando el entorno AWS con **0 pacientes activos**, 31 fichas de demostración inactivas y 12 pagos de ejemplo conservados (`PRUEBAS-DE-ACEPTACION-PACIENTES.md`). | Ninguna crítica. Conservar las libretas físicas como respaldo histórico durante la transición. |
| **R11** | Recordatorios no registrados o citas sin confirmación oportuna (`RF07`, `RF16`) | Media | Cubierto | **Cumplido parcialmente** | Panel de recordatorios en `Inicio` sincronizado desde backend (`ReminderService.java`, migración `V11__appointment_reminders.sql`), cálculo de próxima jornada hábil (salto de sábado/domingo a lunes), registro persistente de confirmación o descarte y acciones directas por cita (`app/README.md`, `e2e-api-report.txt`). | Corregir `whatsappHref()` en `app/frontend/src/utils/format.ts` para incluir el parámetro `?text=` prellenado en el enlace de la UI (`FALLO-03` / `CAP-05`). |
| **R12** | Asignación incorrecta del especialista sugerido (`RF03`) | Media | Parcial | **No cumplido** | La regla automática de sugerencia de especialista por edad y motivo de consulta (`RF03`) no fue implementada en el código (`FALLO-01` en `INFORME-DE-EJECUCION.md`). Operativamente se mitiga permitiendo selección directa y edición del especialista en el formulario y en la vista conjunta de Agenda. | Implementar la tabla de reglas de sugerencia editable por edad/motivo si la clínica prioriza automatizar este paso en una versión posterior. |
| **R13** | Ausencia de integrante o capacidad insuficiente del equipo de desarrollo | Media | Parcial | **Cumplido** | División modular por capas (backend Java / frontend React), documentación técnica actualizada (`SRS.pdf`, `Diseño del Sistema.docx`, `METODOLOGIA_ESTRUCTURA.pdf`, `app/README.md`), control de versiones en GitHub (168 commits, estrategia de ramas `main`/`develop`/`feature/*`), seguimiento en Jira y cronograma cerrado al 12 de diciembre de 2026 (`Proyecto Odontologia2 - cierre 12 dic.pod`). | Ninguna. Riesgo cerrado con la entrega del proyecto. |
| **R14** | Evento externo grave que afecte la sede o la continuidad del proyecto | Baja | Parcial | **Cumplido** | Código fuente, documentación, diagramas y evidencias respaldados de forma remota en GitHub (`dani-thv/Proyecto-Odontologia`), gestión en Jira en la nube y aplicación desplegada en infraestructura cloud externa a la sede (Firebase Hosting + AWS EC2). | Ninguna crítica. |

---

## 4. Hallazgos Abiertos y Plan de Acción Post-Entrega

De los 14 riesgos evaluados, **5 riesgos parciales** y **1 no cumplido** dejan acciones concretas y priorizadas para una fase de estabilización en producción:

1. **Respaldos automáticos y pruebas de restauración (`R05` / `FIA-04`):** Programar copias diarias cifradas de PostgreSQL (AWS Backup o `pg_dump` automatizado a S3) y registrar una prueba de restauración periódica.
2. **Protección contra fuerza bruta en login (`R06` / `SEC-08`):** Configurar límite de intentos por IP en Caddy o delante de la API (CloudFront + AWS WAF), tal como se recomienda en `SEGURIDAD-DEL-DESPLIEGUE-AWS.md`.
3. **Auditoría de modificaciones en base de datos (`R04`, `R05`, `R06` / `RI12`):** Añadir bitácora de usuario y marca de tiempo para ediciones de pagos, citas y desactivaciones de pacientes.
4. **Mensaje prellenado en enlace WhatsApp desde la UI (`R11` / `FALLO-03`):** Conectar el texto ya generado por el backend (`whatsappUrl`) en el botón de WhatsApp del frontend (`format.ts`).
5. **Reglas de negocio pendientes (`R04` / `RF12` y `R12` / `RF03`):** Evaluar con la clínica si desean activar el bloqueo automático del 50 % en rehabilitación y la sugerencia automática de especialista, o mantener el criterio manual actual.

---

## 5. Conclusión

El Plan de Riesgos se cumplió con una cobertura global verificada del **75,0 % (`10,5 / 14`)**, mejorando en **+10,7 puntos porcentuales** respecto a la evaluación inicial de diseño (`64,3 %`). Los riesgos más críticos para la operación diaria de la clínica —disponibilidad en horario laboral, prevención de doble agendamiento, cálculo automático de saldos y cierre de caja, seguridad de acceso HTTPS/CSRF/RBAC, limpieza de datos para inicio en producción y usabilidad móvil— cuentan con controles implementados, probados sobre el sistema real y validados en sesión práctica con el cliente. Las brechas residuales quedan identificadas, documentadas y acotadas con acciones claras de mitigación.
