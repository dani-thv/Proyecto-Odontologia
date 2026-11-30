UPDATE patient SET full_name = 'Lucía Prado'
WHERE document_id = '1000000001' AND full_name = 'Lucía Prado (Demo)';
UPDATE patient SET full_name = 'Mateo Sierra'
WHERE document_id = '1000000002' AND full_name = 'Mateo Sierra (Demo)';
UPDATE patient SET full_name = 'Elena Marín'
WHERE document_id = '1000000003' AND full_name = 'Elena Marín (Demo)';

UPDATE appointment SET patient_name = (SELECT p.full_name FROM patient p WHERE p.id = appointment.patient_id)
WHERE patient_name IN ('Lucía Prado (Demo)', 'Mateo Sierra (Demo)', 'Elena Marín (Demo)')
  AND patient_id IN (SELECT id FROM patient WHERE document_id IN ('1000000001', '1000000002', '1000000003'));
UPDATE pending_reschedule SET name = 'Elena Marín'
WHERE name = 'Elena Marín (Demo)' AND patient_id IN (SELECT id FROM patient WHERE document_id = '1000000003');

INSERT INTO patient (document_id, full_name, phone, doctor_id)
SELECT sample.document_id, sample.full_name, sample.phone, sample.doctor_id
FROM (VALUES
  ('1000000001', 'Lucía Prado', '300 000 0001', 'carlos'),
  ('1000000002', 'Mateo Sierra', '300 000 0002', 'liliana'),
  ('1000000003', 'Elena Marín', '300 000 0003', 'carlos'),
  ('1000000004', 'Sara Beltrán', '300 000 0004', 'liliana'),
  ('1000000005', 'Nicolás Rojas', '300 000 0005', 'carlos'),
  ('1000000006', 'Valeria Pineda', '300 000 0006', 'liliana'),
  ('1000000007', 'Tomás Cárdenas', '300 000 0007', 'carlos'),
  ('1000000008', 'Gabriela Mora', '300 000 0008', 'liliana'),
  ('1000000009', 'Daniela Reyes', '300 000 0009', 'carlos'),
  ('1000000010', 'Samuel Acosta', '300 000 0010', 'liliana')
) AS sample(document_id, full_name, phone, doctor_id)
WHERE NOT EXISTS (SELECT 1 FROM patient p WHERE REPLACE(p.document_id, '.', '') = sample.document_id);
