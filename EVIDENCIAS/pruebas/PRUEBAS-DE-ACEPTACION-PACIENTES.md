# Pruebas de aceptación de la gestión de pacientes

**Clínica Odontológica García & Osorio · 3 de diciembre de 2026**

En la demostración, la cliente vio pacientes de ejemplo y preguntó cómo retirarlos antes de iniciar su prueba de siete días. La ficha tampoco ofrecía una forma de corregir el teléfono cuando un paciente cambiaba de número. Se incorporaron la edición de datos y la desactivación con confirmación. La desactivación conserva la ficha, las citas, los tratamientos y los pagos en la base de datos y retira al paciente y sus registros vinculados de los listados operativos.

## Casos de aceptación

| Caso | Pasos | Resultado esperado | Ejecución técnica |
|---|---|---|---|
| PA-07 · Editar el teléfono | Abrir **Pacientes → Ver ficha → Editar paciente**. Cambiar el teléfono y guardar. Recargar y buscar al paciente. | El formulario muestra los datos actuales. El teléfono nuevo aparece en la ficha y en la lista después de recargar. La cédula propia sigue siendo válida. | Verificado en navegador con un paciente ficticio. |
| PA-08 · Desactivar y conservar historial | Abrir la ficha, pulsar **Desactivar paciente** y cancelar. Repetir y confirmar. Buscar al paciente y recargar. | Cancelar conserva la ficha visible. Confirmar retira al paciente del listado y de la búsqueda. La base conserva el registro con `active = false` y los registros vinculados. | Cancelación, confirmación, recarga en móvil y ficha directa con respuesta 404 verificados en navegador con la API local. Conservación de la fila y del tratamiento vinculado verificada por integración con H2 y Flyway. |
| PA-09 · Iniciar la prueba de siete días | Tras desplegar ambos componentes, desactivar los registros de demostración identificados y entrar con el perfil de recepción. Revisar Pacientes, Agenda, recordatorios y Pagos. Registrar un paciente de prueba, editar su teléfono y volver a buscarlo. | Los ejemplos dejan de aparecer, sus filas permanecen en PostgreSQL y las altas nuevas quedan activas. La cliente puede repetir las operaciones con su perfil habitual. | API y frontend actualizados. En AWS se desactivaron 31 fichas identificadas como ejemplos. Se eliminaron las tres fichas adicionales de prueba y su historial vinculado con autorización expresa. PostgreSQL quedó con cero pacientes activos, 31 fichas inactivas y 12 pagos de ejemplo conservados. |

## Alta del primer paciente desde Agenda

Desde una agenda sin pacientes, se abrió una cita, se registró un paciente nuevo y se asignó un tratamiento desde su ficha. Al guardar el plan, la cita recuperó el horario seleccionado y mostró el tratamiento ya asociado. Se verificó que el formulario permite guardar la cita con ese plan. Para una cita de valoración, se puede volver desde la ficha antes de guardar un plan.

## Evidencias de la verificación local

**PA-07 · Edición del teléfono en la ficha**

![Formulario de edición con el teléfono ficticio actualizado](capturas/CAP-PA07-editar-paciente.png)

**PA-07 · Teléfono guardado y verificado tras recargar**

![Listado con el nuevo teléfono del paciente ficticio](capturas/CAP-PA07-telefono-guardado.png)

**PA-08 · Aviso antes de confirmar**

![Confirmación que informa qué se conserva al desactivar](capturas/CAP-PA08-confirmar-desactivacion.png)

**PA-08 · Búsqueda en móvil después de confirmar y recargar**

![La búsqueda del paciente ficticio desactivado devuelve un listado vacío](capturas/CAP-PA08-paciente-oculto-movil.png)

## Preparación del entorno publicado

En EC2 se verificó el respaldo de PostgreSQL, la migración `V12__patient_active.sql` y la disponibilidad de la API. El [lote inicial](../../app/deploy/deactivate-demo-patients.sql) se detuvo al encontrar tres fichas ajenas a los datos de demostración conocidos. Una segunda transacción desactivó únicamente las 31 coincidencias verificadas. Tras la confirmación, se eliminaron las otras tres fichas de prueba en una transacción y se verificó que quedaran cero pacientes activos. Firebase Hosting publicó el frontend conectado a la API actualizada. Antes del borrado definitivo se comprobó en el sitio publicado, con perfil de administrador, que las tres fichas activas cargaban, que ambas acciones están visibles y que el formulario abre con el teléfono actual. La credencial de recepción disponible para la prueba fue rechazada. La verificación con el acceso vigente queda pendiente.

En PostgreSQL local, el lote desactivó los 26 ejemplos de las migraciones y conservó los 12 pagos de ejemplo. Una segunda ejecución desactivó cero filas. También se comprobó que la transacción se cancela si encuentra un paciente activo que no coincide con los datos de demostración. En ese caso hay que identificar los registros antes de preparar el conjunto que corresponde desactivar.

## Validación durante el piloto

La aprobación corresponde a la cliente. Al cierre de los siete días, registrar la fecha, quién ejecutó cada caso, el resultado observado y cualquier incidencia con sus pasos de reproducción. Las capturas que se agreguen para la entrega académica deben usar datos ficticios u ocultar nombres, documentos y teléfonos reales.
