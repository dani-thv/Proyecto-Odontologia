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
    private final PaymentService paymentService;
    private final ReminderService reminderService;

    public AppointmentService(AppointmentRepository appointments, DoctorRepository doctors,
                              PatientRepository patients, PendingRescheduleRepository pending,
                              TreatmentPlanRepository plans, Clock clock, PaymentService paymentService, ReminderService reminderService) {
        this.appointments = appointments;
        this.doctors = doctors;
        this.patients = patients;
        this.pending = pending;
        this.plans = plans;
        this.clock = clock;
        this.paymentService = paymentService;
        this.reminderService = reminderService;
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
        return appointments.findAll(spec, Sort.by("date", "startTime")).stream()
                .filter(Appointment::hasVisiblePatient).map(Mappers::toDto).toList();
    }

    public AppointmentDto get(Long id) {
        return Mappers.toDto(find(id));
    }

    public List<PendingDto> pendingReschedule() {
        return pending.findAllByOrderByRequestedOnAscIdAsc().stream()
                .filter(p -> p.getPatient() == null || p.getPatient().isActive()).map(Mappers::toDto).toList();
    }

    /**
     * @param fromPendingId paciente de "pendientes de reagendar" que se está agendando; sale de esa lista
     *                      (igual que cualquier otra solicitud pendiente del mismo paciente).
     */
    @Transactional
    public AppointmentDto create(AppointmentRequest req, Long fromPendingId) {
        var existing = previousRequest(req);
        if (existing != null) return appointmentResult(existing, req);
        Appointment appointment = new Appointment();
        apply(appointment, req, null, resolvePlanId(req));
        appointment.setRequestKey(req.newPlan() == null ? null : req.requestKey());
        Appointment saved = appointments.save(appointment);
        reminderService.sync(saved, false);

        if (fromPendingId != null) {
            pending.deleteById(fromPendingId);
        }
        if (saved.getPatient() != null) {
            pending.deleteByPatientId(saved.getPatient().getId());
        }
        return appointmentResult(saved, req);
    }

    @Transactional
    public AppointmentDto update(Long id, AppointmentRequest req) {
        var existing = previousRequest(req);
        if (existing != null) {
            if (!existing.getId().equals(id)) throw ApiException.unprocessable("La solicitud corresponde a otra cita.");
            return appointmentResult(existing, req);
        }
        Appointment appointment = findForUpdate(id);
        boolean rescheduled = !appointment.getDate().equals(req.date())
                || !appointment.getStartTime().equals(LocalTime.of(req.startHour(), req.startMin()));
        String previousDoctorId = appointment.getDoctor().getId();
        apply(appointment, req, id, resolvePlanId(req));
        if (req.newPlan() != null) appointment.setRequestKey(req.requestKey());
        if (appointment.getPatient() != null && !previousDoctorId.equals(appointment.getDoctor().getId())) {
            appointment.getPatient().assignDoctor(appointment.getDoctor());
        }
        reminderService.sync(appointment, rescheduled);
        return appointmentResult(appointment, req);
    }

    private AppointmentDto appointmentResult(Appointment appointment, AppointmentRequest request) {
        return Mappers.toDto(appointment, request.newPlan() == null ? null : Mappers.toDto(appointment.getPlan()));
    }

    private Appointment previousRequest(AppointmentRequest req) {
        if (req.newPlan() == null) return null;
        if (req.requestKey() == null || req.requestKey().isBlank() ||
                req.patientId() == null || !req.patientId().equals(req.newPlan().patientId()) ||
                req.newPlan().treatmentId() == null || req.newPlan().treatmentId().isBlank() || req.planId() != null) {
            throw ApiException.unprocessable("Revisa los datos del plan y de la cita.");
        }
        Long patientId = Formats.id(req.patientId(), "paciente");
        patients.findForUpdate(patientId).filter(Patient::isActive).orElseThrow(() -> ApiException.notFound("Paciente", patientId));
        Appointment previous = appointments.findByRequestKey(req.requestKey()).orElse(null);
        if (previous != null && !previous.getPatient().getId().equals(patientId)) {
            throw ApiException.unprocessable("La solicitud corresponde a otro paciente.");
        }
        return previous;
    }

    private String resolvePlanId(AppointmentRequest req) {
        return req.newPlan() == null ? req.planId() : paymentService.create(req.newPlan()).id();
    }

    @Transactional
    public AppointmentDto updateStatus(Long id, AppointmentStatus status) {
        Appointment appointment = findForUpdate(id);
        if (status != AppointmentStatus.CANCELLED) {
            // Reactivar una cita cancelada puede chocar con otra que ocupó su horario.
            ClinicSchedule.requireNoConflict(
                    appointments.findByDoctorIdAndDate(appointment.getDoctor().getId(), appointment.getDate()),
                    appointment.startMinutes(), appointment.getDurationMin(), id);
        }
        requireAttendance(appointment, status);
        if (status == AppointmentStatus.ATTENDED || status == AppointmentStatus.CANCELLED) appointment.keepScheduledDate();
        appointment.setStatus(status);
        reminderService.sync(appointment, false);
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


    private Appointment findForUpdate(Long id) {
        return appointments.findForUpdate(id).orElseThrow(() -> ApiException.notFound("Cita", id));
    }

    @Transactional
    public void delete(Long id) {
        appointments.delete(find(id));
    }

    private void apply(Appointment target, AppointmentRequest req, Long ignoreId, String planId) {
        Doctor doctor = doctors.findById(req.doctorId())
                .orElseThrow(() -> ApiException.unprocessable("El doctor '" + req.doctorId() + "' no existe."));
        Patient patient = req.patientId() == null || req.patientId().isBlank()
                ? null
                : patients.findForUpdate(Formats.id(req.patientId(), "paciente")).filter(Patient::isActive)
                        .orElseThrow(() -> ApiException.notFound("Paciente", req.patientId()));
        if (req.patient().isBlank()) {
            throw ApiException.badRequest("Escribe el nombre del paciente.");
        }

        TreatmentPlan previous = target.getPlan();
        TreatmentPlan plan = planId == null || planId.isBlank() ? null
                : plans.findById(Formats.id(planId, "plan")).orElseThrow(
                        () -> ApiException.notFound("Plan", planId));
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
