package co.graciaosorio.clinica.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import co.graciaosorio.clinica.domain.TreatmentPlan;

public interface TreatmentPlanRepository extends JpaRepository<TreatmentPlan, Long> {

    List<TreatmentPlan> findAllByOrderByIdAsc();

    List<TreatmentPlan> findByPatientIdOrderByIdAsc(Long patientId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from TreatmentPlan p where p.id = :id")
    java.util.Optional<TreatmentPlan> findForUpdate(Long id);

    boolean existsByPatientId(Long patientId);
}
