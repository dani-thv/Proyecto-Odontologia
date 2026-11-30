CREATE TABLE user_account (
    id            VARCHAR(40)  PRIMARY KEY,
    username      VARCHAR(40)  NOT NULL,
    username_key  VARCHAR(40)  NOT NULL UNIQUE,
    full_name     VARCHAR(120) NOT NULL,
    document_id   VARCHAR(20)  NOT NULL DEFAULT '',
    role          VARCHAR(20)  NOT NULL,
    password_hash VARCHAR(120) NOT NULL
);

-- Preserve access for the two existing accounts using salted PBKDF2 hashes.
INSERT INTO user_account (id, username, username_key, full_name, role, password_hash) VALUES
    ('usr-merlin', 'Merlin', 'merlin', 'Merlin', 'secretaria', '65a1865788417f7caa252b78b728cbc6:a02260877283e3aaf70263a0183c039ef09a124b88ea4a0129011f3712ec0db7'),
    ('usr-admin', 'admin', 'admin', 'Administrador', 'admin', '58bfa3304d30edda4f4867051ce0d815:30fe6f728bf82af6c45a6cbfb282de9153c105006b11ecbba20195e16cea2f26');
