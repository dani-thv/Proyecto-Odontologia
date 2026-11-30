package co.graciaosorio.clinica.service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import co.graciaosorio.clinica.exception.ApiException;

@Service
public class AccountService {
    public record Profile(String id, String username, String name, String cedula, String role,
                          String roleLabel, String initials, String photo) {}

    private record Credentials(Profile profile, String passwordHash) {}

    private static final String ACCOUNT = """
            SELECT id, username, full_name, document_id, role, password_hash, photo FROM user_account
            """;
    private static final String DUMMY_HASH = "00000000000000000000000000000000:"
            + "0000000000000000000000000000000000000000000000000000000000000000";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final HexFormat HEX = HexFormat.of();
    private static final int PBKDF2_ITERATIONS = 600_000;

    private static final RowMapper<Credentials> READ_ACCOUNT = (row, index) -> new Credentials(
            profile(row.getString("id"), row.getString("username"), row.getString("full_name"),
                    row.getString("document_id"), row.getString("role"), row.getString("photo")), row.getString("password_hash"));

    private final JdbcTemplate jdbc;

    public AccountService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Profile authenticate(String username, String password) {
        Credentials account = jdbc.query(ACCOUNT + " WHERE username_key = ?", READ_ACCOUNT, usernameKey(username))
                .stream().findFirst().orElse(null);
        boolean matches = matchesPassword(password, account == null ? DUMMY_HASH : account.passwordHash());
        if (!matches || account == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Usuario o contraseña incorrectos.");
        }
        return account.profile();
    }

    public Profile getProfile(String id) {
        return jdbc.query(ACCOUNT + " WHERE id = ?", READ_ACCOUNT, id).stream().findFirst()
                .orElseThrow(AccountService::sessionRequired).profile();
    }

    @Transactional
    public Profile updateProfile(String id, String username, String name, String cedula) {
        String cleanUsername = username.strip();
        String cleanName = name.strip();
        String document = cedula.replaceAll("[. ]", "");
        if (cleanName.length() < 2) throw ApiException.badRequest("Escribe tu nombre completo.");
        if (!document.isEmpty() && (document.length() < 6 || document.length() > 20)) {
            throw ApiException.badRequest("La cédula debe tener entre 6 y 20 dígitos.");
        }
        try {
            jdbc.update("""
                    UPDATE user_account SET username = ?, username_key = ?, full_name = ?, document_id = ? WHERE id = ?
                    """, cleanUsername, usernameKey(cleanUsername), cleanName, document, id);
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("Ese nombre de usuario ya está en uso.");
        }
        return getProfile(id);
    }

    @Transactional
    public Profile setPhoto(String id, byte[] photo) {
        String encoded = photo == null ? null : encodePhoto(photo);
        jdbc.update("UPDATE user_account SET photo = ? WHERE id = ?", encoded, id);
        return getProfile(id);
    }

    @Transactional
    public void changePassword(String id, String currentPassword, String newPassword) {
        Credentials account = jdbc.query(ACCOUNT + " WHERE id = ? FOR UPDATE", READ_ACCOUNT, id)
                .stream().findFirst().orElseThrow(AccountService::sessionRequired);
        if (!matchesPassword(currentPassword, account.passwordHash())) {
            throw ApiException.badRequest("La contraseña actual es incorrecta.");
        }
        String cleanPassword = newPassword.strip();
        if (cleanPassword.length() < 12) {
            throw ApiException.badRequest("La nueva contraseña debe tener al menos 12 caracteres.");
        }
        jdbc.update("UPDATE user_account SET password_hash = ? WHERE id = ?", hashPassword(cleanPassword), id);
    }

    @Transactional
    public void initializeProductionPasswords(String admin, String secretary) {
        Integer pending = jdbc.queryForObject(
                "SELECT count(*) FROM user_account WHERE password_hash = 'production-reset-required'", Integer.class);
        if (pending == null || pending == 0) return;
        if (admin.length() < 16 || secretary.length() < 16 || admin.length() > 128 || secretary.length() > 128
                || admin.equals(secretary) || !admin.equals(admin.strip()) || !secretary.equals(secretary.strip())) {
            throw new IllegalStateException("Configura dos contraseñas iniciales diferentes de 16 a 128 caracteres.");
        }
        jdbc.update("UPDATE user_account SET password_hash = ? WHERE id = ? AND password_hash = 'production-reset-required'",
                hashPassword(admin), "usr-admin");
        jdbc.update("UPDATE user_account SET password_hash = ? WHERE id = ? AND password_hash = 'production-reset-required'",
                hashPassword(secretary), "usr-merlin");
    }

    private static String hashPassword(String password) {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        return HEX.formatHex(salt) + ":" + HEX.formatHex(deriveKey(password, salt));
    }

    public static ApiException sessionRequired() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Inicia sesión para acceder a tu cuenta.");
    }

    private static Profile profile(String id, String username, String name, String cedula, String role, String photo) {
        String[] parts = name.split("\\s+");
        String initials = new String(Character.toChars(parts[0].codePointAt(0)));
        if (parts.length > 1) initials += new String(Character.toChars(parts[1].codePointAt(0)));
        String roleLabel = role.equals("admin") ? "Administrador" : "Recepción & Caja";
        return new Profile(id, username, name, cedula, role, roleLabel, initials.toUpperCase(Locale.ROOT), photo);
    }

    private static String encodePhoto(byte[] photo) {
        if (photo.length == 0 || photo.length > 128 * 1024) {
            throw ApiException.badRequest("Elige una foto de perfil válida.");
        }
        try (var source = new MemoryCacheImageInputStream(new ByteArrayInputStream(photo))) {
            var readers = ImageIO.getImageReaders(source);
            if (!readers.hasNext()) throw ApiException.badRequest("La foto no se pudo abrir.");
            var reader = readers.next();
            try {
                reader.setInput(source, true, true);
                if (!reader.getFormatName().equalsIgnoreCase("JPEG") || reader.getWidth(0) > 256 || reader.getHeight(0) > 256) {
                    throw ApiException.badRequest("El formato o las dimensiones de la foto no son válidos.");
                }
                var output = new ByteArrayOutputStream();
                if (!ImageIO.write(reader.read(0), "jpeg", output)) {
                    throw ApiException.badRequest("La foto no se pudo guardar.");
                }
                return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(output.toByteArray());
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw ApiException.badRequest("La foto no se pudo abrir.");
        }
    }

    private static String usernameKey(String username) {
        return username.strip().toLowerCase(Locale.ROOT);
    }

    private static boolean matchesPassword(String password, String hash) {
        if ("production-reset-required".equals(hash)) return false;
        String[] parts = hash.split(":", 2);
        byte[] actual = deriveKey(password.strip(), HEX.parseHex(parts[0]));
        return MessageDigest.isEqual(actual, HEX.parseHex(parts[1]));
    }

    private static byte[] deriveKey(String password, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, PBKDF2_ITERATIONS, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo verificar la contraseña.", e);
        } finally {
            spec.clearPassword();
        }
    }
}
