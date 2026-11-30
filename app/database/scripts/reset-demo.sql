-- Reinicio voluntario de la base local de demostración. Requiere la migración V6.
-- Ejecutar con psql -v ON_ERROR_STOP=1 -f database/scripts/reset-demo.sql.
BEGIN;
SET LOCAL TIME ZONE 'America/Bogota';

DO $$
BEGIN
    IF current_database() <> 'gracia_osorio'
       OR NOT EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '6' AND success)
       OR (SELECT count(*) FROM user_account WHERE id IN ('usr-merlin', 'usr-admin')) <> 2 THEN
        RAISE EXCEPTION 'La base no coincide con la instalación local de Gracia & Osorio.';
    END IF;
END $$;

LOCK TABLE patient, treatment_plan, appointment, pending_reschedule, payment, reminder, treatment, user_account
    IN SHARE ROW EXCLUSIVE MODE;

DELETE FROM reminder;
DELETE FROM pending_reschedule;
DELETE FROM appointment;
DELETE FROM treatment_plan;
DELETE FROM patient;
DELETE FROM user_account WHERE id NOT IN ('usr-merlin', 'usr-admin');

UPDATE treatment SET active = FALSE;
INSERT INTO treatment (name, base_price, default_duration_min, frequency, sessions_per_period, duration_count, duration_unit, active)
VALUES ('Control de ortodoncia', 1800000, 60, 'monthly', 1, 12, 'months', TRUE),
       ('Limpieza dental', 120000, 60, 'single', 1, NULL, NULL, TRUE),
       ('Adaptación de aparato maxilar', 480000, 120, 'weekly', 2, 4, 'weeks', TRUE)
ON CONFLICT (name) DO UPDATE SET
    base_price = EXCLUDED.base_price, default_duration_min = EXCLUDED.default_duration_min,
    frequency = EXCLUDED.frequency, sessions_per_period = EXCLUDED.sessions_per_period,
    duration_count = EXCLUDED.duration_count, duration_unit = EXCLUDED.duration_unit, active = TRUE;

INSERT INTO patient (document_id, full_name, phone, doctor_id, demo_last_visit_offset)
VALUES ('1000000001', 'Lucía Prado', '300 000 0001', 'carlos', -14),
       ('1000000002', 'Mateo Sierra', '300 000 0002', 'liliana', NULL),
       ('1000000003', 'Elena Marín', '300 000 0003', 'carlos', NULL),
       ('1000000004', 'Sara Beltrán', '300 000 0004', 'liliana', NULL),
       ('1000000005', 'Nicolás Rojas', '300 000 0005', 'carlos', NULL),
       ('1000000006', 'Valeria Pineda', '300 000 0006', 'liliana', NULL),
       ('1000000007', 'Tomás Cárdenas', '300 000 0007', 'carlos', NULL),
       ('1000000008', 'Gabriela Mora', '300 000 0008', 'liliana', NULL),
       ('1000000009', 'Daniela Reyes', '300 000 0009', 'carlos', NULL),
       ('1000000010', 'Samuel Acosta', '300 000 0010', 'liliana', NULL);

INSERT INTO treatment_plan (patient_id, treatment_id, concept, total_cost, estimated_sessions, session_minutes, demo_start_offset)
SELECT patient.id, treatment.id, treatment.name, treatment.base_price, fixture.sessions, treatment.default_duration_min, fixture.start_offset
FROM (VALUES ('1000000001', 'Control de ortodoncia', 12, -45),
             ('1000000002', 'Limpieza dental', 1, 0),
             ('1000000003', 'Adaptación de aparato maxilar', 8, 1)) AS fixture(document, treatment_name, sessions, start_offset)
JOIN patient ON patient.document_id = fixture.document
JOIN treatment ON treatment.name = fixture.treatment_name;

INSERT INTO appointment (patient_id, patient_name, treatment, doctor_id, scheduled_on, start_time, duration_min, status, plan_id, demo_day_offset)
SELECT patient.id, patient.full_name, plan.concept, patient.doctor_id, CURRENT_DATE, fixture.start_time, plan.session_minutes, fixture.status, plan.id, fixture.day_offset
FROM (VALUES ('1000000001', -42, TIME '08:00', 'attended'),
             ('1000000001', -14, TIME '08:00', 'attended'),
             ('1000000001',   0, TIME '08:00', 'confirmed'),
             ('1000000002',   0, TIME '09:00', 'confirmed'),
             ('1000000003',   1, TIME '10:00', 'pending')) AS fixture(document, day_offset, start_time, status)
