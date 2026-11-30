package co.graciaosorio.clinica.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Objects;

import co.graciaosorio.clinica.domain.TreatmentPlan;
import co.graciaosorio.clinica.repository.TreatmentPlanRepository;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import co.graciaosorio.clinica.domain.Appointment;
import co.graciaosorio.clinica.domain.AppointmentStatus;
import co.graciaosorio.clinica.domain.Doctor;
import co.graciaosorio.clinica.domain.Patient;
import co.graciaosorio.clinica.dto.Dtos.AppointmentDto;
import co.graciaosorio.clinica.dto.Dtos.AppointmentRequest;
import co.graciaosorio.clinica.dto.Dtos.PendingDto;
import co.graciaosorio.clinica.dto.Mappers;
import co.graciaosorio.clinica.exception.ApiException;
import co.graciaosorio.clinica.repository.AppointmentRepository;
import co.graciaosorio.clinica.repository.DoctorRepository;
import co.graciaosorio.clinica.repository.PatientRepository;
import co.graciaosorio.clinica.repository.PendingRescheduleRepository;
import jakarta.persistence.criteria.Predicate;

@Service
@Transactional(readOnly = true)
public class AppointmentService {

    private final AppointmentRepository appointments;
    private final DoctorRepository doctors;
    private final PatientRepository patients;
    private final PendingRescheduleRepository pending;
    private final TreatmentPlanRepository plans;
    private final Clock clock;

    public AppointmentService(AppointmentRepository appointments, DoctorRepository doctors,
                              PatientRepository patients, PendingRescheduleRepository pending,
                              TreatmentPlanRepository plans, Clock clock) {
        this.appointments = appointments;
        this.doctors = doctors;
        this.patients = patients;
        this.pending = pending;
        this.plans = plans;
        this.clock = clock;
    }

