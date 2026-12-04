import { SLOT_MIN } from "./layout";
import CopInput from "@/components/CopInput";
import { useClinic } from "@/state/ClinicContext";
import { projectedPlanEnd, sessionLength, treatmentEstimate } from "@/utils/treatments";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Appointment, AppointmentInput, AppointmentStatus, DoctorId, Patient, Treatment, TreatmentPlan, TreatmentFrequency } from "@/types";
import { useClinicClock } from "@/hooks/useClinicClock";
import { formatTime } from "@/utils/format";
import { messageOf } from "@/api/http";
import { availableStartTimes, closingHour, OPEN_HOUR, toMinutes, validateAppointment } from "@/utils/schedule";
import Modal from "@/components/Modal";
import PatientSummary from "@/components/PatientSummary";
import PatientTreatments from "@/components/PatientTreatments";
import { nextAppointment } from "@/utils/patients";
import Field from "@/components/Field";
import ConfirmDialog from "@/components/ConfirmDialog";
import PatientFormModal from "@/components/PatientFormModal";
import { CalendarIcon, ClockIcon, TrashIcon, UsersIcon } from "@/components/icons";
import AppointmentTimePicker from "./AppointmentTimePicker";
import AppointmentDatePicker from "./AppointmentDatePicker";
import AppointmentPatientPicker from "./AppointmentPatientPicker";
import AppointmentTreatmentPicker from "./AppointmentTreatmentPicker";
import AppointmentDoctorPicker from "./AppointmentDoctorPicker";
import AppointmentStatusPicker from "./AppointmentStatusPicker";
import { TreatmentEditor } from "@/screens/Treatments";

