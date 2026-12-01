ALTER TABLE treatment_plan ADD COLUMN frequency VARCHAR(10);
ALTER TABLE treatment_plan ADD COLUMN sessions_per_period INT;
ALTER TABLE treatment_plan ADD COLUMN manual_end BOOLEAN;

UPDATE treatment_plan SET
    frequency = (SELECT t.frequency FROM treatment t WHERE t.id = treatment_plan.treatment_id),
    sessions_per_period = (SELECT t.sessions_per_period FROM treatment t WHERE t.id = treatment_plan.treatment_id)
WHERE treatment_id IS NOT NULL;

UPDATE treatment SET frequency = 'weekly', duration_count = 2, duration_unit = 'weeks'
WHERE name = 'Endodoncia' AND frequency = 'single' AND base_price IS NULL AND default_duration_min = 90;

ALTER TABLE appointment ADD COLUMN request_key VARCHAR(36) UNIQUE;
ALTER TABLE payment ADD COLUMN agreed_total BIGINT;
ALTER TABLE payment ADD COLUMN balance_before BIGINT;

UPDATE payment SET
    agreed_total = (SELECT p.total_cost FROM treatment_plan p WHERE p.id = payment.plan_id),
    balance_before = (SELECT p.total_cost FROM treatment_plan p WHERE p.id = payment.plan_id)
        - COALESCE((SELECT SUM(previous.amount) FROM payment previous
            WHERE previous.plan_id = payment.plan_id AND (previous.paid_on < payment.paid_on
                OR (previous.paid_on = payment.paid_on AND previous.id < payment.id))), 0);
