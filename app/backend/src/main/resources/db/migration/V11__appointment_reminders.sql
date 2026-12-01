ALTER TABLE reminder DROP CONSTRAINT ck_reminder_status;
ALTER TABLE reminder ADD CONSTRAINT ck_reminder_status CHECK (status IN ('pending', 'confirmed', 'dismissed'));

INSERT INTO reminder (appointment_id, status)
SELECT a.id, 'pending'
FROM appointment a
WHERE a.status = 'pending' AND a.scheduled_on >= CURRENT_DATE
  AND NOT EXISTS (SELECT 1 FROM reminder r WHERE r.appointment_id = a.id);