interface Props {
  mode: "create" | "edit";
  initial: Partial<AppointmentInput>;
  patients: Patient[];
  appointments: Appointment[];
  editId?: string;
  keepDoctor?: boolean;
  focusSchedule?: boolean;
  onSave: (input: AppointmentInput) => Promise<void>;
  onCreatePatient: (input: Omit<Patient, "id">) => Promise<Patient>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

export default function AppointmentFormModal({
  mode, initial, patients, appointments, editId, keepDoctor, focusSchedule, onSave, onCreatePatient, onDelete, onClose,
}: Props) {
  const { today, time: now } = useClinicClock();
  const { plans, treatments = [], saveTreatment, updateAppointmentStatus } = useClinic();
  const [patientQuery, setPatientQuery] = useState(initial.patient ?? "");
  const [patientId, setPatientId] = useState<string | null>(initial.patientId ?? null);
  const [planId, setPlanId] = useState(initial.planId ?? "");
  const [newTreatment, setNewTreatment] = useState<Treatment | null>(null);
  const [creatingTreatment, setCreatingTreatment] = useState(false);
  const [planPrice, setPlanPrice] = useState("");
  const [planEnd, setPlanEnd] = useState("");
  const [planSessions, setPlanSessions] = useState("");
  const [assigningPlan, setAssigningPlan] = useState(false);
  const [planFrequency, setPlanFrequency] = useState<TreatmentFrequency>("single");
  const requestKey = useRef<string | null>(null);
  const [doctorId, setDoctorId] = useState<DoctorId>(initial.doctorId ?? "carlos");
  const [date, setDate] = useState(initial.date ?? today);
  const [schedulePanel, setSchedulePanel] = useState<"date" | "time" | null>(null);
  const [requestedTime, setTime] = useState(formatTime(initial.startHour ?? 9, initial.startMin ?? 0));
  const [status, setStatus] = useState<AppointmentStatus>(initial.status ?? (mode === "create" ? "pending" : "confirmed"));
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [creatingPatient, setCreatingPatient] = useState(false);
  const [saving, setSaving] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const scheduleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusSchedule) scheduleRef.current?.querySelector("button")?.focus();
  }, [focusSchedule]);
  const selectedPatient = patients.find((patient) => patient.id === patientId);
  const eligiblePlans = plans.filter((plan) => plan.patientId === patientId && plan.sessionMinutes
    && ((plan.status ?? "active") === "active" || plan.id === initial.planId))
    .sort((a, b) => (b.startsOn ?? "").localeCompare(a.startsOn ?? "") || b.id.localeCompare(a.id, undefined, { numeric: true }));
  const selectedPlan = eligiblePlans.find((plan) => plan.id === planId);
  const perPeriod = planFrequency === newTreatment?.frequency ? newTreatment.sessionsPerPeriod : 1;
  const automaticEnd = projectedPlanEnd(date, Number(planSessions), planFrequency, perPeriod);
  const estimatedEnd = planEnd || automaticEnd;
  const durationMin = selectedPlan && selectedPlan.id === initial.planId && initial.durationMin
    ? initial.durationMin : selectedPlan?.sessionMinutes ?? newTreatment?.defaultDurationMin ?? (initial.planId ? 60 : initial.durationMin ?? 60);
  const timesFor = (day: string) =>
    availableStartTimes({ date: day, doctorId, durationMin, status }, appointments, editId, undefined, SLOT_MIN);
  const choices = timesFor(date);
  const presets = availableStartTimes({ date, doctorId, durationMin, status }, [], undefined, undefined, SLOT_MIN);
  const normalizedTime = /^\d:\d{2}$/.test(requestedTime) ? `0${requestedTime}` : requestedTime;
  const time = choices.includes(normalizedTime) ? normalizedTime : "";
  const invalidTime = requestedTime.length >= 4 && !time;
  const closing = closingHour(date);
  const [hour, minute] = time.split(":").map(Number);
  const finish = time ? toMinutes(hour!, minute!) + durationMin : null;
  const canAttend = editId && initial.date && initial.startHour != null && initial.status !== "cancelled"
    && `${initial.date}T${formatTime(initial.startHour, initial.startMin ?? 0)}` <= `${today}T${now}`;

  const markAttendance = async () => {
    if (!editId || saving) return;
    setSaving(true);
    setError(null);
    try {
      await updateAppointmentStatus(editId, initial.status === "attended" ? "confirmed" : "attended");
      onClose();
    } catch (err) { setError(messageOf(err)); } finally { setSaving(false); }
  };

  const selectPatient = (patient: Patient) => {
    setPatientId(patient.id);
    if (patient.id !== patientId) {
      const latest = plans.filter((plan) => plan.patientId === patient.id && plan.sessionMinutes && (plan.status ?? "active") === "active")
        .sort((a, b) => (b.startsOn ?? "").localeCompare(a.startsOn ?? "") || b.id.localeCompare(a.id, undefined, { numeric: true }))[0];
      setPlanId(latest?.id ?? "");
      setNewTreatment(null);
      requestKey.current = null;
      if (mode === "create" && !keepDoctor) setDoctorId(patient.doctorId);
    }
    setPatientQuery(patient.name);
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!selectedPatient) {
      setError("Selecciona un paciente de la lista o registra uno nuevo.");
      return;
    }
    const [startHour = 0, startMin = 0] = time.split(":").map(Number);
    if (newTreatment && (planPrice === "" || !Number.isSafeInteger(Number(planPrice.replace(/\./g, ""))))) {
      setError("Indica un precio pactado válido para el tratamiento.");
      return;
    }
    if (newTreatment && (!estimatedEnd || estimatedEnd < date || !Number.isInteger(Number(planSessions)) || Number(planSessions) < 1 || Number(planSessions) > 20000)) {
      setError("Revisa la fecha de finalización y las sesiones previstas.");
      return;
    }
    if (newTreatment && planFrequency === "single" && Number(planSessions) !== 1) {
      setError("Selecciona una frecuencia para un plan de varias sesiones.");
      return;
    }
    const input: AppointmentInput = {
      patientId: selectedPatient.id, patient: selectedPatient.name, planId: selectedPlan?.id ?? null,
      treatment: selectedPlan?.concept ?? newTreatment?.name ?? (initial.planId ? "" : initial.treatment ?? ""),
      doctorId, date, startHour, startMin, durationMin, status,
    };
    const problem = !date ? "Selecciona la fecha de la cita." : !time ? "Selecciona la hora de inicio." : validateAppointment(input, appointments, editId);
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      if (newTreatment) {
        requestKey.current ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
        input.requestKey = requestKey.current;
        input.newPlan = {
          patientId: selectedPatient.id, treatmentId: newTreatment.id, concept: newTreatment.name,
          startsOn: date, totalCost: Number(planPrice), estimatedEnd,
          estimatedSessions: Number(planSessions), frequency: planFrequency,
          sessionsPerPeriod: perPeriod, manualEnd: Boolean(planEnd),
        };
      }
      await onSave(input); // el servidor vuelve a validar horario y cruces
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  if (creatingPatient) {
    return (
      <PatientFormModal
        existing={patients}
        initialName={!selectedPatient && /\p{L}/u.test(patientQuery) ? patientQuery.trim() : ""}
        initialDoctorId={doctorId}
        assignTreatmentAfterSave
        onClose={() => setCreatingPatient(false)}
        onSave={async (input) => {
          const patient = await onCreatePatient(input);
          selectPatient(patient);
          setCreatingPatient(false);
          setAssigningPlan(true);
        }}
      />
    );
  }

  if (assigningPlan && selectedPatient) {
    return <Modal title="Ficha del Paciente" onClose={() => setAssigningPlan(false)}
      footer={<button type="button" className="btn-ghost" onClick={() => setAssigningPlan(false)}>Volver a la cita</button>}>
      <PatientSummary patient={selectedPatient} nextDate={nextAppointment(appointments, selectedPatient.id, today)?.date} />
      <PatientTreatments patient={selectedPatient} initialStart={date} onPlanSaved={(plan: TreatmentPlan) => {
        setPlanId(plan.id);
        setNewTreatment(null);
        requestKey.current = null;
        setAssigningPlan(false);
      }} />
    </Modal>;
  }

  const selectTreatment = (treatment: Treatment) => {
    const next = treatmentEstimate(treatment, date);
    setPlanId("");
    setNewTreatment(treatment);
    requestKey.current = null;
    setPlanPrice(treatment.basePrice?.toString() ?? "");
    setPlanEnd("");
    setPlanFrequency(treatment.frequency);
    setPlanSessions(String(next.estimatedSessions));
    setError(null);
  };

  if (creatingTreatment) {
    return <TreatmentEditor onClose={() => setCreatingTreatment(false)} onSave={async (input) => {
      const treatment = await saveTreatment(input);
      selectTreatment(treatment);
      setCreatingTreatment(false);
    }} />;
  }

  const formId = `appointment-form-${mode}`;

  return (
    <>
      <Modal
        title={mode === "create" ? "Nueva cita" : "Editar cita"}
        onClose={onClose}
        footer={
          <div className="flex w-full items-center justify-end gap-2 max-[360px]:gap-1.5">
            {mode === "edit" && (
              <button
                type="button"
                className="mr-auto inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 active:bg-red-200 disabled:opacity-50 max-[440px]:w-11 max-[440px]:px-0"
                title="Eliminar cita"
                disabled={saving}
                onClick={() => setConfirmingDelete(true)}
              >
                <TrashIcon size={18} />
                <span className="max-[440px]:sr-only">Eliminar cita</span>
              </button>
            )}
            <button type="button" className="btn-ghost min-h-11 max-[360px]:px-2!" onClick={onClose}>Cancelar</button>
            <button type="submit" form={formId} className="btn-orange min-h-11 justify-center text-center max-[360px]:whitespace-normal! max-[360px]:px-2!" disabled={saving || !time}>
              {saving ? "Guardando…" : mode === "create" ? "Guardar cita" : "Guardar cambios"}
            </button>
          </div>
        }
      >
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
          {error && (
            <p ref={errorRef} role="alert" tabIndex={-1} className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-navy">
            <span className="grid size-8 place-items-center rounded-lg bg-sky-50 text-brand"><UsersIcon size={16} /></span>
            Paciente y tratamiento
          </div>
          <AppointmentPatientPicker
            patients={patients}
            selected={selectedPatient}
            query={patientQuery}
            disabled={saving}
            onQueryChange={(query) => {
              setPatientQuery(query);
              setPatientId(null);
              setPlanId("");
              setNewTreatment(null);
              requestKey.current = null;
            }}
            onSelect={selectPatient}
            onAdd={() => setCreatingPatient(true)}
          />
          <AppointmentTreatmentPicker plans={eligiblePlans} treatments={treatments.filter((t) => t.active)}
            selectedPlan={selectedPlan} selectedTreatment={newTreatment ?? undefined} enabled={!!selectedPatient}
            disabled={saving || !selectedPatient} onAdd={() => setAssigningPlan(true)}
            onCreateTemplate={() => setCreatingTreatment(true)}
            onPlan={(plan) => { setPlanId(plan?.id ?? ""); setNewTreatment(null); requestKey.current = null; }}
            onTreatment={selectTreatment} />
          {selectedPatient && <p className="-mt-2 text-xs text-slate-500">{selectedPlan || newTreatment ? `Duración de la cita · ${sessionLength(durationMin)}` : `Valoración · ${sessionLength(durationMin)}`}</p>}
          {newTreatment && <section className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3">
            <div><h3 className="text-sm font-bold text-navy">Acuerdo del tratamiento</h3><p className="text-xs text-slate-600">Primera cita de este plan para el paciente.</p></div>
            <Field label="Precio total pactado (COP)" prefix={<span className="grid size-6 place-items-center rounded-md bg-emerald-100 text-sm font-bold text-emerald-800">$</span>}>
              <CopInput className="input pl-10!" value={planPrice} onValueChange={setPlanPrice} placeholder="150.000" />
            </Field>
            <Field label="Frecuencia acordada">
              <select className="input" value={planFrequency} onChange={(e) => {
                const next = e.target.value as TreatmentFrequency;
                setPlanFrequency(next);
                if (next === "single") { setPlanSessions("1"); setPlanEnd(""); }
              }}>
                <option value="single">Una vez</option><option value="weekly">Semanal</option><option value="monthly">Mensual</option>
              </select>
            </Field>
            {planEnd && <button type="button" className="btn-ghost self-start" onClick={() => setPlanEnd("")}>Recalcular fin previsto</button>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fin previsto"><input className="input" type="date" min={date} value={estimatedEnd} onChange={(e) => setPlanEnd(e.target.value)} /></Field>
              <Field label="Sesiones previstas"><input className="input" type="number" min={1} max={20000} value={planSessions} onChange={(e) => setPlanSessions(e.target.value)} /></Field>
            </div>
          </section>}
          <div className="mt-1 flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-navy">
            <span className="grid size-8 place-items-center rounded-lg bg-orange-50 text-orange-600"><CalendarIcon size={16} /></span>
            Detalles de la cita
          </div>
          <AppointmentDoctorPicker inFlow value={doctorId} onChange={setDoctorId} disabled={saving} hint={
            mode === "edit" && selectedPatient && doctorId !== initial.doctorId
              ? "Al guardar, este doctor también quedará asignado en la ficha del paciente."
              : undefined
          } />
          <div ref={scheduleRef} className="grid items-start gap-3 sm:grid-cols-2">
            <AppointmentDatePicker value={date} today={today} onChange={setDate} disabled={saving}
              hasAvailability={(day) => timesFor(day).length > 0} open={schedulePanel === "date"}
              onOpenChange={(open) => setSchedulePanel(open ? "date" : null)} />
            <AppointmentTimePicker value={requestedTime} presets={presets} available={choices} invalid={invalidTime} open={schedulePanel === "time"} disabled={saving}
              onOpenChange={(open) => setSchedulePanel(open ? "time" : null)}
              onChange={(choice) => { setTime(choice); setError(null); }} hint={<span aria-live="polite" className="flex items-start gap-1">
              <ClockIcon size={12} className="mt-0.5 shrink-0" />
              <span>{closing === null ? "La clínica no atiende este día." :
                `Atención ${formatTime(OPEN_HOUR, 0)}–${formatTime(closing, 0)}`}
                {finish !== null && ` · Fin ${formatTime(Math.floor(finish / 60), finish % 60)}`}
                {closing !== null && choices.length === 0 && " · Sin turnos. Elige otro día o profesional."}
              </span>
            </span>} />
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <AppointmentStatusPicker value={status} onChange={setStatus} disabled={saving} />
            {(canAttend || initial.status === "attended") && <button type="button" className="btn-ghost min-h-11 justify-center text-brand" onClick={() => void markAttendance()} disabled={saving}>
              {initial.status === "attended" ? "Deshacer asistencia" : "Marcar como atendida"}
            </button>}
          </div>
        </form>
      </Modal>

      {confirmingDelete && (
        <ConfirmDialog
          title="Eliminar cita"
          confirmLabel="Eliminar"
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={async () => {
            try {
              await onDelete?.();
            } catch (err) {
              setConfirmingDelete(false);
              setError(messageOf(err));
            }
          }}
        >
          ¿Estás seguro de que deseas eliminar esta cita de la agenda? Esta acción no se puede deshacer.
        </ConfirmDialog>
      )}
    </>
  );
}
