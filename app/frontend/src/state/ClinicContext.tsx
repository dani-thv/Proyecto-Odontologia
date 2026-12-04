import { ApiError } from "@/api/http";
import { clinicTime, useClinicClock } from "@/hooks/useClinicClock";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Appointment, AppointmentInput, Patient, Payment, TreatmentPlan } from "@/types";
import { createApiRepository, pingApi } from "@/api/apiRepository";
import { createLocalRepository } from "@/api/localRepository";
import type { ClinicData, ClinicRepository } from "@/api/repository";
import { messageOf } from "@/api/http";

export type ClinicState = ClinicData;

export interface ClinicActions {
  saveTreatment: ClinicRepository["saveTreatment"];
  archiveTreatment: ClinicRepository["archiveTreatment"];
  restoreTreatment: ClinicRepository["restoreTreatment"];
  updatePlan: ClinicRepository["updatePlan"];
  updateAppointmentStatus: ClinicRepository["updateAppointmentStatus"];
  addAppointment: (input: AppointmentInput, fromPendingId?: string) => Promise<Appointment>;
  updateAppointment: (id: string, input: AppointmentInput) => Promise<void>;
  removeAppointment: (id: string) => Promise<void>;
  confirmReminder: (reminderId: string) => Promise<void>;
  dismissReminder: (reminderId: string) => Promise<void>;
  updatePatient: ClinicRepository["updatePatient"];
  deactivatePatient: ClinicRepository["deactivatePatient"];
  addPatient: (input: Omit<Patient, "id">) => Promise<Patient>;
  addPayment: (planId: string, input: Omit<Payment, "id">) => Promise<void>;
  addPlan: (input: Omit<TreatmentPlan, "id" | "payments">) => Promise<TreatmentPlan>;
}

export interface ClinicConnection {
  status: "loading" | "ready" | "error";
  /** Mensaje del último fallo de carga. */
  error: string | null;
  /** true cuando el usuario eligió seguir sin servidor, con datos de ejemplo en memoria. */
  demoMode: boolean;
  retry: () => void;
  continueInDemoMode: () => void;
  returnToServer: () => void;
}

type ClinicContextValue = ClinicState & ClinicActions & ClinicConnection;

const ClinicContext = createContext<ClinicContextValue | null>(null);

const EMPTY: ClinicState = { patients: [], appointments: [], pending: [], plans: [], reminders: [] };

interface ProviderProps {
  serverEnabled?: boolean;
  children: ReactNode;
  /** Por defecto, la API del backend. */
  repository?: ClinicRepository;
  /** Datos ya cargados: la app arranca lista sin pasar por "cargando" (pruebas). */
  initialData?: ClinicState;
}

