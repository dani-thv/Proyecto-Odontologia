import type {
  Appointment, AppointmentInput, AppointmentResult, Patient, PendingPatient, Payment, Reminder, TreatmentPlan, Treatment, TreatmentInput, AppointmentStatus, PlanProgress,
} from "@/types";

export interface ClinicData {
  patients: Patient[];
  treatments?: Treatment[];
  appointments: Appointment[];
  pending: PendingPatient[];
  plans: TreatmentPlan[];
  reminders: Reminder[];
}

/**
 * Origen de datos de la app. `apiRepository` habla con el backend; `localRepository` guarda todo en
 * memoria (pruebas automáticas y "modo demostración" cuando no hay servidor).
 */
export interface ClinicRepository {
  load(): Promise<ClinicData>;
  saveTreatment(input: TreatmentInput, id?: string): Promise<Treatment>;
  archiveTreatment(id: string): Promise<void>;
  restoreTreatment(id: string): Promise<Treatment>;
  updatePlan(id: string, input: PlanProgress): Promise<TreatmentPlan>;
  updateAppointmentStatus(id: string, status: AppointmentStatus): Promise<Appointment>;
  loadAppointments(): Promise<Appointment[]>;
  loadPending(): Promise<PendingPatient[]>;
  loadReminders(): Promise<Reminder[]>;

  addAppointment(input: AppointmentInput, fromPendingId?: string): Promise<AppointmentResult>;
  updateAppointment(id: string, input: AppointmentInput): Promise<AppointmentResult>;
  removeAppointment(id: string): Promise<void>;
  confirmReminder(id: string): Promise<void>;
  dismissReminder(id: string): Promise<void>;

  updatePatient(id: string, input: Omit<Patient, "id">): Promise<Patient>;
  deactivatePatient(id: string): Promise<void>;
  addPatient(input: Omit<Patient, "id">): Promise<Patient>;
  addPlan(input: Omit<TreatmentPlan, "id" | "payments">): Promise<TreatmentPlan>;
  /** Devuelve el tratamiento actualizado (con el abono nuevo). */
  addPayment(planId: string, input: Omit<Payment, "id">): Promise<TreatmentPlan>;
}
