export type AppointmentStatus = "confirmed" | "pending" | "urgent" | "cancelled" | "attended";

export type DoctorId = "carlos" | "liliana";

export interface Doctor {
  id: DoctorId;
  name: string;
  /** Texto largo para pestañas y selects. */
  label: string;
  specialty: string;
}

export interface Patient {
  id: string;
  name: string;
  /** Cédula con puntos, tal como se muestra en pantalla. */
  cedula: string;
  doctorId: DoctorId;
  phone: string;
  /** Fecha ISO (YYYY-MM-DD) o null si nunca ha venido. */
  lastVisit: string | null;
}

export interface Appointment {
  id: string;
  /** null en citas antiguas sin un paciente vinculado. */
  patientId: string | null;
  patient: string;
  treatment: string;
  planId?: string | null;
  doctorId: DoctorId;
  /** Fecha ISO (YYYY-MM-DD). */
  date: string;
  startHour: number;
  startMin: number;
  durationMin: number;
  status: AppointmentStatus;
}

export type AppointmentInput = Omit<Appointment, "id">;

export interface PendingPatient {
  id: string;
  patientId: string | null;
  name: string;
  treatment: string;
  phone: string;
  /** Fecha ISO en que quedó pendiente; la pantalla la muestra como "Hoy", "Ayer", "Hace N días". */
  requestedOn: string;
}

export type PaymentMethod = "Efectivo" | "Transferencia" | "Datáfono";

export interface Payment {
  id: string;
  /** Fecha ISO (YYYY-MM-DD). */
  date: string;
  /** Hora de registro (HH:mm). */
  time?: string;
  concept: string;
  amount: number;
  method: PaymentMethod;
}

export type TreatmentFrequency = "single" | "weekly" | "monthly";
export interface TreatmentInput {
  name: string;
  basePrice: number | null;
  defaultDurationMin: number;
  frequency: TreatmentFrequency;
  sessionsPerPeriod: number;
  durationCount: number | null;
  durationUnit: "weeks" | "months" | null;
}
export interface Treatment extends TreatmentInput {
  id: string;
  active: boolean;
}

export type PlanStatus = "active" | "paused" | "completed";
export interface PlanProgress {
  status: PlanStatus;
  estimatedSessions?: number;
}

export interface TreatmentPlan {
  treatmentId?: string;
  startsOn?: string;
  estimatedEnd?: string;
  estimatedSessions?: number;
  sessionMinutes?: number;
  status?: PlanStatus;
  id: string;
  patientId: string;
  concept: string;
  totalCost: number;
  payments: Payment[];
}

export interface Reminder {
  id: string;
  appointmentId: string;
  status: "pending" | "confirmed";
}

export type UserRole = "admin" | "secretaria";

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  cedula: string;
  role: UserRole;
  roleLabel: string;
  initials: string;
  photo?: string | null;
}
