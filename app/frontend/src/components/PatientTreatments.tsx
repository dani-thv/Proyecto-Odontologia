import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Patient, PlanStatus, TreatmentPlan, TreatmentFrequency } from "@/types";
import { useClinic } from "@/state/ClinicContext";
import { useToast } from "@/components/Toast";
import { messageOf } from "@/api/http";
import { useClinicClock } from "@/hooks/useClinicClock";
import { formatCOP } from "@/utils/format";
import { formatShortDate } from "@/utils/dates";
import { planPaid, planPending } from "@/utils/finance";
import { projectedPlanEnd, treatmentEstimate } from "@/utils/treatments";
import { nextAppointment } from "@/utils/patients";
import TreatmentArt from "./TreatmentArt";
import Field from "./Field";
import CopInput from "./CopInput";

const planLabels: Record<PlanStatus, string> = { active: "Activo", paused: "Pausado", completed: "Terminado" };

export default function PatientTreatments({ patient, initialStart, onPlanSaved }: {
  patient: Patient;
  initialStart?: string;
  onPlanSaved?: (plan: TreatmentPlan) => void;
}) {
  const { plans, appointments, treatments = [], addPlan, updatePlan } = useClinic();
  const { today } = useClinicClock();
  const toast = useToast();
  const [editor, setEditor] = useState<TreatmentPlan | "new" | null>(onPlanSaved ? "new" : null);
  const [treatmentId, setTreatmentId] = useState("");
  const [start, setStart] = useState(initialStart || today);
  const [end, setEnd] = useState("");
  const [price, setPrice] = useState("");
  const [sessions, setSessions] = useState<string | null>(null);
  const [status, setStatus] = useState<PlanStatus>("active");
  const [frequencyOverride, setFrequency] = useState<TreatmentFrequency | null>(null);
  const [perPeriodOverride, setPerPeriod] = useState<number | null>(null);
  const [editingPrice, setEditingPrice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const templates = treatments.filter((t) => t.active);
  const template = templates.find((t) => t.id === treatmentId);
  const estimate = template && start ? treatmentEstimate(template, start) : null;
  const current = editor && editor !== "new" ? editor : undefined;
  const frequency = frequencyOverride ?? template?.frequency ?? current?.frequency;
  const defaultFrequency = template?.frequency ?? current?.frequency;
  const perPeriod = perPeriodOverride ?? (frequency === defaultFrequency
    ? template?.sessionsPerPeriod ?? current?.sessionsPerPeriod ?? 1 : 1);
  const sessionValue = sessions ?? String(estimate?.estimatedSessions ?? "");
  const automaticEnd = frequency ? projectedPlanEnd(start, Number(sessionValue), frequency, perPeriod) : "";
  const changedSchedule = !current || start !== (current.startsOn ?? "") ||
    frequency !== (current.frequency ?? undefined) || perPeriod !== (current.sessionsPerPeriod ?? 1) ||
    sessionValue !== String(current.estimatedSessions ?? "");
  const legacyEnd = current?.manualEnd == null && !changedSchedule ? current?.estimatedEnd ?? "" : "";
  const attended = current ? appointments.filter((a) => a.planId === current.id && a.status === "attended").length : 0;
  const patientPlans = plans.filter((plan) => plan.patientId === patient.id);

  const editPlan = (plan: TreatmentPlan | "new") => {
    setError("");
    setStart(plan === "new" ? initialStart || today : plan.startsOn ?? "");
    setEnd(plan !== "new" && plan.manualEnd ? plan.estimatedEnd ?? "" : "");
    setPrice(plan === "new" ? "" : String(plan.totalCost));
    setFrequency(null);
    setPerPeriod(null);
    setEditingPrice(false);
    setTreatmentId("");
    setSessions(plan === "new" ? null : String(plan.estimatedSessions ?? ""));
    setStatus(plan === "new" ? "active" : plan.status ?? "active");
    setEditor(plan);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editor || busy) return;
    setBusy(true);
    setError("");
    try {
      const editEnd = current && (end ? end !== current.estimatedEnd || current.manualEnd !== true : current.manualEnd === true);
      const scheduled = editor === "new" || changedSchedule || editEnd;
      if (scheduled && frequency && !start) throw new Error("Selecciona la fecha de inicio.");
      const schedule = scheduled && start ? {
        startsOn: start, frequency, sessionsPerPeriod: frequency === "single" ? 1 : perPeriod,
        estimatedSessions: Number(sessionValue), estimatedEnd: end || automaticEnd || undefined,
        manualEnd: Boolean(end),
      } : { estimatedSessions: scheduled && sessionValue ? Number(sessionValue) : undefined };
      if (scheduled && frequency === "single" && Number(sessionValue) !== 1) throw new Error("Selecciona una frecuencia para un plan de varias sesiones.");
      let saved: TreatmentPlan;
      if (editor === "new") {
        if (!template || !start || price === "") throw new Error("Selecciona el tratamiento, inicio y precio pactado.");
        saved = await addPlan({ patientId: patient.id, treatmentId, concept: template.name, totalCost: Number(price), ...schedule });
      } else {
        if (editingPrice && (price === "" || Number(price) < planPaid(editor))) {
          throw new Error("El precio pactado debe cubrir los abonos registrados.");
        }
        saved = await updatePlan(editor.id, { status, ...schedule, totalCost: editingPrice ? Number(price) : undefined });
      }
      if (editor === "new") onPlanSaved?.(saved);
      toast("Plan guardado");
      setEditor(null);
    } catch (err) { setError(messageOf(err)); } finally { setBusy(false); }
  };

  return <section className="flex flex-col gap-3" aria-label="Tratamientos del paciente">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-bold text-navy">Tratamientos</h3>
      {templates.length > 0 && <button type="button" className="btn-ghost min-h-11" onClick={() => editPlan("new")}>Agregar tratamiento</button>}
    </div>
    {patientPlans.length === 0 && <p className="text-sm text-slate-600">Todavía no tiene tratamientos asignados.</p>}
    {templates.length === 0 && <p className="text-xs text-slate-600">Agrega una plantilla activa en Tratamientos para asignarla al paciente.</p>}
    {editor && <form className="flex flex-col gap-3 rounded-lg border border-brand/20 bg-slate-50 p-3" onSubmit={submit}>
      {error && <p ref={errorRef} role="alert" tabIndex={-1} className="text-sm text-red-700">{error}</p>}
      {editor === "new" ? <>
        <Field label="Tratamiento"><select className="input" value={treatmentId} required onChange={(e) => {
          const value = e.target.value;
          setTreatmentId(value);
          setEnd("");
          setSessions(null);
          setFrequency(null);
          setPerPeriod(null);
          setPrice(templates.find((t) => t.id === value)?.basePrice?.toString() ?? "");
        }}>
          <option value="">Selecciona un tratamiento</option>
          {templates.map((t) => <option value={t.id} key={t.id}>{t.name}</option>)}
        </select></Field>
      </> : <>
        <Field label="Estado del tratamiento"><select className="input" value={status} onChange={(e) => setStatus(e.target.value as PlanStatus)}>
          {Object.entries(planLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></Field>
        {!editingPrice && <button type="button" className="btn-ghost self-start" onClick={() => setEditingPrice(true)}>Corregir precio pactado</button>}
      </>}
      {(editor === "new" || editingPrice) && <Field label="Precio total pactado (COP)">
        <CopInput className="input tabular-nums" value={price} onValueChange={setPrice} required />
      </Field>}
      {(template || current) && <>
        <Field label="Fecha de inicio"><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} required={!!frequency} /></Field>
        <Field label="Frecuencia acordada"><select className="input" value={frequency ?? ""} onChange={(e) => {
          const next = e.target.value as TreatmentFrequency;
          setFrequency(next);
          setPerPeriod(null);
          if (next === "single") { setSessions("1"); setEnd(""); }
        }}>
          <option value="" disabled>Selecciona una frecuencia</option>
          <option value="single">Una vez</option><option value="weekly">Semanal</option><option value="monthly">Mensual</option>
        </select></Field>
        {frequency && frequency !== "single" && <Field label="Sesiones por período">
          <input className="input" type="number" min={1} max={frequency === "weekly" ? 7 : 28} value={Number.isNaN(perPeriod) ? "" : perPeriod}
            onChange={(e) => setPerPeriod(e.target.valueAsNumber)} required />
        </Field>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={current ? "Total estimado de sesiones" : "Sesiones previstas"}>
            <input className="input" type="number" min={Math.max(1, attended)} max={20000} value={sessionValue}
              onChange={(e) => setSessions(e.target.value)} required={!!frequency} />
          </Field>
          <Field label="Fin previsto">
            <input className="input" type="date" min={start} value={end || legacyEnd || automaticEnd}
              onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {end && frequency && <button type="button" className="btn-ghost self-start" onClick={() => setEnd("")}>Recalcular fin previsto</button>}
      </>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEditor(null)}>Cancelar</button><button className="btn-blue" type="submit" disabled={busy}>Guardar plan</button></div>
    </form>}
    {patientPlans.map((plan) => {
      const related = appointments.filter((a) => a.planId === plan.id);
      const changedSchedule = !current || start !== (current.startsOn ?? "") ||
    frequency !== (current.frequency ?? undefined) || perPeriod !== (current.sessionsPerPeriod ?? 1) ||
    sessionValue !== String(current.estimatedSessions ?? "");
  const legacyEnd = current?.manualEnd == null && !changedSchedule ? current?.estimatedEnd ?? "" : "";
  const attended = related.filter((a) => a.status === "attended").length;
      const next = nextAppointment(related, patient.id, today);
      const pending = planPending(plan);
      return <article key={plan.id} className="rounded-xl border border-slate-200 p-3.5">
        <div className="flex items-start gap-2.5">
          <TreatmentArt id={plan.treatmentId ?? plan.id} />
          <div className="min-w-0 flex-1"><h4 className="break-words font-bold text-navy">{plan.concept}</h4><p className="text-xs text-slate-600">{planLabels[plan.status ?? "active"]}</p></div>
          <button type="button" className="btn-ghost min-h-11" onClick={() => editPlan(plan)}>Editar plan</button>
        </div>
        {plan.startsOn && <p className="mt-2 text-xs text-slate-600">Inicio {formatShortDate(plan.startsOn)}{plan.estimatedEnd && ` · Fin previsto ${formatShortDate(plan.estimatedEnd)}`}</p>}
        <p className="mt-2 text-sm font-semibold text-brand">{attended}{plan.estimatedSessions ? ` de ${plan.estimatedSessions}` : ""} sesiones atendidas
          {plan.estimatedSessions ? ` · ${Math.max(0, plan.estimatedSessions - attended)} por atender` : ""}</p>
        {next && <p className="mt-1 text-xs text-slate-600">Próxima cita {formatShortDate(next.date)}</p>}
        <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs sm:grid-cols-3">
          <div><dt>Total pactado</dt><dd className="font-bold">{formatCOP(plan.totalCost)}</dd></div>
          <div><dt>Abonado</dt><dd className="font-bold">{formatCOP(planPaid(plan))}</dd></div>
          <div><dt>{pending > 0 ? "Saldo pendiente" : "Al día"}</dt><dd className={pending > 0 ? "font-bold text-red-700" : "font-bold text-green-700"}>{formatCOP(pending)}</dd></div>
        </dl>
      </article>;
    })}
  </section>;
}
