import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useClinic } from "@/state/ClinicContext";
import { useToast } from "@/components/Toast";
import TreatmentArt from "@/components/TreatmentArt";
import { CalendarIcon, ClockIcon, PencilIcon, PlusIcon, SearchIcon } from "@/components/icons";
import Modal from "@/components/Modal";
import Field from "@/components/Field";
import TreatmentOptionPicker from "@/components/TreatmentOptionPicker";
import ConfirmDialog from "@/components/ConfirmDialog";
import { messageOf } from "@/api/http";
import { clinicTime } from "@/hooks/useClinicClock";
import { sessionLength, treatmentEstimate } from "@/utils/treatments";
import { formatCOP } from "@/utils/format";
import type { Treatment, TreatmentFrequency, TreatmentInput } from "@/types";

function ArchiveIcon() {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 10V7a8 8 0 0 1 16 0v3M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10V3" />
    <rect x="10" y="13" width="4" height="3" rx="1" />
  </svg>;
}

export default function Treatments() {
  const { treatments = [], saveTreatment, archiveTreatment, restoreTreatment } = useClinic();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Treatment | "new" | null>(null);
  const [archiving, setArchiving] = useState<Treatment | null>(null);
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const archivedCount = treatments.filter((t) => !t.active).length;
  const filtered = treatments.filter((t) => t.active !== showArchived && normalize(t.name).includes(normalize(search.trim())))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return <div className="flex flex-col gap-4 pb-4">
    <div className="clinic-toolbar flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full sm:max-w-xs">
        <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input type="search" className="input pl-9" aria-label="Buscar tratamiento" placeholder="Buscar tratamiento…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {!showArchived && <button type="button" className="btn-orange min-h-11" onClick={() => setEditor("new")}><PlusIcon size={17} /> Agregar tratamiento</button>}
    </div>
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Vista de tratamientos">
      <button type="button" aria-pressed={!showArchived} onClick={() => { setShowArchived(false); setSearch(""); }}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${!showArchived ? "border-brand/30 bg-brand-soft text-brand" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
        <CalendarIcon size={17} /> Activos
      </button>
      <button type="button" aria-pressed={showArchived} onClick={() => { setShowArchived(true); setSearch(""); }}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${showArchived ? "border-brand/30 bg-brand-soft text-brand" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
        <ArchiveIcon /> Archivados <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{archivedCount}</span>
      </button>
    </div>
    {showArchived && <p className="text-sm text-slate-600">Aquí puedes consultar los tratamientos archivados y volver a activarlos.</p>}
    {filtered.length === 0 && <p className="card p-8 text-center text-sm text-slate-500">{search ? "No se encontraron tratamientos." : showArchived ? "No hay tratamientos archivados." : "Todavía no hay tratamientos activos."}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.map((treatment) => {
        const { estimatedSessions } = treatmentEstimate(treatment, clinicTime().today);
        return <article key={treatment.id} className="card card-shadow flex min-w-0 flex-col gap-4 p-4">
          <div className="flex items-start gap-3">
            <TreatmentArt id={treatment.id} />
            <div className="min-w-0">
              <h2 className="break-words font-bold text-navy">{treatment.name}</h2>
              <p className="text-xs text-slate-600">{treatment.frequency === "single" ? "Una sesión" : `${treatment.sessionsPerPeriod} por ${treatment.frequency === "weekly" ? "semana" : "mes"} · ${estimatedSessions} sesiones estimadas`}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-sm">
            <div><dt className="text-xs text-slate-600">Duración por cita</dt><dd className="font-semibold">{sessionLength(treatment.defaultDurationMin)}</dd></div>
            <div><dt className="text-xs text-slate-600">Precio de referencia</dt><dd className="font-semibold">{treatment.basePrice == null ? "Por definir" : formatCOP(treatment.basePrice)}</dd></div>
          </dl>
          <div className="mt-auto flex flex-wrap items-center gap-2">
            {treatment.active ? <>
              <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 text-sm font-semibold text-orange-800 hover:bg-orange-100 active:bg-orange-200" onClick={() => setEditor(treatment)}>
                <PencilIcon size={16} /> Editar
              </button>
              <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-800 hover:bg-red-100 active:bg-red-200" onClick={() => setArchiving(treatment)}>
                <ArchiveIcon /> Archivar
              </button>
            </> : <button type="button" className="btn-ghost min-h-11 gap-2 text-brand" disabled={restoringId !== null}
              onClick={async () => {
                setRestoringId(treatment.id);
                try { await restoreTreatment(treatment.id); toast("Tratamiento desarchivado"); }
                catch (error) { toast(messageOf(error), "error"); }
                finally { setRestoringId(null); }
              }}><ArchiveIcon /> {restoringId === treatment.id ? "Desarchivando…" : "Desarchivar"}</button>}
          </div>
        </article>;
      })}
    </div>
    {editor && <TreatmentEditor treatment={editor === "new" ? undefined : editor} onClose={() => setEditor(null)}
      onSave={async (input) => { await saveTreatment(input, editor === "new" ? undefined : editor.id); setEditor(null); toast("Tratamiento guardado"); }} />}
    {archiving && <ConfirmDialog title="Archivar tratamiento" confirmLabel="Archivar" onCancel={() => setArchiving(null)}
      onConfirm={async () => { try { await archiveTreatment(archiving.id); setArchiving(null); toast("Tratamiento archivado"); }
        catch (error) { toast(messageOf(error), "error"); } }}>
      Se ocultará al crear nuevos planes. Los planes ya asignados conservarán su historial.
    </ConfirmDialog>}
  </div>;
}

export function TreatmentEditor({ treatment, onSave, onClose }: { treatment?: Treatment; onSave: (input: TreatmentInput) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(treatment?.name ?? "");
  const [minutes, setMinutes] = useState(treatment?.defaultDurationMin ?? 60);
  const [sessionUnit, setSessionUnit] = useState<"minutes" | "hours">(
    (treatment?.defaultDurationMin ?? 60) % 60 === 0 ? "hours" : "minutes",
  );
  const [sessionValue, setSessionValue] = useState(String(
    (treatment?.defaultDurationMin ?? 60) % 60 === 0
      ? (treatment?.defaultDurationMin ?? 60) / 60 : treatment?.defaultDurationMin,
  ));
  const [price, setPrice] = useState(treatment?.basePrice?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") ?? "");
  const [frequency, setFrequency] = useState<TreatmentFrequency>(treatment?.frequency ?? "single");
  const [sessions, setSessions] = useState(treatment?.sessionsPerPeriod ?? 1);
  const [unit, setUnit] = useState<"weeks" | "months" | "years">(
    treatment?.durationUnit === "months" && treatment.durationCount && treatment.durationCount % 12 === 0 ? "years" : treatment?.durationUnit ?? "months",
  );
  const [count, setCount] = useState(treatment?.durationUnit === "months" && treatment.durationCount && treatment.durationCount % 12 === 0
    ? treatment.durationCount / 12 : treatment?.durationCount ?? 1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input: TreatmentInput = { name: name.trim(), defaultDurationMin: minutes,
    basePrice: price === "" ? null : Number(price.replace(/\./g, "")), frequency,
    sessionsPerPeriod: frequency === "single" ? 1 : sessions,
    durationCount: frequency === "single" ? null : unit === "years" ? count * 12 : count,
    durationUnit: frequency === "single" ? null : unit === "years" ? "months" : unit };
  const { estimatedSessions } = treatmentEstimate(input, clinicTime().today);

  const changePrice = (event: ChangeEvent<HTMLInputElement>) => {
    const element = event.currentTarget;
    const raw = element.value;
    if (!/^[\d.]*$/.test(raw)) return;
    const digits = raw.replace(/\D/g, "");
    if (digits.length > 12) return;
    const digitsBeforeCaret = raw.slice(0, element.selectionStart ?? raw.length).replace(/\D/g, "").length;
    const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    let caret = 0;
    let seen = 0;
    while (caret < formatted.length && seen < digitsBeforeCaret) {
      if (formatted[caret] !== ".") seen += 1;
      caret += 1;
    }
    if (formatted === price && formatted[caret] === "." &&
        (event.nativeEvent as InputEvent).inputType === "deleteContentForward") caret += 1;
    element.value = formatted;
    element.setSelectionRange(caret, caret);
    setPrice(formatted);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
      setError("La duración de cada cita debe estar entre 5 minutos y 8 horas.");
      return;
    }
    if (frequency !== "single" && (count < 1 || !Number.isInteger(count) || (unit === "years" ? count > 10 : count > 120))) {
      setError("Indica una duración válida para el tratamiento.");
      return;
    }
    setBusy(true);
    setError("");
    try { await onSave(input); } catch (err) { setError(messageOf(err)); } finally { setBusy(false); }
  };
  return <Modal title={treatment ? "Editar tratamiento" : "Agregar tratamiento"} onClose={onClose}
    footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button type="submit" form="treatment-editor" className="btn-orange" disabled={busy}>Guardar tratamiento</button></>}>
    <form id="treatment-editor" onSubmit={submit} className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex items-center gap-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
        <TreatmentArt id={treatment?.id ?? "nuevo"} />
        <div><p className="text-sm font-bold text-navy">Detalles del tratamiento</p><p className="text-xs text-slate-600">Define cómo se organiza y cuánto cuesta.</p></div>
      </div>
      <Field label="Nombre del tratamiento"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Ej. Control de ortodoncia" /></Field>
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-navy"><CalendarIcon size={17} className="text-brand" /> Plan de sesiones</div>
      <div><span className="form-label block">Frecuencia</span><TreatmentOptionPicker label="Frecuencia" value={frequency} options={[
        { value: "single", label: "Una sola sesión", detail: "Una cita para este tratamiento", mark: "single" },
        { value: "weekly", label: "Semanal", detail: "Sesiones cada semana", mark: "week" },
        { value: "monthly", label: "Mensual", detail: "Sesiones cada mes", mark: "month" },
      ]} onChange={(next: TreatmentFrequency) => {
        setFrequency(next);
        if (next === "monthly" && unit === "weeks") setUnit("months");
      }} /></div>
      {frequency !== "single" && <div className="grid gap-3">
        <Field label={frequency === "weekly" ? "Sesiones por semana" : "Sesiones por mes"}><select className="input" value={sessions} onChange={(e) => setSessions(Number(e.target.value))}>
          {[1, 2, 3].map((n) => <option key={n}>{n}</option>)}
        </select></Field>
        <fieldset className="min-w-0"><legend className="form-label">Duración estimada</legend><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
          <input aria-label="Cantidad de periodos" className="input min-w-0 w-full" type="number" min={1} max={unit === "years" ? 10 : 120} required value={count || ""} onChange={(e) => setCount(Number(e.target.value))} />
          <TreatmentOptionPicker label="Unidad de duración" value={unit} onChange={setUnit} options={[
            ...(frequency === "weekly" ? [{ value: "weeks", label: "Semanas", mark: "week" } as const] : []),
            { value: "months" as const, label: "Meses", mark: "month" },
            { value: "years" as const, label: "Años", mark: "year" },
          ]} /></div><p className="mt-1 text-xs text-slate-600">Tiempo total previsto del tratamiento.</p></fieldset>
      </div>}
      <fieldset>
        <legend className="form-label flex items-center gap-1.5"><ClockIcon size={15} className="text-brand" /> Duración de cada cita</legend>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Duración de cada cita" className="input" type="number" min={sessionUnit === "hours" ? 0.0833333333 : 5} max={sessionUnit === "hours" ? 8 : 480} step={sessionUnit === "hours" ? "any" : 1} required value={sessionValue}
            onChange={(e) => { const value = e.target.value; setSessionValue(value); setMinutes(Number(value) * (sessionUnit === "hours" ? 60 : 1)); }} />
          <TreatmentOptionPicker label="Unidad de duración de la cita" value={sessionUnit} options={[
            { value: "hours", label: "Horas", mark: "hour" },
            { value: "minutes", label: "Minutos", mark: "minute" },
          ]} onChange={(next: "hours" | "minutes") => {
            setSessionUnit(next);
            setSessionValue(sessionValue === "" ? "" : String(next === "hours" ? minutes / 60 : minutes));
          }} />
        </div>
        <p className="mt-1 text-xs text-slate-600">Tiempo reservado en la agenda para cada sesión.</p>
      </fieldset>
      <Field label="Precio total de referencia (COP)" prefix={<span className="grid size-6 place-items-center rounded-md bg-emerald-100 text-sm font-bold text-emerald-800">$</span>}>
        <input className="input pl-10! tabular-nums" inputMode="numeric" value={price} onChange={changePrice} placeholder="150.000" autoComplete="off" />
      </Field>
      <div className="flex items-center gap-3 rounded-xl border border-sky-100 bg-brand-soft p-3" aria-live="polite">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-brand"><CalendarIcon size={19} /></span>
        <p className="text-sm font-semibold text-brand">{estimatedSessions > 0 ? `${estimatedSessions} ${estimatedSessions === 1 ? "sesión prevista" : "sesiones estimadas"}` : "Indica la duración para calcular las sesiones"}</p>
      </div>
    </form>
  </Modal>;
}
