# García & Osorio

Con Docker Desktop abierto, ejecuta este comando desde la carpeta que contiene `compose.yaml`:

```sh
docker compose up --build -d --wait
```

Abre <http://localhost:8090>. Compose ejecuta Nginx con el frontend, Spring Boot y PostgreSQL. Nginx reenvía `/api` al backend. PostgreSQL usa un volumen propio y Flyway carga los datos simulados al preparar la base.

`docker compose down` detiene los servicios y conserva los datos. La base de esta instalación está separada de la base que pueda estar usando tu Spring Boot local.

Si el puerto 8090 está ocupado, configura `CLINIC_PORT` en un archivo `.env` junto a `compose.yaml`.

## Prueba funcional — Agendar una cita con un tratamiento nuevo

**Resultado antes de la corrección:** fallido. Las capturas muestran que el botón **Guardar cita** queda fuera del área visible al aparecer el acuerdo del tratamiento.

### Pasos de reproducción

1. En **Agenda**, abre **Nueva cita** en un horario disponible. Comprueba que el formulario inicial muestra **Cancelar** y **Guardar cita**.
2. Busca un paciente por nombre o cédula y selecciónalo. Para reproducir el ejemplo, busca a Andrea Morales Gómez en los datos de demostración.
3. Selecciona **Blanqueamiento** desde el catálogo para iniciar un plan nuevo. Comprueba que aparece **Acuerdo del tratamiento**, con el precio pactado, la fecha de fin prevista y el número de sesiones.
4. Comprueba si **Guardar cita** sigue visible y si puedes acceder a todos los campos del formulario.

**Resultado esperado:** el cuadro cabe en la ventana y permite desplazar sus campos. **Cancelar** y **Guardar cita** permanecen visibles. Al guardar con datos válidos, aparece la cita en la agenda con el profesional, la fecha y la hora elegidos y queda vinculada al nuevo plan.

**Causa identificada:** `AppointmentFormModal.tsx` agrega los campos del acuerdo cuando se selecciona un tratamiento para iniciar un plan. El diálogo centrado de `Modal.tsx` crece con su contenido porque `index.css` no limita su altura ni permite desplazar el cuerpo. Al superar la altura disponible, se recortan el encabezado y el pie.

### Plan de mejora y verificación

1. Limitar la altura del diálogo de citas al espacio visible, con margen alrededor y tomando como referencia la altura dinámica de la ventana (`dvh`).
2. Organizar el diálogo en tres partes. Mantener visibles el encabezado y el pie y permitir desplazamiento vertical solo en el cuerpo. Conservar la asociación del botón **Guardar cita** con el formulario.
3. Comprobar en un navegador que el encabezado y el pie quedan dentro de la ventana en escritorio y móvil, también con una ventana baja o con zoom. Recorrer los campos con teclado y verificar que las listas de pacientes, tratamientos y estado se puedan usar aunque el cuerpo tenga desplazamiento.
4. Repetir el caso con una valoración, un plan existente y un plan nuevo. En el último caso, verificar que un precio vacío muestra el mensaje de validación y que, al corregirlo y guardar, la cita aparece en la agenda. Volver a abrirla para confirmar que conserva el tratamiento y el horario.

## Plan de desarrollo — Tratamientos del paciente y agenda

### Revisión del catálogo

Los minutos de la segunda columna son los bloques actuales del sistema. Las referencias describen procedimientos y casos distintos. Cuando no hay un promedio comparable, se propone conservar el bloque de la clínica y dejarlo editable.

