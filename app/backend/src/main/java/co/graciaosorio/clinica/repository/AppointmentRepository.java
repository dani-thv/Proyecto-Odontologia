package co.graciaosorio.clinica.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import co.graciaosorio.clinica.domain.Appointment;
import co.graciaosorio.clinica.domain.AppointmentStatus;

public interface AppointmentRepository extends JpaRepository<Appointment, Long>, JpaSpecificationExecutor<Appointment> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select a from Appointment a where a.id = :id")
    java.util.Optional<Appointment> findForUpdate(Long id);

    @org.springframework.data.jpa.repository.Query("""
            select a from Appointment a left join a.patient p
            where a.doctor.id = :doctorId and a.date = :date and (p is null or p.active = true)
            """)
    List<Appointment> findByDoctorIdAndDate(String doctorId, LocalDate date);

    List<Appointment> findByDateOrderByStartTime(LocalDate date);

    long countByPlanIdAndStatus(Long planId, AppointmentStatus status);

    java.util.Optional<Appointment> findByRequestKey(String requestKey);

    @org.springframework.data.jpa.repository.Query("""
            select count(a) from Appointment a left join a.patient p
            where a.status = :status and a.date >= :date and (p is null or p.active = true)
            """)
    long countByStatusAndDateGreaterThanEqual(AppointmentStatus status, LocalDate date);
}
