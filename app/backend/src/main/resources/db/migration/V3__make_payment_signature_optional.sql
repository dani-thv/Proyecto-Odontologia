-- Keep the historical values while allowing new payments to omit this column.
ALTER TABLE payment ALTER COLUMN signature SET DEFAULT '';
