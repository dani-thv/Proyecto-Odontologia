package co.graciaosorio.clinica.web;

import java.io.IOException;
import java.util.Map;

import org.springframework.security.web.csrf.CsrfToken;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import co.graciaosorio.clinica.service.AccountService;
import static co.graciaosorio.clinica.config.ApiSecurity.ACCOUNT_ID;
import static co.graciaosorio.clinica.config.ApiSecurity.ACCOUNT_ROLE;
import co.graciaosorio.clinica.service.AccountService.Profile;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Cuenta")
public class AuthController {
    private final AccountService accounts;

    public AuthController(AccountService accounts) {
        this.accounts = accounts;
    }

    public record LoginRequest(@NotBlank @Size(max = 80) String username,
                               @NotBlank @Size(max = 128) String password) {}

    public record ProfileRequest(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9_.-]{3,40}",
                    message = "Usa entre 3 y 40 letras, números, puntos, guiones o guiones bajos.") String username,
            @NotBlank @Size(max = 120) String name,
            @NotNull @Pattern(regexp = "[0-9. ]{0,30}", message = "Escribe una cédula válida.") String cedula) {}

    public record PasswordRequest(@NotBlank @Size(max = 128) String currentPassword,
                                  @NotBlank @Size(min = 12, max = 128) String newPassword) {}

    @ModelAttribute
    public void disableCache(HttpServletResponse response) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Profile login(@Valid @RequestBody LoginRequest input, HttpServletRequest request) {
        Profile profile = accounts.authenticate(input.username(), input.password());
        invalidateSession(request);
        HttpSession session = request.getSession();
        session.setAttribute(ACCOUNT_ID, profile.id());
        session.setAttribute(ACCOUNT_ROLE, profile.role());
        return profile;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("token", token.getToken(), "headerName", token.getHeaderName());
    }

    @GetMapping("/session")
    public Profile session(HttpServletRequest request) {
        return accounts.getProfile(requireAccountId(request));
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        invalidateSession(request);
    }

    @PutMapping(value = "/profile", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Profile updateProfile(@Valid @RequestBody ProfileRequest input, HttpServletRequest request) {
        return accounts.updateProfile(requireAccountId(request), input.username(), input.name(), input.cedula());
    }

    @PutMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Profile uploadPhoto(@RequestParam("photo") MultipartFile photo, HttpServletRequest request) throws IOException {
        String accountId = requireAccountId(request);
        return accounts.setPhoto(accountId, photo.getBytes());
    }

    @DeleteMapping("/photo")
    public Profile removePhoto(HttpServletRequest request) {
        return accounts.setPhoto(requireAccountId(request), null);
    }

    @PutMapping(value = "/password", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody PasswordRequest input, HttpServletRequest request) {
        accounts.changePassword(requireAccountId(request), input.currentPassword(), input.newPassword());
        request.changeSessionId();
    }

    private static String requireAccountId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null && session.getAttribute(ACCOUNT_ID) instanceof String id) return id;
        throw AccountService.sessionRequired();
    }

    private static void invalidateSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
    }
}
