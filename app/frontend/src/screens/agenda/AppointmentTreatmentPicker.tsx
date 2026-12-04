import { useId, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Treatment, TreatmentPlan } from "@/types";
import { CheckIcon, PlusIcon, SearchIcon } from "@/components/icons";
import TreatmentArt from "@/components/TreatmentArt";
import { sessionLength } from "@/utils/treatments";

interface Props {
  plans: TreatmentPlan[];
  treatments: Treatment[];
  selectedPlan?: TreatmentPlan;
  selectedTreatment?: Treatment;
  enabled: boolean;
  disabled: boolean;
  onPlan: (plan: TreatmentPlan | null) => void;
  onTreatment: (treatment: Treatment) => void;
  onAdd: () => void;
  onCreateTemplate: () => void;
}

export default function AppointmentTreatmentPicker({ plans, treatments, selectedPlan, selectedTreatment, enabled, disabled, onPlan, onTreatment, onAdd, onCreateTemplate }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(-1);
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const match = (value: string) => normalize(value).includes(normalize(query));
  const matches = [
    { kind: "none" as const, id: "none", name: "Valoración / Sin tratamiento asociado", detail: "Cita de valoración" },
    ...plans.map((plan) => ({ kind: "plan" as const, id: plan.id, name: plan.concept, detail: plan.startsOn ? `Plan iniciado ${plan.startsOn}` : "Plan activo", plan })),
    ...treatments.map((treatment) => ({ kind: "treatment" as const, id: treatment.id, name: treatment.name, detail: `Iniciar tratamiento · ${sessionLength(treatment.defaultDurationMin)} por cita`, treatment })),
  ].filter((item) => match(item.name));
  const results = [...matches, { kind: "catalog" as const, id: "catalog", name: "Crear en el catálogo", detail: "" }];
  const choose = (item: (typeof results)[number]) => {
    if (item.kind === "plan") onPlan(item.plan);
    else if (item.kind === "treatment") onTreatment(item.treatment);
    else if (item.kind === "catalog") onCreateTemplate();
    else onPlan(null);
    setOpen(false);
    setQuery("");
    setIndex(-1);
  };
  const keyboard = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setIndex((current) => event.key === "ArrowDown" ? Math.min(current + 1, results.length - 1) : current <= 0 ? results.length - 1 : current - 1);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (results[index]) choose(results[index]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setQuery("");
    }
  };
  const selectedName = selectedPlan?.concept ?? selectedTreatment?.name ?? "Valoración / Sin tratamiento asociado";
  return <div className="relative">
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
      <label className="form-label mb-0!" htmlFor={id}>Tratamiento</label>
      {enabled && (
        <button type="button" onClick={onAdd} disabled={disabled}
          className="inline-flex min-h-9 items-center gap-1 rounded-md px-1 text-xs font-semibold text-brand hover:underline disabled:opacity-50">
          <PlusIcon size={14} /> Agregar tratamiento
        </button>
      )}
    </div>
    <div className="relative">
      <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
      <input id={id} className="input px-9!" role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open && index >= 0 ? `${id}-${index}` : undefined}
        autoComplete="off" disabled={!enabled || disabled} placeholder="Selecciona primero un paciente"
        value={open ? query : enabled ? selectedName : ""} onFocus={() => { setQuery(""); setOpen(true); }}
        onClick={() => setOpen(true)} onBlur={() => { setOpen(false); setQuery(""); setIndex(-1); }}
        onChange={(event) => { setQuery(event.target.value); setIndex(-1); setOpen(true); }} onKeyDown={keyboard} />
      {(selectedPlan || selectedTreatment) && <CheckIcon size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-700" />}
    </div>
    {open && enabled && <div className="mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
      <ul id={`${id}-list`} role="listbox" aria-label="Tratamientos disponibles" className="max-h-52 overflow-y-auto overscroll-contain">
        {results.map((item, i) => {
          const selected = item.kind === "plan" ? selectedPlan?.id === item.id : item.kind === "treatment" ? selectedTreatment?.id === item.id : item.kind === "none" && !selectedPlan && !selectedTreatment;
          return <li key={`${item.kind}-${item.id}`} id={`${id}-${i}`} role="option" aria-selected={selected}
            className={`flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-1.5 hover:bg-brand-soft ${index === i ? "bg-brand-soft" : ""}`}
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}>
            {item.kind === "catalog" ? <PlusIcon size={17} className="shrink-0 text-brand" /> : <TreatmentArt id={item.id} />}<span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold text-slate-800">{item.name}</span>{item.detail && <span className="block text-xs text-slate-500">{item.detail}</span>}</span>
            {selected && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
          </li>;
        })}
      </ul>
      {matches.length === 0 && <p className="px-3 py-2 text-xs text-slate-600">No se encontraron tratamientos.</p>}

    </div>}
  </div>;
}
