# García & Osorio

Con Docker Desktop abierto, ejecuta este comando desde la carpeta que contiene `compose.yaml`:

```sh
docker compose up --build -d --wait
```

Abre <http://localhost:8090>. Compose ejecuta Nginx con el frontend, Spring Boot y PostgreSQL. Nginx reenvía `/api` al backend. PostgreSQL usa un volumen propio y Flyway carga los datos simulados al preparar la base.

`docker compose down` detiene los servicios y conserva los datos. La base de esta instalación está separada de la base que pueda estar usando tu Spring Boot local.

Si el puerto 8090 está ocupado, configura `CLINIC_PORT` en un archivo `.env` junto a `compose.yaml`.

## Preparar un despliegue con HTTPS

Usa un proyecto y un volumen separados de la demo. Configura `DB_PASSWORD` con al menos 16 caracteres y `CLINIC_HTTPS_ORIGIN` con el origen público exacto (por ejemplo, `https://clinica.example`). En el primer arranque, proporciona también `CLINIC_ADMIN_PASSWORD` y `CLINIC_STAFF_PASSWORD` con dos contraseñas distintas de 16 a 128 caracteres. Después de inicializar las cuentas puedes quitar estas dos variables.

```sh
docker compose -p gracia-produccion -f compose.yaml -f compose.production.yaml up --build -d --wait
```

El perfil de producción activa las cookies seguras y deja el frontend accesible por loopback. Configura un proxy HTTPS con certificado válido hacia `127.0.0.1:8090`. Conserva el encabezado `Host` público y aplica límites de login por IP en ese proxy, donde se conoce la dirección del cliente. Antes de incorporar pacientes reales, retira los registros de demostración del volumen de producción.
