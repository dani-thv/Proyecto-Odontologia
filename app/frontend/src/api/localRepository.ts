import { clinicTime } from "@/hooks/useClinicClock";
import { treatmentEstimate } from "@/utils/treatments";
import { createDemoData } from "@/data/currentDemo";
import type { Appointment, Patient, PendingPatient, Reminder, TreatmentPlan } from "@/types";
import { toHHMM } from "@/utils/dates";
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

  const snapshot = () => copyData({ ...state, pending: [...state.pending].sort(byRequestedOn) });

  return {
    snapshot,
    load: async () => snapshot(),
    loadAppointments: async () => [...state.appointments],
    loadPending: async () => snapshot().pending,
    loadReminders: async () => [...state.reminders],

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
      const plan = { ...previous, ...input };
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
      return updated;
    },

    async addAppointment(input, fromPendingId) {
      const appointment: Appointment = { ...input, id: makeId("apt") };
      state.appointments = [...state.appointments, appointment];
      // Si venía de "pendientes de reagendar", sale de esa lista (por id, no por nombre).
      state.pending = state.pending.filter(
        (p) => p.id !== fromPendingId && !(input.patientId && p.patientId === input.patientId),
      );
      return appointment;
    },
    async updateAppointment(id, input) {
      const previous = state.appointments.find((a) => a.id === id);
      const updated: Appointment = { ...input, id };
      state.appointments = state.appointments.map((a) => (a.id === id ? updated : a));
      if (previous && previous.doctorId !== updated.doctorId) {
        state.patients = state.patients.map((p) => p.id === updated.patientId ? { ...p, doctorId: updated.doctorId } : p);
      }
      return updated;
    },
    async removeAppointment(id) {
      state.appointments = state.appointments.filter((a) => a.id !== id);
      state.reminders = state.reminders.filter((r) => r.appointmentId !== id);
    },
    async confirmReminder(id) {
      const reminder = state.reminders.find((r) => r.id === id);
      if (!reminder) return;
      state.reminders = state.reminders.map((r): Reminder => (r.id === id ? { ...r, status: "confirmed" } : r));
      state.appointments = state.appointments.map((a) =>
        a.id === reminder.appointmentId && a.status !== "attended" ? { ...a, status: "confirmed" } : a,
      );
    },
    async dismissReminder(id) {
      state.reminders = state.reminders.filter((r) => r.id !== id);
    },

    async addPatient(input) {
      const patient: Patient = { ...input, id: makeId("pat") };
      state.patients = [...state.patients, patient];
      return patient;
    },
    async addPlan(input) {
      const treatment = state.treatments?.find((t) => t.id === input.treatmentId && t.active);
      if (input.treatmentId && (!treatment || !input.startsOn)) throw new Error("Selecciona un tratamiento activo y una fecha de inicio.");
      const schedule: Pick<TreatmentPlan, "estimatedEnd" | "estimatedSessions" | "sessionMinutes"> = treatment && input.startsOn
        ? { ...treatmentEstimate(treatment, input.startsOn), sessionMinutes: treatment.defaultDurationMin }
        : {};
      const plan: TreatmentPlan = { ...input, ...schedule,
        estimatedEnd: input.estimatedEnd ?? schedule.estimatedEnd,
        estimatedSessions: input.estimatedSessions ?? schedule.estimatedSessions, id: makeId("plan"), payments: [], status: "active" };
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
        updated = { ...plan, payments: [...plan.payments, { ...input, time, id: makeId("pay") }] };
        return updated;
      });
      if (!updated) throw new Error("Tratamiento no encontrado");
      return updated;
    },
  };
}
