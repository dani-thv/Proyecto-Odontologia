UPDATE user_account
SET password_hash = 'production-reset-required'
WHERE id IN ('usr-admin', 'usr-merlin');