| Tratamiento | Agenda actual | Referencia y propuesta |
| --- | --- | --- |
| Blanqueamiento | 1 sesión de 90 min | El blanqueamiento láser suele requerir 1 cita de 60–120 min. Con férulas, el tratamiento en casa dura unas 2–6 semanas. Mantener 90 min para la modalidad en consultorio. [NHS](https://www.nhs.uk/tests-and-treatments/teeth-whitening/) |
| Control odontológico | 15 sesiones, 1 al mes, 60 min por cita | Si es revisión general, programar una revisión y acordar el siguiente control según el riesgo. El NHS indica intervalos de 3 meses a 2 años. Si corresponde a ortodoncia, crear una plantilla específica. La AAO describe 12–24 meses con aparatos y ajustes cada 4–12 semanas. Mantener las 15 sesiones mensuales como estimación editable solo si la clínica confirma que esa plantilla representa un protocolo propio. [NHS](https://www.nhs.uk/Live-well/healthy-teeth-and-gums/dental-check-ups/) · [AAO](https://aaoinfo.org/treatments/braces/) |
| Endodoncia | 1 sesión de 90 min | El NHS indica normalmente 2 o más citas de 60–120 min. Proponer 2 sesiones de 90 min como punto de partida editable, con intervalo definido por el profesional. La restauración definitiva puede requerir otra visita. [NHS](https://www.nhs.uk/tests-and-treatments/root-canal-treatment/) · [Leeds Teaching Hospitals](https://www.leedsth.nhs.uk/patients/resources/understanding-your-endodontic-root-canal-treatment/) |
| Extracción | 1 sesión de 90 min | Partir de una cita para una extracción simple, con seguimiento cuando se indique. Una extracción compleja de cordal puede tardar hasta 40 min en el procedimiento. Los 90 min actuales son un bloque operativo que se puede ajustar. [University Hospitals Sussex](https://www.uhsussex.nhs.uk/resources/wisdom-tooth-surgery/) |
| Fluorización infantil | 1 sesión de 45 min | Una aplicación por visita. La periodicidad preventiva se ajusta al riesgo de caries y puede ser semestral. Mantener el bloque editable. [AAPD](https://www.aapd.org/research/oral-health-policies--recommendations/periodicity-of-examination-preventive-dental-services-anticipatory-guidance-counseling-and-oral-treatment-for-infants-children-and-adolescents/) |
| Limpieza | 1 sesión de 60 min | Una limpieza simple puede ocupar una visita. Un modelo del NHS usa 20 min como supuesto operativo. Mantener 60 min mientras la clínica calibra su bloque y distinguir la limpieza simple de un plan periodontal. [Modelo NHS](https://healthacademy.lancsteachinghospitals.nhs.uk/app/uploads/2022/02/Carbon_modelling_within_dentistry.pdf#page=73) |
| Odontopediatría | 1 sesión de 45 min | Es una especialidad. Usar el nombre «Consulta odontopediátrica» si representa una valoración de una visita. La cantidad de citas posteriores depende del procedimiento. [AAPD](https://www.aapd.org/research/oral-health-policies--recommendations/periodicity-of-examination-preventive-dental-services-anticipatory-guidance-counseling-and-oral-treatment-for-infants-children-and-adolescents/) |
| Resina | 1 sesión de 60 min | Una restauración directa sencilla puede hacerse en una visita. El modelo del NHS usa 30 min como supuesto. Mantener el bloque editable según dientes y complejidad. [Modelo NHS](https://healthacademy.lancsteachinghospitals.nhs.uk/app/uploads/2022/02/Carbon_modelling_within_dentistry.pdf#page=73) |
| Revisión general | 1 sesión de 60 min | Una cita por valoración. Acordar el siguiente control según riesgo. Mantener el tiempo del catálogo como bloque editable. [NHS](https://www.nhs.uk/Live-well/healthy-teeth-and-gums/dental-check-ups/) |
| Sellantes dentales | 1 sesión de 45 min | Usar una cita inicial como valor operativo editable según los dientes a tratar y revisar los sellantes en controles preventivos. [AAPD](https://www.aapd.org/research/oral-health-policies--recommendations/pit_and_fissure_sealants/) |

### Comportamiento anterior

- **Agenda** permite elegir un plan activo del paciente o iniciar uno desde el catálogo. Al guardar, primero crea el plan y luego envía la cita con su identificador. Si falla la segunda operación, el plan puede quedar guardado. El diálogo conserva su identificador para reintentar mientras siga abierto. La ficha obtiene los planes por paciente. Ese flujo podía dejar el plan sin la cita.
- El cálculo actual propone sesiones y fin al elegir una plantilla. Cambiar las sesiones en **Nueva cita** no vuelve a calcular el fin. En **Editar plan**, la ficha guarda el número de sesiones sin actualizar el fin.
- **Agregar paciente** desde Agenda ya vuelve al formulario de la cita y selecciona al paciente recién creado. **Agregar tratamiento** en ese formulario abre el editor del catálogo. Conviene aclarar si la acción asigna un plan al paciente o crea una plantilla general.

### Orden de implementación

1. Aplicar primero el ajuste de altura y desplazamiento del diálogo documentado en la prueba funcional anterior. **Implementado.**
2. Definir el fin previsto como la fecha de la última sesión estimada y contar la primera cita como sesión 1. Compartir la regla entre Agenda, ficha y backend. Con inicio el 30/11/2026 y una sesión mensual, 12, 15 y 18 sesiones proyectan el 30/10/2027, el 30/01/2028 y el 30/04/2028. Usar el día de inicio como referencia al sumar meses y ajustar al último día cuando el mes sea más corto. Con una sesión semanal, sumar siete días por cada sesión posterior a la primera. Para varias sesiones por período, la implementación distribuye las fechas estimadas de forma uniforme dentro del período. Los horarios concretos se gestionan en Agenda y el fin se puede ajustar manualmente.
3. Mostrar inicio, sesiones, frecuencia y fin previsto juntos. Recalcular al editar cualquiera de los datos que intervienen en la estimación. Ofrecer un fin manual para excepciones y una acción para volver al cálculo automático. Guardar la frecuencia acordada en el plan, de modo que editar la plantilla no recalcule planes previos. Conservar las fechas históricas y separar la proyección de las citas confirmadas.
4. Desde Agenda, abrir la ficha del paciente seleccionado en modo de asignación de tratamiento. Si se acaba de registrar un paciente, permitir continuar a la misma ficha. Al guardar el plan, volver al borrador con el plan seleccionado y recuperar profesional, fecha, hora y estado. Al cancelar, volver al borrador sin crear planes. Reservar «Crear en el catálogo» para las plantillas generales.
5. Mantener dos acciones explícitas. Guardar un plan desde la ficha debe dejarlo disponible aunque todavía no haya cita. Si el formulario de Agenda ofrece guardar un plan nuevo y su primera cita juntos, persistir ambos en una transacción y proteger los reintentos contra duplicados. Comprobar que el plan elegido pertenece al paciente y que la cita respeta el horario y los cruces.
6. Verificar con paciente nuevo y existente, tanto con un plan existente como con un plan nuevo. Cubrir una sesión, aumento y reducción de sesiones, cambios de inicio, fin de mes, fin manual, cancelación y reintento tras un cruce. Recargar Agenda y la ficha para confirmar que ambas muestran el mismo plan, la cita y el fin previsto. Probar el cuadro completo en móvil y escritorio.

## Pruebas funcionales — Ficha del paciente y montos en COP

### Ficha del paciente fuera de la pantalla

**Reproducción:** en **Pacientes**, abre una ficha con un plan y pulsa **Editar plan** o **Agregar tratamiento**. Repite con varios planes, en una ventana baja y en móvil. En la captura de edición se recortan el encabezado y las acciones de contacto y cierre. La ficha usa el mismo diálogo centrado que **Nueva cita**, cuyo contenido puede superar la altura visible.

**Corrección aplicada:** reutilizar la solución de altura del diálogo de citas en la ficha. Limitar el alto al espacio disponible, desplazar el cuerpo y mantener visibles encabezado y pie. En pantallas estrechas, permitir que las acciones del pie se acomoden. Verificar que se pueda llegar a **Guardar plan**, que el foco y los errores queden visibles, y que **Llamar**, **WhatsApp** y **Cerrar** sigan accesibles.

### Alcance de Editar plan

Antes del cambio, el editor y la API admitían **estado** y **total estimado de sesiones**, sin recalcular el fin previsto. La duración por cita, el precio de referencia y la frecuencia editable del catálogo corresponden a la plantilla. El plan del paciente tiene un precio pactado propio.

Cambios del editor del plan:

1. Mostrar **inicio**, **frecuencia acordada**, **sesiones previstas** y **fin previsto**. Permitir ajustar la programación y recalcular el fin, con la opción manual descrita en el plan anterior. Validar que el total cubra las sesiones ya atendidas y conservar las citas registradas al cambiar la proyección.
2. Permitir corregir el **precio pactado** mediante una acción explícita. Validar en el servidor que el total cubra los abonos existentes y actualizar el saldo. Conservar los pagos y recibos emitidos. Tratar un cambio de tratamiento como un nuevo plan si ya existe historial asociado.
3. Verificar desde la ficha que cada cambio persiste al recargar. Comprobar también que las citas vinculadas, los abonos y el saldo se mantienen coherentes.

### Inventario de campos de dinero antes del cambio

| Pantalla | Campo | Agrupación automática con puntos |
| --- | --- | --- |
| Agenda → Nueva cita → Acuerdo del tratamiento | Precio total pactado (COP) | Sí. Agrupa al escribir y limita a 12 dígitos. |
| Tratamientos → Crear o editar plantilla | Precio total de referencia (COP) | Sí. Agrupa y conserva la posición del cursor. |
| Pagos → Registrar abono | Monto del abono | Sí. Agrupa y conserva la posición del cursor. |
| Pacientes → Ficha → Agregar tratamiento | Precio total pactado (COP) | No. Usa un campo numérico sin formato. |
| Pagos → Cierre de caja diario | Hay en caja | No. Muestra el texto tal como se escribe y extrae los dígitos al calcular la diferencia. |

Los importes de solo lectura de la ficha, el catálogo y Pagos ya se presentan con formato monetario. En el cierre, **Debería haber**, **Total recaudado** y **Diferencia** se calculan y se muestran formateados. En la captura, introducir `12000` ante un efectivo esperado de `120000` da correctamente un faltante de `108.000`. El defecto es la falta de agrupación en el campo editable.

### Unificación de la entrada de montos

1. Extraer un campo COP reutilizable a partir del comportamiento del formulario de abonos. Mostrar `120.000` mientras se escribe, conservar el cursor al editar en medio del número y mantener el valor como pesos enteros para la API y los cálculos. Admitir pegado de texto con formato COP válido y rechazar signos, decimales y caracteres no admitidos.
2. Aplicarlo primero a **Precio total pactado** de la ficha y **Hay en caja**. Después, usarlo en los otros tres campos monetarios. Conservar la validación de cada flujo, incluido precio de referencia opcional, abono positivo que no exceda el saldo y cero válido para el efectivo contado. En cierre de caja, un campo vacío sigue indicando que todavía no se ha ingresado el conteo.
3. Probar escritura, pegado, borrado, edición en medio, cero, vacío y límites. Confirmar que un plan escrito como `2.000.000` se guarda con ese importe y que contar `120.000` frente a un esperado de `120.000` deja diferencia cero. Verificar también faltante, sobrante y comprobante impreso.

### Estado de la implementación

- Agenda y la ficha usan un diálogo limitado a la altura visible con encabezado y acciones accesibles. Los selectores de citas se abren dentro del contenido desplazable.
- El fin previsto se actualiza desde la fecha de inicio, la frecuencia y las sesiones. Se guardan la frecuencia pactada y la elección de fecha manual. Las citas existentes se conservan al editar el plan.
- **Agregar tratamiento** en Agenda abre la ficha y devuelve al borrador con el plan seleccionado. **Crear en el catálogo** abre el editor de plantillas. El guardado conjunto desde **Acuerdo del tratamiento** crea el plan y su primera cita en una transacción. Los reintentos del mismo envío reutilizan el registro.
- El campo COP compartido se usa en las cinco entradas monetarias. **Corregir precio pactado** conserva el total y el saldo históricos de los comprobantes, y el precio nuevo se usa para el saldo actual.
- Flyway `V10` conserva las fechas existentes y guarda la frecuencia de partida de los planes vinculados. Para la plantilla estándar de **Endodoncia**, propone dos sesiones de 90 minutos, una por semana, como punto de partida ajustable. La etiqueta histórica **Control odontológico** conserva su significado y configuración en cada instalación.

Las pruebas automatizadas verifican la proyección de fin de mes, el regreso de la ficha a la cita, la agrupación en caja, el guardado conjunto, el reintento, la reversión ante un cruce y el precio histórico del recibo. Se verificó la migración en PostgreSQL local y el desplazamiento de Agenda y ficha en Brave, con tamaños de escritorio y móvil emulado.

## Selector de fecha y hora en Agenda

**Caso de prueba del fallo anterior:** en **Agenda → Nueva cita**, al abrir el reloj para un día hábil, el control permitía elegir **01:00 a. m.** por error en lugar de **13:00**. El calendario también permitía seleccionar un domingo. El formulario y la API rechazaban esas opciones al validar el guardado.

**Causa original:** los controles nativos de fecha y hora ofrecían opciones en intervalos de cinco minutos, sin limitarlas según el día, el profesional y la duración. Los cuadros emergentes tomaban el estilo y el formato horario del navegador.

### Cambios implementados

1. Diseñar un calendario en español acorde con Agenda. Mostrar el mes, navegación, día actual y fecha seleccionada. Deshabilitar domingos e indicar los días abiertos sin horarios disponibles para el profesional y la duración elegidos. Mantener el calendario dentro del área desplazable del diálogo, con navegación por teclado y cierre con Escape.
2. Reemplazar el reloj por un selector de horarios en formato de 24 horas, con opciones en incrementos de treinta minutos y entrada manual limitada a minutos :00 o :30. Reutilizar las reglas de Agenda. De lunes a viernes el horario es de 08:00 a 18:00, el sábado de 08:00 a 14:00 y el domingo la clínica está cerrada. Impedir seleccionar o escribir horas antes de las 08:00, a partir de las 18:00 de lunes a viernes o a partir de las 14:00 los sábados. El domingo no debe ofrecer ninguna hora. Dentro del rango de atención, mostrar únicamente inicios que permitan completar la cita antes del cierre o justo al cierre. Por ejemplo, para 90 minutos, el último inicio es a las 16:30 entre semana y a las 12:30 el sábado.
3. Filtrar los cruces con citas vigentes del mismo profesional. Las citas canceladas liberan el espacio y al editar se excluye la propia cita del cálculo. Conservar la hora elegida mientras siga disponible. Si cambia la fecha, el profesional o la duración y la hora deja de ser válida, limpiar la selección y pedir otra. Cuando se abre el formulario desde una celda de Agenda, mantener su hora si sigue disponible.
4. Mostrar el rango de atención y la hora de fin de la cita junto al selector. Si la jornada está llena, explicar que hay que elegir otro día o profesional. Mantener la validación del servidor para cambios concurrentes y actualizar las opciones si otro usuario ocupa la hora antes de guardar.

El calendario y las horas usan paneles flotantes anclados a sus campos. Solo se abre uno a la vez y se cierra al seleccionar, pulsar Escape o hacer clic fuera. Las horas aparecen en una lista vertical del ancho del campo, con desplazamiento interno y los paneles se ajustan al espacio disponible sin desplazar el formulario.

### Criterios de aceptación

- En un martes se puede elegir **13:00** si está libre. **01:00** no aparece y escribirla manualmente bloquea el guardado. Un domingo no se puede seleccionar para una cita nueva.
- El último horario disponible respeta el cierre según la duración. Un turno de 90 minutos puede empezar a las **16:30** entre semana, pero **16:35** queda fuera. Verificar también **12:30** y **12:35** el sábado.
- Cambiar de profesional o tratamiento actualiza las opciones. Al editar una cita, su hora sigue disponible si cumple el horario y no hay otro cruce.
- Verificar el selector en escritorio, móvil y una ventana baja, con teclado y lector de pantalla. **Guardar cita** permanece a la vista y solo se habilita con fecha y hora válidas.

## Vista de todos los profesionales en Agenda

Agenda incluye **Todos los profesionales** junto a los filtros individuales para consultar horarios simultáneos sin cambiar de pestaña. En la vista diaria móvil, cada profesional tiene su lista de citas y un botón para agendar con él.

- En escritorio, mostrar una cuadrícula con una columna de horas compartida y subcolumnas por profesional dentro de cada día. Etiquetar cada subcolumna con el nombre del profesional. En móvil, priorizar la vista diaria y agrupar las citas por profesional.
- Si dos profesionales tienen cita a las **09:00**, ambas deben verse y poder abrirse. El estado mantiene sus colores y el nombre o encabezado identifica al profesional. Los cruces se validan dentro de la agenda de cada profesional.
- Al pulsar una celda libre, precargar su día, hora y profesional. Desde **Nueva cita** o **Reagendar**, usar el profesional asignado al paciente cuando corresponda y permitir cambiarlo con el selector de disponibilidad. Al mover una cita dentro de la vista conjunta, conservar su profesional y validar el destino en su agenda. Para cambiar de profesional, usar la edición de la cita.
- Verificar con dos citas a la misma hora en agendas distintas, un cruce dentro de la agenda del mismo profesional, creación desde una celda, cambios de filtro y desplazamiento en escritorio y móvil.

## Implementado — Cuenta consolidada por paciente en Pagos

**Caso de prueba del fallo anterior:** buscar por nombre o cédula un paciente con varios tratamientos. El buscador anterior mostraba una fila por plan, repite el nombre y la cédula y solo indica el concepto. Al elegir una fila, los totales y el historial muestran ese plan. En el ejemplo, Limpieza tiene saldo cero y Extracción tiene $700.000 pendientes. Para ver ambos juntos, recepción debe abrir la ficha del paciente.

**Causa original:** Pagos construía su selector a partir de los planes y guardaba como selección el identificador del plan. El abono también se registra por identificador de plan, lo cual permite mantener el saldo y el recibo de cada tratamiento.

### Cambios implementados

1. Cambiar el buscador para mostrar una sola opción por paciente, con cédula y saldo total pendiente. Mantener la búsqueda por concepto como forma de encontrar al paciente. Al abrir su cuenta, mostrar total pactado, abonado y saldo pendiente, calculados con los mismos planes que usa la ficha.
2. Mostrar los tratamientos debajo, con estado clínico, precio pactado, abonos y saldo. Dar prioridad visual a los saldos pendientes y mantener consultables los planes pagados. Distinguir **tratamiento terminado** de **tratamiento pagado**, ya que un plan terminado aún puede tener saldo.
3. Permitir **Registrar abono** desde el tratamiento correspondiente. Si se inicia desde la cuenta general y hay más de un saldo, pedir elegir el tratamiento antes de introducir el importe. Si solo uno tiene saldo, mostrarlo preseleccionado y nombrarlo en el formulario. Mantener el límite por plan y mostrar el destino en el comprobante.
4. Mostrar el historial consolidado del paciente, con el tratamiento de cada abono y filtro por plan. Conservar la identificación y los importes históricos de los recibos, y sumar cada abono una sola vez en el cierre de caja.

**Criterios de aceptación:** un paciente con tres planes aparece una sola vez en la búsqueda. Con Limpieza pagada y Extracción debiendo $700.000, la cuenta muestra $700.000 y señala qué plan lo debe. Con dos planes que tienen saldo, el abono requiere un destino explícito y actualiza únicamente ese plan. La ficha, Pagos y el cierre diario concuerdan después de guardar y recargar.

## Implementado — Gestión de citas y recordatorios desde Inicio

**Casos de prueba de los fallos anteriores:**

- En **Inicio → Citas del día**, pulsar una cita. La fila muestra nombre, horario, profesional y estado, pero carece de enlace o acción. **Ver agenda completa** abre Agenda sin seleccionar esa cita.
- Quitar los recordatorios visibles y crear una cita pendiente para la próxima jornada. La cita puede aparecer en Agenda y seguir ausente del panel de recordatorios. El servidor lista los registros existentes de la tabla de recordatorios. Los datos de ejemplo incluyen esos registros, pero guardar una cita nueva no genera uno. Además, Inicio une los recordatorios con sus citas sin limitar esa lista a la próxima jornada, aunque calcula esa fecha para otros indicadores.

### Cambios implementados

1. Convertir las filas de **Citas del día** en acciones accesibles que abran la cita concreta en el editor de Agenda, en su fecha y profesional. Añadir acciones visibles y acordes al estado. Ofrecer **WhatsApp** cuando haya teléfono, **Confirmar** para citas pendientes y acceso a **Reagendar** o **Cancelar** para citas vigentes. Las atendidas se pueden consultar. Confirmar una cancelación explícitamente y conservar la cita en el historial. Enviar el mensaje solo cuando recepción elija hacerlo.
2. Calcular la próxima jornada con el calendario de la clínica y la fecha de Bogotá. Dejar visibles el día consultado y un mensaje cuando no haya citas pendientes de confirmar. Usar la misma fuente para el listado y su contador. El sábado apunta al lunes, y el domingo también apunta al lunes.
3. Crear o sincronizar un recordatorio por cita elegible desde el backend. Incorporar las citas pendientes ya existentes, las nuevas y las reagendadas hacia la próxima jornada. Reutilizar el recordatorio al editar y evitar duplicados. Si la cita se cancela, se atiende o cambia de jornada, actualizar su elegibilidad. Al quitar un recordatorio, guardar que se descartó para esa fecha y hora, de modo que recargar no lo vuelva a mostrar. Si se reprograma, volver a evaluar su elegibilidad.
4. Al confirmar desde Inicio, actualizar la cita y el recordatorio juntos. Reutilizar las validaciones de Agenda al reagendar, conservar el vínculo con el paciente y el plan, y refrescar ambos módulos después de guardar.

**Criterios de aceptación:** una cita pendiente creada para el 1 de diciembre aparece en Inicio cuando esa es la próxima jornada. Confirmarla desde el panel actualiza Agenda y el contador. Reagendarla la mueve a la jornada correspondiente. Cancelarla actualiza Agenda y libera el turno. Quitar un recordatorio conserva la cita y el aviso no reaparece al recargar. Verificar también el salto del sábado al lunes y el uso con teclado y en móvil.

Las citas nuevas parten como **Pendientes**. Recepción puede cambiar el estado a **Confirmada** cuando ya tenga la confirmación. La migración `V11` incorpora las citas pendientes existentes sin recordatorio y permite guardar descartes desde esta versión. Los avisos eliminados antes de la migración carecen de una marca histórica de descarte.

## Preparar un despliegue con HTTPS

Usa un proyecto y un volumen separados de la demo. Configura `DB_PASSWORD` con al menos 16 caracteres y `CLINIC_HTTPS_ORIGIN` con el origen público exacto (por ejemplo, `https://clinica.example`). En el primer arranque, proporciona también `CLINIC_ADMIN_PASSWORD` y `CLINIC_STAFF_PASSWORD` con dos contraseñas distintas de 16 a 128 caracteres. Después de inicializar las cuentas puedes quitar estas dos variables.

```sh
docker compose -p gracia-produccion -f compose.yaml -f compose.production.yaml up --build -d --wait
```

El perfil de producción activa las cookies seguras y deja el frontend accesible por loopback. Configura un proxy HTTPS con certificado válido hacia `127.0.0.1:8090`. Conserva el encabezado `Host` público y aplica límites de login por IP en ese proxy, donde se conoce la dirección del cliente. Antes de incorporar pacientes reales, retira los registros de demostración del volumen de producción.
