package co.graciaosorio.clinica.config;

import co.graciaosorio.clinica.service.AccountService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("production")
class ProductionAccounts {
    @Bean
    ApplicationRunner initializeAccounts(AccountService accounts,
            @Value("${CLINIC_ADMIN_PASSWORD:}") String admin,
            @Value("${CLINIC_STAFF_PASSWORD:}") String staff,
            @Value("${DB_PASSWORD}") String databasePassword) {
        return args -> {
            if (databasePassword.length() < 16) {
                throw new IllegalStateException("DB_PASSWORD debe tener al menos 16 caracteres en producción.");
            }
            accounts.initializeProductionPasswords(admin, staff);
        };
    }
}
