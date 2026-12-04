# Evaluación de seguridad del despliegue en AWS

**Clínica Odontológica García & Osorio · 3 de diciembre de 2026**

Firebase Hosting sirve el frontend. La infraestructura del repositorio ubica la API de Spring Boot y PostgreSQL en contenedores de una instancia EC2 y usa Caddy para recibir el tráfico HTTPS. Esta revisión cubre la interfaz pública y la configuración declarada para ese despliegue.

## Controles comprobados

- **Verificación pública.** Firebase Hosting y el endpoint de salud de la API respondieron por HTTPS con HTTP 200. Consultar el listado de pacientes sin sesión devolvió HTTP 401. [Frontend publicado](https://odontologia-garcia-osorio.web.app/) · [Salud de la API](https://3-133-203-31.sslip.io/api/health)
- **Controles comprobados en AWS.** La instancia activa tiene entrada TCP en 80 y 443, IMDSv2 obligatorio y volumen EBS cifrado. El bucket de despliegue tiene habilitadas las cuatro opciones de bloqueo de acceso público. El respaldo y la actualización se ejecutaron mediante Systems Manager. Compose mantiene PostgreSQL dentro de la red de contenedores. [Plantilla de EC2](../../app/deploy/aws-demo.yaml) · [Compose del despliegue](../../app/compose.aws-demo.yaml) · [Controles de EC2 en AWS](https://docs.aws.amazon.com/securityhub/latest/userguide/ec2-controls.html)
- **Controles declarados por la aplicación.** Spring Security exige sesión para los recursos clínicos y valida CSRF en cambios de datos. El perfil de producción usa cookies seguras y el despliegue configura el origen permitido para las llamadas desde Firebase. [Configuración de Spring Security](../../app/backend/src/main/java/co/graciaosorio/clinica/config/ApiSecurity.java) · [Configuración de producción](../../app/compose.production.yaml)

## Mejoras aplicables al piloto

| Prioridad | Control | Aplicación y evidencia esperada |
|---|---|---|
| Antes de comenzar | Respaldo cifrado y restauración | Hacer una copia consistente de PostgreSQL y probar la restauración en una base aislada. AWS Backup o snapshots de EBS pueden complementar el respaldo de la instancia. Registrar fecha de copia, acceso y resultado de restauración. [Cifrado en AWS Backup](https://docs.aws.amazon.com/aws-backup/latest/devguide/encryption.html) |
| Antes de comenzar | Identidad, secretos y auditoría | Cada operador debería usar su propia cuenta. Registrar quién editó o desactivó un paciente, cuándo y cuál fue el identificador interno, evitando guardar documentos o teléfonos en los logs. CloudTrail aporta trazabilidad de operaciones de infraestructura. La auditoría de fichas debe implementarse en la aplicación. Evaluar almacenamiento de secretos con acceso restringido y comprobar que los artefactos de despliegue carezcan de credenciales. [CloudTrail para EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/monitor-with-cloudtrail.html) |
| Durante el piloto | Disponibilidad y registros | Los horarios de encendido y apagado están habilitados en AWS. Observar errores 5xx, espacio en disco y estado del backend durante la semana. La plantilla de Scheduler declara encendido a las 07:30 y apagado a las 19:15 de lunes a sábado, hora Colombia. Confirmar si el piloto incluye domingos o uso fuera de ese horario. [Horario declarado](../../app/deploy/aws-demo-schedule.yaml) |
| Después de validar el acceso | Protección en el perímetro | Evaluar AWS WAF delante de la API por medio de CloudFront o un Application Load Balancer, con límites de solicitudes y reglas administradas. AWS WAF se asocia al recurso frontal. Verificar que el acceso directo al origen quede restringido y repetir las pruebas de sesión y CORS desde Firebase. [Recursos protegidos por AWS WAF](https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works-resources.html) |
| Según plan y presupuesto | Detección y vulnerabilidades | GuardDuty aporta detección de actividad sospechosa. Amazon Inspector permite evaluar vulnerabilidades de la instancia EC2. Revisar cobertura, responsables de los hallazgos y costo antes de adoptarlos. [Guía de servicios de seguridad de AWS](https://docs.aws.amazon.com/pdfs/decision-guides/latest/security-on-aws-how-to-choose/security-on-aws-how-to-choose.pdf) |

Para la revisión en consola, confirmar la región en **AWS Settings → View all projects → Overview → Additional Info → Region**. El perfil del repositorio apunta a Ohio (`us-east-2`). El proyecto está en el plan gratuito. Consultar el gasto en **AWS Settings → Billing** antes de cotizar controles adicionales. La evaluación no activó servicios de pago.

## Repetir la verificación en línea

Desde la raíz del proyecto, con Node.js 22 o posterior y la API disponible, ejecuta:

```sh
node EVIDENCIAS/pruebas/scripts/verificar-seguridad-en-linea.mjs
```

El script consulta los dominios HTTPS de Firebase y de la API publicados. Comprueba el rechazo de solicitudes anónimas, la política CORS desde el origen de Firebase y un origen ajeno, y el rechazo de una solicitud de acceso sin token CSRF. Puedes configurar otro entorno HTTPS con `CLINIC_FRONTEND_URL` y `CLINIC_API_URL`.

Para verificar inicio y cierre de sesión y los atributos de la cookie, proporciona `CLINIC_TEST_USER` y `CLINIC_TEST_PASSWORD` en el entorno del proceso con una cuenta autorizada. Usa una entrada privada para inyectar la contraseña. El reporte JSON omite valores de cookies, credenciales y respuestas con datos clínicos. La ejecución solo abre y cierra una sesión de prueba.

Cada caso informa su resultado y el código HTTP cuando aplica. El proceso devuelve un código distinto de cero si alguna comprobación falla. El [resultado guardado](evidencias-crudas/seguridad-en-linea.json) registra la ejecución contra el despliegue. El límite de intentos repetidos sigue pendiente de una comprobación en un entorno de prueba aislado.

La ejecución del 3 de diciembre de 2026 a las 19:26, hora de Colombia, registró **11 comprobaciones conformes y cero fallos**. Se verificó que la API devuelve HTTP 401 al reutilizar la cookie anterior después del cierre de sesión.