/** Única fuente de datos de la app; toda lectura/escritura pasa por el repositorio. */
export function ClinicProvider({ children, repository, initialData, serverEnabled = true }: ProviderProps) {
  const [repo, setRepo] = useState<ClinicRepository>(() => repository ?? createApiRepository());
  const [data, setData] = useState<ClinicState>(initialData ?? EMPTY);
  const [status, setStatus] = useState<ClinicConnection["status"]>(initialData ? "ready" : "loading");
  const [error, setError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { today } = useClinicClock();
  const previousDay = useRef(clinicTime().today);

  useEffect(() => {
    if (status !== "ready" || previousDay.current === today) return;
    previousDay.current = today;
    if (demoMode) return;
    // Da tiempo a que el backend mueva sus ejemplos al llegar la medianoche.
    const timeout = window.setTimeout(() => {
      void repo.load().then(setData).catch(() => {});
    }, 1_500);
    return () => window.clearTimeout(timeout);
  }, [today, repo, demoMode, status]);

  useEffect(() => {
    if (initialData && attempt === 0) return;
    let cancelled = false;
    setStatus("loading");
    if (!serverEnabled && !demoMode) {
      setData(EMPTY);
      pingApi().catch(() => { if (!cancelled) setStatus("error"); });
      return () => { cancelled = true; };
    }
    repo
      .load()
      .then((loaded) => {
        if (cancelled) return;
        setData(loaded);
        setError(null);
        setStatus("ready");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(messageOf(e));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
    // initialData solo cuenta en el primer render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, attempt, serverEnabled, demoMode]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const continueInDemoMode = useCallback(() => {
    setStatus("loading");
    setRepo(createLocalRepository());
    setDemoMode(true);
    setAttempt((n) => n + 1);
  }, []);
  const returnToServer = useCallback(() => {
    setStatus("loading");
    setRepo(repository ?? createApiRepository());
    setDemoMode(false);
    setAttempt((n) => n + 1);
  }, [repository]);

  /** Recarga citas, pendientes y recordatorios: el servidor puede haber cambiado varios a la vez. */
  const refreshSchedule = useCallback(async () => {
    const [appointments, pending, reminders] = await Promise.all([
      repo.loadAppointments(), repo.loadPending(), repo.loadReminders(),
    ]);
    setData((d) => ({ ...d, appointments, pending, reminders }));
  }, [repo]);

  const actions = useMemo<ClinicActions>(
    () => ({
      async saveTreatment(input, id) {
        const saved = await repo.saveTreatment(input, id);
        setData((d) => ({ ...d, treatments: [...(d.treatments ?? []).filter((t) => t.id !== saved.id), saved] }));
        return saved;
      },
      async archiveTreatment(id) {
        await repo.archiveTreatment(id);
        setData((d) => ({ ...d, treatments: d.treatments?.map((t) => t.id === id ? { ...t, active: false } : t) }));
      },
      async restoreTreatment(id) {
        const restored = await repo.restoreTreatment(id);
        setData((d) => ({ ...d, treatments: d.treatments?.map((t) => t.id === id ? restored : t) }));
        return restored;
      },
      async updatePlan(id, input) {
        const plan = await repo.updatePlan(id, input);
        setData((d) => ({ ...d, plans: d.plans.map((p) => p.id === id ? plan : p) }));
        return plan;
      },
      async updateAppointmentStatus(id, status) {
        const updated = await repo.updateAppointmentStatus(id, status);
        setData((d) => ({ ...d, appointments: d.appointments.map((a) => a.id === id ? updated : a) }));
        await refreshSchedule().catch(() => {});
        return updated;
      },
      async addAppointment(input, fromPendingId) {
        const { savedPlan, ...created } = await repo.addAppointment(input, fromPendingId).catch(async (error: unknown) => {
          if (error instanceof ApiError && error.status === 409) await refreshSchedule().catch(() => {});
          throw error;
        });
        if (savedPlan) setData((d) => ({ ...d, plans: [...d.plans.filter((plan) => plan.id !== savedPlan.id), savedPlan] }));
        await refreshSchedule().catch(() => setData((d) => ({ ...d, appointments: [...d.appointments, created] })));
        return created;
      },
      async updateAppointment(id, input) {
        const { savedPlan, ...updated } = await repo.updateAppointment(id, input).catch(async (error: unknown) => {
          if (error instanceof ApiError && error.status === 409) await refreshSchedule().catch(() => {});
          throw error;
        });
        setData((d) => {
          const previous = d.appointments.find((a) => a.id === id);
          const patients = previous && previous.doctorId !== updated.doctorId
            ? d.patients.map((p) => p.id === updated.patientId ? { ...p, doctorId: updated.doctorId } : p)
            : d.patients;
          const plans = savedPlan ? [...d.plans.filter((plan) => plan.id !== savedPlan.id), savedPlan] : d.plans;
          return { ...d, patients, plans, appointments: d.appointments.map((a) => a.id === id ? updated : a) };
        });
        await refreshSchedule().catch(() => {});
      },
      async removeAppointment(id) {
        await repo.removeAppointment(id);
        await refreshSchedule().catch(() =>
          setData((d) => ({
            ...d,
            appointments: d.appointments.filter((a) => a.id !== id),
            reminders: d.reminders.filter((r) => r.appointmentId !== id),
          })));
      },
      async confirmReminder(reminderId) {
        await repo.confirmReminder(reminderId);
        await refreshSchedule();
      },
      async dismissReminder(reminderId) {
        await repo.dismissReminder(reminderId);
        setData((d) => ({ ...d, reminders: d.reminders.filter((r) => r.id !== reminderId) }));
      },
      async updatePatient(id, input) {
        const patient = await repo.updatePatient(id, input);
        setData((d) => ({ ...d, patients: d.patients.map((p) => p.id === id ? patient : p) }));
        await refreshSchedule().catch(() => {});
        return patient;
      },
      async deactivatePatient(id) {
        await repo.deactivatePatient(id);
        setData((d) => {
          const hiddenAppointments = new Set(d.appointments.filter((a) => a.patientId === id).map((a) => a.id));
          return {
            ...d,
            patients: d.patients.filter((p) => p.id !== id),
            appointments: d.appointments.filter((a) => !hiddenAppointments.has(a.id)),
            pending: d.pending.filter((p) => p.patientId !== id),
            plans: d.plans.filter((p) => p.patientId !== id),
            reminders: d.reminders.filter((r) => !hiddenAppointments.has(r.appointmentId)),
          };
        });
      },
      async addPatient(input) {
        const patient = await repo.addPatient(input);
        setData((d) => ({ ...d, patients: [...d.patients, patient] }));
        return patient;
      },
      async addPlan(input) {
        const plan = await repo.addPlan(input);
        setData((d) => ({ ...d, plans: [...d.plans, plan] }));
        return plan;
      },
      async addPayment(planId, input) {
        const plan = await repo.addPayment(planId, input);
        setData((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? plan : p)) }));
      },
    }),
    [repo, refreshSchedule],
  );

  const value = useMemo<ClinicContextValue>(
    () => ({ ...data, ...actions, status, error, demoMode, retry, continueInDemoMode, returnToServer }),
    [data, actions, status, error, demoMode, retry, continueInDemoMode, returnToServer],
  );

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error("useClinic debe usarse dentro de <ClinicProvider>");
  return ctx;
}
