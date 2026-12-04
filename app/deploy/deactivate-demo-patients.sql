-- Ejecutar con psql -v ON_ERROR_STOP=1 después de Flyway V12 y del respaldo.
-- Si aparece un paciente activo fuera de los datos de ejemplo, la transacción se cancela.
BEGIN;
LOCK TABLE patient IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE demo_patient (document_id text, full_name text) ON COMMIT DROP;
INSERT INTO demo_patient (document_id, full_name) VALUES
    ('1032458771', 'Andrea Morales Gómez'),
    ('1019874332', 'Luis Felipe Roa Vargas'),
    ('1075312445', 'Valentina Cruz Salcedo'),
    ('1000987213', 'Mateo Herrera Ríos'),
    ('1094562881', 'Carolina Pinto Londoño'),
    ('79654321', 'Jorge Sánchez Duque'),
    ('1030987654', 'Isabela Romero Castillo'),
    ('1022334556', 'Daniel Vargas Peñaranda'),
    ('1001234876', 'Sofía Mendoza Arango'),
    ('1017554309', 'Ricardo Ávila Mejía'),
    ('1053771208', 'Camila Torres Ibarra'),
    ('1088214630', 'Andrés Ospina Rueda'),
    ('1026118540', 'María Fernanda López'),
    ('1012906375', 'Roberto Castaño Pérez'),
    ('1040332917', 'Juliana Restrepo Ocampo'),
    ('1067489122', 'Esteban Gutiérrez Mora'),
    ('1000000001', 'Lucía Prado'),
    ('1000000002', 'Mateo Sierra'),
    ('1000000003', 'Elena Marín'),
    ('1000000004', 'Sara Beltrán'),
    ('1000000005', 'Nicolás Rojas'),
    ('1000000006', 'Valeria Pineda'),
    ('1000000007', 'Tomás Cárdenas'),
    ('1000000008', 'Gabriela Mora'),
    ('1000000009', 'Daniela Reyes'),
    ('1000000010', 'Samuel Acosta'),
    ('9999000001', 'Demo Ana Robles'),
    ('9999000002', 'Demo Bruno Pardo'),
    ('9999000003', 'Demo Clara Mora'),
    ('9999000004', 'Demo Diego Ríos'),
    ('9999000005', 'Demo Elisa Luna');

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM patient p
        WHERE p.active AND NOT EXISTS (
            SELECT 1 FROM demo_patient d
            WHERE d.document_id = replace(p.document_id, '.', '')
              AND d.full_name = p.full_name
        )
    ) THEN
        RAISE EXCEPTION 'Hay pacientes activos que no coinciden con los datos de demostración';
    END IF;
END
$$;

WITH changed AS (
    UPDATE patient SET active = false WHERE active RETURNING id
)
SELECT count(*) AS demo_patients_deactivated FROM changed;

SELECT count(*) AS total_patients,
       count(*) FILTER (WHERE active) AS active_patients
FROM patient;
COMMIT;
