import { clinicTime } from "@/hooks/useClinicClock";
import { projectedPlanEnd, treatmentEstimate } from "@/utils/treatments";
import { createDemoData } from "@/data/currentDemo";
import type { Appointment, AppointmentInput, AppointmentResult, Patient, PlanInput, PendingPatient, Reminder, TreatmentPlan } from "@/types";
import { toHHMM } from "@/utils/dates";
import { validateAppointment } from "@/utils/schedule";
import { planPaid } from "@/utils/finance";
import { makeId } from "@/utils/id";
import type { ClinicData, ClinicRepository } from "./repository";

export interface LocalRepository extends ClinicRepository {
  /** Copia síncrona del estado, para arrancar la app ya cargada (pruebas). */
  snapshot(): ClinicData;
}

const copyData = (d: ClinicData): ClinicData => ({
  patients: [...d.patients],
  treatments: [...(d.treatments ?? [])],
  appointments: [...d.appointments],
  pending: [...d.pending],
  plans: d.plans.map((p) => ({ ...p, payments: [...p.payments] })),
  reminders: [...d.reminders],
});

const byRequestedOn = (a: PendingPatient, b: PendingPatient) => a.requestedOn.localeCompare(b.requestedOn);

/** Repositorio en memoria con los datos de ejemplo. Se pierde al recargar la página. */
export function createLocalRepository(seed?: Partial<ClinicData>): LocalRepository {
  let state = copyData({ ...createDemoData(clinicTime().today), ...seed });

  const inactivePatients = new Set<string>();
  const dismissed = new Set<string>();
  const visibleReminders = () => state.reminders.filter((reminder) => {
    const appointment = state.appointments.find((a) => a.id === reminder.appointmentId);
    return appointment && appointment.status !== "attended" && appointment.status !== "cancelled" && !dismissed.has(reminder.id);
  });
  const syncReminder = (appointment: Appointment, previous?: Appointment) => {
    const moved = previous && (previous.date !== appointment.date || previous.startHour !== appointment.startHour ||
      previous.startMin !== appointment.startMin);
    const reminder = state.reminders.find((r) => r.appointmentId === appointment.id);
    if (appointment.status === "pending" && !reminder) {
      state.reminders = [...state.reminders, { id: makeId("rem"), appointmentId: appointment.id, status: "pending" }];
    } else if (reminder) {
      if (moved) dismissed.delete(reminder.id);
      if (appointment.status === "pending" || appointment.status === "confirmed") {
        const status = appointment.status;
        state.reminders = state.reminders.map((r) => r === reminder ? { ...r, status } : r);
      }
    }
  };
  for (const appointment of state.appointments) {
    if (appointment.status === "pending" && !state.reminders.some((r) => r.appointmentId === appointment.id)) {
      syncReminder(appointment);
    }
  }
  const visibleAppointments = () => state.appointments.filter((a) => !a.patientId || !inactivePatients.has(a.patientId));
  const snapshot = () => {
    const appointments = visibleAppointments();
    return copyData({
      ...state,
      patients: state.patients.filter((p) => !inactivePatients.has(p.id)),
      appointments,
      pending: state.pending.filter((p) => !p.patientId || !inactivePatients.has(p.patientId)).sort(byRequestedOn),
      plans: state.plans.filter((p) => !inactivePatients.has(p.patientId)),
      reminders: visibleReminders().filter((r) => appointments.some((a) => a.id === r.appointmentId)),
    });
  };

  const requests = new Map<string, string>();

  const buildPlan = (input: PlanInput): TreatmentPlan => {
    const treatment = state.treatments?.find((t) => t.id === input.treatmentId && t.active);
    if (input.treatmentId && (!treatment || !input.startsOn)) throw new Error("Selecciona un tratamiento activo y una fecha de inicio.");
    const frequency = input.frequency ?? treatment?.frequency;
    const sessionsPerPeriod = input.sessionsPerPeriod ?? treatment?.sessionsPerPeriod ?? 1;
    const estimatedSessions = input.estimatedSessions ?? (treatment && input.startsOn
      ? treatmentEstimate(treatment, input.startsOn).estimatedSessions : undefined);
    const manualEnd = input.manualEnd ?? !!input.estimatedEnd;
    const estimatedEnd = !manualEnd && input.startsOn && frequency && estimatedSessions
      ? projectedPlanEnd(input.startsOn, estimatedSessions, frequency, sessionsPerPeriod) : input.estimatedEnd;
    return { ...input, frequency, sessionsPerPeriod: frequency ? sessionsPerPeriod : undefined,
      estimatedEnd, estimatedSessions, manualEnd, sessionMinutes: treatment?.defaultDurationMin,
      id: makeId("plan"), payments: [], status: "active" };
  };

  const saveAppointment = (input: AppointmentInput, id: string): AppointmentResult => {
    const { newPlan, requestKey, ...details } = input;
    const previousId = requestKey && requests.get(requestKey);
    const previous = previousId ? state.appointments.find((a) => a.id === previousId) : undefined;
    if (previous) return { ...previous, savedPlan: state.plans.find((p) => p.id === previous.planId) };
    const savedPlan = newPlan ? buildPlan(newPlan) : undefined;
    const appointment = savedPlan
      ? { ...details, id, planId: savedPlan.id, durationMin: savedPlan.sessionMinutes ?? details.durationMin }
      : { ...details, id };
    if (savedPlan) {
      if (savedPlan.patientId !== details.patientId) throw new Error("El tratamiento debe pertenecer al paciente seleccionado.");
      const error = validateAppointment(appointment, visibleAppointments(), id);
      if (error) throw new Error(error);
      state.plans = [...state.plans, savedPlan];
      if (requestKey) requests.set(requestKey, id);
    }
    return { ...appointment, savedPlan };
  };

  return {
    snapshot,
    load: async () => snapshot(),
    loadAppointments: async () => visibleAppointments(),
    loadPending: async () => snapshot().pending,
    loadReminders: async () => snapshot().reminders,

    async saveTreatment(input, id) {
      if (state.treatments?.some((t) => t.id !== id && t.name.toLowerCase() === input.name.toLowerCase())) {
        throw new Error("Ya existe un tratamiento con ese nombre.");
      }
      const saved = { ...input, id: id ?? makeId("treatment"),
        active: state.treatments?.find((t) => t.id === id)?.active ?? true };
      state.treatments = [...(state.treatments ?? []).filter((t) => t.id !== id), saved];
      return saved;
    },
    async archiveTreatment(id) {
      state.treatments = state.treatments?.map((t) => t.id === id ? { ...t, active: false } : t);
    },
    async restoreTreatment(id) {
      const treatment = state.treatments?.find((t) => t.id === id);
      if (!treatment) throw new Error("Tratamiento no encontrado.");
      const restored = { ...treatment, active: true };
      state.treatments = state.treatments?.map((t) => t.id === id ? restored : t);
      return restored;
    },
    async updatePlan(id, input) {
      const previous = state.plans.find((plan) => plan.id === id);
      if (!previous) throw new Error("Tratamiento no encontrado.");
      const plan = { ...previous, ...Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) };
      const attended = state.appointments.filter((a) => a.planId === id && a.status === "attended").length;
      if (plan.estimatedSessions !== undefined && plan.estimatedSessions < attended) {
        throw new Error("El total debe cubrir las sesiones ya atendidas.");
      }
      if (plan.totalCost < planPaid(previous)) throw new Error("El precio pactado debe cubrir los abonos registrados.");
      plan.payments = plan.payments.map((payment) => ({ ...payment }));
      let balance = previous.totalCost;
      [...plan.payments].sort((a, b) => a.date.localeCompare(b.date)).forEach((payment) => {
        payment.agreedTotal ??= previous.totalCost;
        payment.balanceBefore ??= balance;
        balance -= payment.amount;
      });
      state.plans = state.plans.map((p) => p.id === id ? plan : p);
      return plan;
    },
    async updateAppointmentStatus(id, status) {
      const appointment = state.appointments.find((a) => a.id === id);
      if (!appointment) throw new Error("Cita no encontrada.");
      const now = clinicTime();
      const start = `${String(appointment.startHour).padStart(2, "0")}:${String(appointment.startMin).padStart(2, "0")}`;
      if (status === "attended" && (appointment.status === "cancelled"
          || `${appointment.date}T${start}` > `${now.today}T${now.time}`)) {
        throw new Error("Solo puedes marcar como atendida una cita vigente que ya inició.");
      }
      const updated = { ...appointment, status };
      state.appointments = state.appointments.map((a) => a.id === id ? updated : a);
      syncReminder(updated, appointment);
      return updated;
    },

    async addAppointment(input, fromPendingId) {
      const result = saveAppointment(input, makeId("apt"));
      const { savedPlan: _savedPlan, ...appointment } = result;
      if (state.appointments.some((existing) => existing.id === appointment.id)) return result;
      state.appointments = [...state.appointments, appointment];
      syncReminder(appointment);
      // Si venía de "pendientes de reagendar", sale de esa lista (por id, no por nombre).
      state.pending = state.pending.filter(
        (p) => p.id !== fromPendingId && !(input.patientId && p.patientId === input.patientId),
      );
      return result;
    },
    async updateAppointment(id, input) {
      const previous = state.appointments.find((a) => a.id === id);
      const result = saveAppointment(input, id);
      const { savedPlan: _savedPlan, ...updated } = result;
      state.appointments = state.appointments.map((a) => (a.id === id ? updated : a));
      syncReminder(updated, previous);
      if (previous && previous.doctorId !== updated.doctorId) {
        state.patients = state.patients.map((p) => p.id === updated.patientId ? { ...p, doctorId: updated.doctorId } : p);
      }
      return result;
    },
    async removeAppointment(id) {
      state.appointments = state.appointments.filter((a) => a.id !== id);
      state.reminders = state.reminders.filter((r) => r.appointmentId !== id);
    },
    async confirmReminder(id) {
      const reminder = visibleReminders().find((r) => r.id === id);
      if (!reminder) return;
      state.reminders = state.reminders.map((r): Reminder => (r.id === id ? { ...r, status: "confirmed" } : r));
      state.appointments = state.appointments.map((a) =>
        a.id === reminder.appointmentId && a.status !== "attended" ? { ...a, status: "confirmed" } : a,
      );
    },
    async dismissReminder(id) {
      dismissed.add(id);
    },

    async updatePatient(id, input) {
      if (inactivePatients.has(id) || !state.patients.some((p) => p.id === id)) {
        throw new Error("Paciente no encontrado.");
      }
      if (state.patients.some((p) => p.id !== id && p.cedula === input.cedula)) {
        throw new Error("Ya existe un paciente con esta cédula.");
      }
      const patient = { ...input, id };
      state.patients = state.patients.map((p) => p.id === id ? patient : p);
      state.pending = state.pending.map((p) => p.patientId === id ? { ...p, phone: patient.phone } : p);
      return patient;
    },
    async deactivatePatient(id) {
      inactivePatients.add(id);
    },
    async addPatient(input) {
      const patient: Patient = { ...input, id: makeId("pat") };
      state.patients = [...state.patients, patient];
      return patient;
    },
    async addPlan(input) {
      const plan = buildPlan(input);
      state.plans = [...state.plans, plan];
      return plan;
    },
    async addPayment(planId, input) {
      const current = state.plans.find((plan) => plan.id === planId);
      if (!current) throw new Error("Tratamiento no encontrado.");
      if (input.amount <= 0 || input.amount > current.totalCost - current.payments.reduce((total, p) => total + p.amount, 0)) {
        throw new Error("El monto debe ser positivo y no superar el saldo pendiente.");
      }
      let updated: TreatmentPlan | undefined;
      const time = input.time ?? toHHMM(new Date());
      state.plans = state.plans.map((plan) => {
        if (plan.id !== planId) return plan;
        updated = { ...plan, payments: [...plan.payments, { ...input, time, id: makeId("pay"), agreedTotal: plan.totalCost, balanceBefore: plan.totalCost - planPaid(plan) }] };
        return updated;
      });
      if (!updated) throw new Error("Tratamiento no encontrado");
      return updated;
    },
  };
}
