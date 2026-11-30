import { useState } from "react";
import type { FormEvent } from "react";
import type { Patient, PlanStatus, TreatmentPlan } from "@/types";
import { useClinic } from "@/state/ClinicContext";
import { useToast } from "@/components/Toast";
import { messageOf } from "@/api/http";
import { useClinicClock } from "@/hooks/useClinicClock";
import { formatCOP } from "@/utils/format";
import { formatShortDate } from "@/utils/dates";
import { planPaid, planPending } from "@/utils/finance";
import { treatmentEstimate } from "@/utils/treatments";
import { nextAppointment } from "@/utils/patients";
import TreatmentArt from "./TreatmentArt";
import Field from "./Field";

const planLabels: Record<PlanStatus, string> = { active: "Activo", paused: "Pausado", completed: "Terminado" };

export default function PatientTreatments({ patient }: { patient: Patient }) {
  const { plans, appointments, treatments = [], addPlan, updatePlan } = useClinic();
  const { today } = useClinicClock();
  const toast = useToast();
  const [editor, setEditor] = useState<TreatmentPlan | "new" | null>(null);
  const [treatmentId, setTreatmentId] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState("");
  const [price, setPrice] = useState("");
  const [sessions, setSessions] = useState<string | null>(null);
  const [status, setStatus] = useState<PlanStatus>("active");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const templates = treatments.filter((t) => t.active);
  const template = templates.find((t) => t.id === treatmentId);
  const estimate = template && start ? treatmentEstimate(template, start) : null;
  const patientPlans = plans.filter((plan) => plan.patientId === patient.id);

  const editPlan = (plan: TreatmentPlan | "new") => {
    setError("");
    setStart(today);
    setEnd("");
    setPrice("");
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
      if (editor === "new") {
        if (!template || !start || price === "") throw new Error("Selecciona el tratamiento, inicio y precio pactado.");
        await addPlan({ patientId: patient.id, treatmentId, startsOn: start, concept: template.name, totalCost: Number(price),
          estimatedEnd: end || undefined, estimatedSessions: sessions ? Number(sessions) : undefined });
      } else {
        await updatePlan(editor.id, { status, estimatedSessions: sessions ? Number(sessions) : undefined });
      }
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
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {editor === "new" ? <>
        <Field label="Tratamiento"><select className="input" value={treatmentId} required onChange={(e) => {
          const value = e.target.value;
          setTreatmentId(value);
          setEnd("");
          setSessions(null);
          setPrice(templates.find((t) => t.id === value)?.basePrice?.toString() ?? "");
        }}>
          <option value="">Selecciona un tratamiento</option>
          {templates.map((t) => <option value={t.id} key={t.id}>{t.name}</option>)}
        </select></Field>
        <Field label="Fecha de inicio"><input className="input" type="date" value={start} onChange={(e) => { setStart(e.target.value); setEnd(""); }} required /></Field>
        <Field label="Precio total pactado (COP)"><input className="input" type="number" min={0} max={999999999999} value={price} onChange={(e) => setPrice(e.target.value)} required /></Field>
        {estimate && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Fin previsto"><input className="input" type="date" min={start} value={end || estimate.estimatedEnd} onChange={(e) => setEnd(e.target.value)} required /></Field>
          <Field label="Sesiones previstas"><input className="input" type="number" min={1} max={20000} value={sessions ?? estimate.estimatedSessions} onChange={(e) => setSessions(e.target.value)} required /></Field>
        </div>}
      </> : <>
        <Field label="Estado del tratamiento"><select className="input" value={status} onChange={(e) => setStatus(e.target.value as PlanStatus)}>
          {Object.entries(planLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></Field>
        <Field label="Total estimado de sesiones"><input className="input" type="number" min={Math.max(1, appointments.filter((a) => a.planId === editor.id && a.status === "attended").length)} max={20000} value={sessions ?? ""} onChange={(e) => setSessions(e.target.value)} /></Field>
      </>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEditor(null)}>Cancelar</button><button className="btn-blue" type="submit" disabled={busy}>Guardar plan</button></div>
    </form>}
    {patientPlans.map((plan) => {
      const related = appointments.filter((a) => a.planId === plan.id);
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
