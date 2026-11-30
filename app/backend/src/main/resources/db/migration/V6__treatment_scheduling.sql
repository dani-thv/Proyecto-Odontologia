ALTER TABLE treatment ADD COLUMN frequency VARCHAR(10) NOT NULL DEFAULT 'single';
ALTER TABLE treatment ADD COLUMN sessions_per_period INT NOT NULL DEFAULT 1;
ALTER TABLE treatment ADD COLUMN duration_count INT;
ALTER TABLE treatment ADD COLUMN duration_unit VARCHAR(10);
ALTER TABLE treatment ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE treatment_plan ADD COLUMN treatment_id BIGINT REFERENCES treatment (id);
ALTER TABLE treatment_plan ADD COLUMN starts_on DATE;
ALTER TABLE treatment_plan ADD COLUMN estimated_end DATE;
ALTER TABLE treatment_plan ADD COLUMN estimated_sessions INT;
ALTER TABLE treatment_plan ADD COLUMN session_minutes INT;
ALTER TABLE treatment_plan ADD COLUMN status VARCHAR(12) NOT NULL DEFAULT 'active';

ALTER TABLE appointment ADD COLUMN plan_id BIGINT REFERENCES treatment_plan (id) ON DELETE SET NULL;
ALTER TABLE appointment ADD COLUMN demo_day_offset INT;
CREATE INDEX ix_appointment_plan ON appointment (plan_id);
ALTER TABLE appointment DROP CONSTRAINT ck_appointment_status;
ALTER TABLE appointment ADD CONSTRAINT ck_appointment_status
    CHECK (status IN ('confirmed', 'pending', 'urgent', 'cancelled', 'attended'));
ALTER TABLE pending_reschedule ADD COLUMN demo_day_offset INT;
ALTER TABLE payment ADD COLUMN demo_day_offset INT;
ALTER TABLE patient ADD COLUMN demo_last_visit_offset INT;
ALTER TABLE treatment_plan ADD COLUMN demo_start_offset INT;
