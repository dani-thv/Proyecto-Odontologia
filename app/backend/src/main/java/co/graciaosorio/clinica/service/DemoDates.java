package co.graciaosorio.clinica.service;

import java.time.Clock;
import java.time.LocalDate;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Solo las bases de demostración tienen la función instalada por reset-demo.sql. */
@Component
@EnableScheduling
public class DemoDates {
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public DemoDates(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 0 0 * * *", zone = "America/Bogota")
    public void refresh() {
        Integer installed = jdbc.queryForObject("""
                SELECT COUNT(*) FROM information_schema.routines
                WHERE routine_schema = CURRENT_SCHEMA AND routine_name = 'refresh_clinic_demo_dates'
                """, Integer.class);
        if (installed != null && installed > 0) {
            jdbc.queryForObject("SELECT refresh_clinic_demo_dates(?)", Integer.class, LocalDate.now(clock));
        }
    }
}
