package co.graciaosorio.clinica.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import co.graciaosorio.clinica.domain.Appointment;
import co.graciaosorio.clinica.domain.AppointmentStatus;
import co.graciaosorio.clinica.domain.Reminder;
import co.graciaosorio.clinica.domain.ReminderStatus;
import co.graciaosorio.clinica.repository.AppointmentRepository;
import co.graciaosorio.clinica.dto.Dtos.ReminderDto;
import co.graciaosorio.clinica.dto.Mappers;
import co.graciaosorio.clinica.exception.ApiException;
import co.graciaosorio.clinica.repository.ReminderRepository;

@Service
@Transactional(readOnly = true)
public class ReminderService {

    private final ReminderRepository reminders;

    private final AppointmentRepository appointments;

    public ReminderService(ReminderRepository reminders, AppointmentRepository appointments) {
        this.reminders = reminders;
        this.appointments = appointments;
    }

    public List<ReminderDto> list() {
        return reminders.findAllWithDetails().stream()
                .filter(r -> r.getStatus() != ReminderStatus.DISMISSED)
                .filter(r -> r.getAppointment().hasVisiblePatient() && isEligible(r.getAppointment()))
                .map(Mappers::toDto).toList();
    }

    /** Marca el recordatorio como confirmado y deja la cita en estado confirmada. */
    @Transactional
    public ReminderDto confirm(Long id) {
        Reminder reminder = lockReminder(id);
        Appointment appointment = reminder.getAppointment();
        if (!isEligible(appointment) || reminder.getStatus() == ReminderStatus.DISMISSED) {
            throw ApiException.unprocessable("Este recordatorio ya no está disponible.");
        }
        appointment.setStatus(AppointmentStatus.CONFIRMED);
        reminder.setStatus(ReminderStatus.CONFIRMED);
        return Mappers.toDto(reminder);
    }

    @Transactional
    public void dismiss(Long id) {
        lockReminder(id).setStatus(ReminderStatus.DISMISSED);
    }

    /** Se ejecuta dentro de la transacción que guardó o actualizó la cita. */
    @Transactional
    public void sync(Appointment appointment, boolean rescheduled) {
        Reminder reminder = reminders.findByAppointmentId(appointment.getId()).orElse(null);
        if (appointment.getStatus() == AppointmentStatus.PENDING) {
            if (reminder == null) reminders.save(new Reminder(appointment));
            else if (rescheduled || reminder.getStatus() == ReminderStatus.CONFIRMED) reminder.setStatus(ReminderStatus.PENDING);
        } else if (reminder != null && appointment.getStatus() == AppointmentStatus.CONFIRMED
                && (rescheduled || reminder.getStatus() != ReminderStatus.DISMISSED)) {
            reminder.setStatus(ReminderStatus.CONFIRMED);
        }
    }

    private static boolean isEligible(Appointment appointment) {
        return appointment.getStatus() != AppointmentStatus.CANCELLED &&
                appointment.getStatus() != AppointmentStatus.ATTENDED;
    }

    private Reminder lockReminder(Long id) {
        Long appointmentId = reminders.findAppointmentId(id)
                .orElseThrow(() -> ApiException.notFound("Recordatorio", id));
        appointments.findForUpdate(appointmentId).orElseThrow(() -> ApiException.notFound("Recordatorio", id));
        return reminders.findById(id).orElseThrow(() -> ApiException.notFound("Recordatorio", id));
    }
}
