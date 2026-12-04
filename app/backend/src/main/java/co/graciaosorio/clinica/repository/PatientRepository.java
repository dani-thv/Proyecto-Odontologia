package co.graciaosorio.clinica.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import co.graciaosorio.clinica.domain.Patient;

public interface PatientRepository extends JpaRepository<Patient, Long>, JpaSpecificationExecutor<Patient> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Patient p where p.id = :id")
    Optional<Patient> findForUpdate(Long id);

    long countByActiveTrue();

    boolean existsByDocumentId(String documentId);

    Optional<Patient> findByDocumentId(String documentId);

    /** Saldos desde la vista patient_balance: cada fila es [patient_id, balance]. */
    @Query(value = "select patient_id, balance from patient_balance", nativeQuery = true)
    List<Object[]> findBalanceRows();
}
