SET LOCAL TIME ZONE 'America/Bogota';
INSERT INTO treatment (name, base_price, default_duration_min, frequency, sessions_per_period, duration_count, duration_unit, active)
VALUES ('Control de ortodoncia', 1800000, 60, 'monthly', 1, 12, 'months', TRUE),
       ('Limpieza dental', 120000, 60, 'single', 1, NULL, NULL, TRUE),
       ('Adaptación de aparato maxilar', 480000, 120, 'weekly', 2, 4, 'weeks', TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO treatment_plan (patient_id, treatment_id, concept, total_cost, estimated_sessions, session_minutes, demo_start_offset)
SELECT patient.id, treatment.id, treatment.name, treatment.base_price, fixture.sessions, treatment.default_duration_min, fixture.start_offset
FROM (VALUES ('1000000001', 'Control de ortodoncia', 12, -45),
             ('1000000002', 'Limpieza dental', 1, 0),
             ('1000000003', 'Adaptación de aparato maxilar', 8, 1)) AS fixture(document, treatment_name, sessions, start_offset)
JOIN patient ON patient.document_id = fixture.document
JOIN treatment ON treatment.name = fixture.treatment_name
WHERE NOT EXISTS (SELECT 1 FROM treatment_plan p WHERE p.patient_id = patient.id AND (p.treatment_id = treatment.id OR p.concept = treatment.name));
UPDATE patient SET demo_last_visit_offset = -14 WHERE document_id = '1000000001' AND full_name = 'Lucía Prado';

INSERT INTO appointment (patient_id, patient_name, treatment, doctor_id, scheduled_on, start_time, duration_min, status, plan_id, demo_day_offset)
SELECT patient.id, patient.full_name, plan.concept, patient.doctor_id, CURRENT_DATE, fixture.start_time, plan.session_minutes, fixture.status, plan.id, fixture.day_offset
FROM (VALUES ('1000000001', -42, TIME '08:00', 'attended'),
             ('1000000001', -14, TIME '08:00', 'attended'),
             ('1000000001',   0, TIME '08:00', 'confirmed'),
             ('1000000002',   0, TIME '09:00', 'confirmed'),
             ('1000000003',   1, TIME '10:00', 'pending')) AS fixture(document, day_offset, start_time, status)
JOIN patient ON patient.document_id = fixture.document
JOIN treatment_plan plan ON plan.patient_id = patient.id AND plan.demo_start_offset IS NOT NULL;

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
JOIN treatment_plan plan ON plan.patient_id = patient.id AND plan.demo_start_offset IS NOT NULL;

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