JOIN patient ON patient.document_id = fixture.document
JOIN treatment_plan plan ON plan.patient_id = patient.id;

INSERT INTO reminder (appointment_id, status)
SELECT id, 'pending' FROM appointment WHERE demo_day_offset = 1;

INSERT INTO pending_reschedule (patient_id, name, treatment, phone, requested_on, demo_day_offset)
SELECT id, full_name, 'Adaptación de aparato maxilar', phone, CURRENT_DATE - 2, -2
FROM patient WHERE document_id = '1000000003';

INSERT INTO payment (plan_id, paid_on, concept, amount, method, demo_day_offset)
SELECT plan.id, CURRENT_DATE, 'Abono de demostración', fixture.amount, fixture.method, 0
FROM (VALUES ('1000000001', 350000, 'Efectivo'), ('1000000002', 120000, 'Transferencia'),
             ('1000000003', 80000, 'Efectivo')) AS fixture(document, amount, method)
JOIN patient ON patient.document_id = fixture.document
JOIN treatment_plan plan ON plan.patient_id = patient.id;

CREATE OR REPLACE FUNCTION clinic_demo_date(anchor_day date, day_offset integer)
RETURNS date LANGUAGE sql IMMUTABLE AS $$
    SELECT anchor_day + day_offset
        + CASE WHEN EXTRACT(ISODOW FROM anchor_day + day_offset) = 7 THEN 1 ELSE 0 END
$$;

CREATE OR REPLACE FUNCTION refresh_clinic_demo_dates(anchor_day date)
RETURNS integer LANGUAGE plpgsql AS $$
BEGIN
    -- Si una cita real o reprogramada ya ocupa el nuevo horario, se conserva la fecha del ejemplo.
    UPDATE appointment a SET scheduled_on = clinic_demo_date(anchor_day, a.demo_day_offset)
    WHERE a.demo_day_offset IS NOT NULL
      AND a.scheduled_on IS DISTINCT FROM clinic_demo_date(anchor_day, a.demo_day_offset)
      AND NOT EXISTS (
          SELECT 1 FROM appointment b WHERE b.demo_day_offset IS NULL AND b.doctor_id = a.doctor_id
            AND b.scheduled_on = clinic_demo_date(anchor_day, a.demo_day_offset) AND b.status <> 'cancelled'
            AND a.start_time < b.start_time + b.duration_min * INTERVAL '1 minute'
            AND b.start_time < a.start_time + a.duration_min * INTERVAL '1 minute'
      );

    UPDATE patient SET last_visit = clinic_demo_date(anchor_day, demo_last_visit_offset)
    WHERE demo_last_visit_offset IS NOT NULL AND last_visit IS DISTINCT FROM clinic_demo_date(anchor_day, demo_last_visit_offset);
    UPDATE pending_reschedule SET requested_on = anchor_day + demo_day_offset
    WHERE demo_day_offset IS NOT NULL AND requested_on IS DISTINCT FROM anchor_day + demo_day_offset;
    UPDATE payment SET paid_on = anchor_day + demo_day_offset
    WHERE demo_day_offset IS NOT NULL AND paid_on IS DISTINCT FROM anchor_day + demo_day_offset;
    WITH dates AS (
        SELECT p.id, clinic_demo_date(anchor_day, p.demo_start_offset) AS start_day, t.frequency,
               t.duration_unit, t.duration_count
        FROM treatment_plan p JOIN treatment t ON t.id = p.treatment_id
        WHERE p.demo_start_offset IS NOT NULL
    ), periods AS (
        SELECT id, start_day, CASE
          WHEN frequency = 'single' THEN start_day
          WHEN duration_unit = 'weeks' THEN start_day + duration_count * 7 - 1
          ELSE (start_day + make_interval(months => duration_count))::date - 1
        END AS end_day FROM dates
    )
    UPDATE treatment_plan p SET starts_on = periods.start_day, estimated_end = periods.end_day
    FROM periods WHERE periods.id = p.id AND p.starts_on IS DISTINCT FROM periods.start_day;
    RETURN 1;
END $$;

SELECT refresh_clinic_demo_dates(CURRENT_DATE);
COMMIT;