    public List<AppointmentDto> list(LocalDate from, LocalDate to, String doctorId) {
        Specification<Appointment> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("date"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("date"), to));
            }
            if (doctorId != null && !doctorId.isBlank()) {
                predicates.add(cb.equal(root.get("doctor").get("id"), doctorId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return appointments.findAll(spec, Sort.by("date", "startTime")).stream().map(Mappers::toDto).toList();
    }

    public AppointmentDto get(Long id) {
        return Mappers.toDto(find(id));
    }

    public List<PendingDto> pendingReschedule() {
        return pending.findAllByOrderByRequestedOnAscIdAsc().stream().map(Mappers::toDto).toList();
    }

    /**
     * @param fromPendingId paciente de "pendientes de reagendar" que se está agendando; sale de esa lista
     *                      (igual que cualquier otra solicitud pendiente del mismo paciente).
     */
    @Transactional
    public AppointmentDto create(AppointmentRequest req, Long fromPendingId) {
        Appointment appointment = new Appointment();
        apply(appointment, req, null);
        Appointment saved = appointments.save(appointment);

        if (fromPendingId != null) {
            pending.deleteById(fromPendingId);
        }
        if (saved.getPatient() != null) {
            pending.deleteByPatientId(saved.getPatient().getId());
        }
        return Mappers.toDto(saved);
    }

    @Transactional
    public AppointmentDto update(Long id, AppointmentRequest req) {
        Appointment appointment = find(id);
        String previousDoctorId = appointment.getDoctor().getId();
        apply(appointment, req, id);
        if (appointment.getPatient() != null && !previousDoctorId.equals(appointment.getDoctor().getId())) {
            appointment.getPatient().assignDoctor(appointment.getDoctor());
        }
        return Mappers.toDto(appointment);
    }

    @Transactional
    public AppointmentDto updateStatus(Long id, AppointmentStatus status) {
        Appointment appointment = find(id);
        if (status != AppointmentStatus.CANCELLED) {
            // Reactivar una cita cancelada puede chocar con otra que ocupó su horario.
            ClinicSchedule.requireNoConflict(
                    appointments.findByDoctorIdAndDate(appointment.getDoctor().getId(), appointment.getDate()),
                    appointment.startMinutes(), appointment.getDurationMin(), id);
        }
        requireAttendance(appointment, status);
        if (status == AppointmentStatus.ATTENDED || status == AppointmentStatus.CANCELLED) appointment.keepScheduledDate();
        appointment.setStatus(status);
        return Mappers.toDto(appointment);
    }

    private void requireAttendance(Appointment appointment, AppointmentStatus status) {
        if (status == AppointmentStatus.ATTENDED
                && appointment.getStatus() != AppointmentStatus.ATTENDED
                && (appointment.getStatus() == AppointmentStatus.CANCELLED
                || LocalDateTime.of(appointment.getDate(), appointment.getStartTime()).isAfter(LocalDateTime.now(clock)))) {
            throw ApiException.unprocessable("Solo puedes marcar como atendida una cita vigente que ya inició.");
        }
    }


    @Transactional
    public void delete(Long id) {
        appointments.delete(find(id));
    }

    private void apply(Appointment target, AppointmentRequest req, Long ignoreId) {
        Doctor doctor = doctors.findById(req.doctorId())
                .orElseThrow(() -> ApiException.unprocessable("El doctor '" + req.doctorId() + "' no existe."));
        Patient patient = req.patientId() == null || req.patientId().isBlank()
                ? null
                : patients.findById(Formats.id(req.patientId(), "paciente"))
                        .orElseThrow(() -> ApiException.notFound("Paciente", req.patientId()));
        if (req.patient().isBlank()) {
            throw ApiException.badRequest("Escribe el nombre del paciente.");
        }

        TreatmentPlan previous = target.getPlan();
        TreatmentPlan plan = req.planId() == null || req.planId().isBlank() ? null
                : plans.findById(Formats.id(req.planId(), "plan")).orElseThrow(
                        () -> ApiException.notFound("Plan", req.planId()));
        boolean samePlan = plan != null && previous != null && Objects.equals(previous.getId(), plan.getId());
        if (plan != null && (patient == null || !plan.getPatient().getId().equals(patient.getId()))) {
            throw ApiException.unprocessable("El tratamiento debe pertenecer al paciente seleccionado.");
        }
        if (plan != null && !samePlan && (!"active".equals(plan.getStatus()) || plan.getSessionMinutes() == null)) {
            throw ApiException.unprocessable("Selecciona un plan activo con duración de sesión.");
        }
        int duration = samePlan ? target.getDurationMin() : plan != null ? plan.getSessionMinutes() : req.durationMin();
        LocalTime time = LocalTime.of(req.startHour(), req.startMin());
        if (req.status() == AppointmentStatus.ATTENDED
                && (target.getStatus() != AppointmentStatus.ATTENDED
                    || LocalDateTime.of(req.date(), time).isAfter(LocalDateTime.now(clock)))) {
            throw ApiException.unprocessable("Marca la cita como atendida desde su acción de asistencia.");
        }
        if (ignoreId != null && (!req.date().equals(target.getDate()) || !time.equals(target.getStartTime())
                || !doctor.getId().equals(target.getDoctor().getId()))) {
            target.keepScheduledDate();
        }
        int start = req.startHour() * 60 + req.startMin();
        ClinicSchedule.requireWithinHours(req.date(), start, duration);
        if (req.status() != AppointmentStatus.CANCELLED) {
            ClinicSchedule.requireNoConflict(appointments.findByDoctorIdAndDate(doctor.getId(), req.date()), start,
                    duration, ignoreId);
        }

        String name = plan != null ? plan.getConcept() : req.treatment() == null ? "" : req.treatment().trim();
        target.set(patient, patient != null ? patient.getFullName() : req.patient().trim(), name, doctor,
                req.date(), time, duration, req.status());
        target.assignPlan(plan);
    }

    private Appointment find(Long id) {
        return appointments.findById(id).orElseThrow(() -> ApiException.notFound("Cita", id));
    }
}
