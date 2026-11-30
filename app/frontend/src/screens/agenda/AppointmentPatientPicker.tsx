import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, PlusIcon, SearchIcon } from "@/components/icons";
import PersonAvatar from "@/components/PersonAvatar";
import type { Patient } from "@/types";

interface Props {
  patients: Patient[];
  selected: Patient | undefined;
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (patient: Patient) => void;
  onAdd: () => void;
  disabled: boolean;
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
}

export default function AppointmentPatientPicker({ patients, selected, query, onQueryChange, onSelect, onAdd, disabled }: Props) {
  const id = useId();
  const listId = `${id}-results`;
  const optionId = (index: number) => `${listId}-${index}`;
  const activeOption = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const search = selected ? "" : normalize(query);
  const documentSearch = /^[\d.\s]+$/.test(search) ? search.replace(/\D/g, "") : "";
  const results = patients
    .filter((patient) => !search || normalize(patient.name).includes(search) ||
      (documentSearch && patient.cedula.replace(/\D/g, "").includes(documentSearch)))
    .slice(0, 8);
  const active = open ? results[activeIndex] : undefined;

  useEffect(() => {
    activeOption.current?.scrollIntoView?.({ block: "nearest" });
  }, [active?.id]);

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const choose = (patient: Patient) => {
    onSelect(patient);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const last = results.length - 1;
      const next = event.key === "ArrowDown" ? Math.min(activeIndex + 1, last) : activeIndex <= 0 ? last : activeIndex - 1;
      setOpen(true);
      setActiveIndex(next);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (active) choose(active);
    }
  };

  return (
    <div className="relative">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="form-label mb-0!" htmlFor={id}>Paciente *</label>
        <button
          type="button"
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-brand/20 bg-brand-soft px-2.5 text-xs font-bold text-brand active:opacity-75 disabled:opacity-50"
          onClick={onAdd}
          disabled={disabled}
        >
          <PlusIcon size={14} /> Agregar paciente
        </button>
      </div>
      <div className="relative">
        <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-required="true"
          aria-controls={open ? listId : undefined}
          aria-activedescendant={active ? optionId(activeIndex) : undefined}
          autoComplete="off"
          className="input px-9!"
          placeholder="Buscar por nombre o cédula"
          value={selected?.name ?? query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onKeyDownCapture={(event) => {
            if (event.key === "Escape" && open && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
        />
        {selected && <CheckIcon size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-700" />}
      </div>
      {open && !disabled && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <ul id={listId} role="listbox" aria-label="Pacientes registrados" className="max-h-44 overflow-y-auto overscroll-contain">
            {results.map((patient, index) => (
              <li
                key={patient.id}
                id={optionId(index)}
                ref={activeIndex === index ? activeOption : undefined}
                role="option"
                aria-selected={selected?.id === patient.id}
                className={`flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-1.5 hover:bg-brand-soft ${activeIndex === index ? "bg-brand-soft" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(patient)}
              >
                <PersonAvatar patientId={patient.id} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold text-slate-800">{patient.name}</span>
                  <span className="block text-xs text-slate-500">C.C. {patient.cedula}</span>
                </span>
                {selected?.id === patient.id && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
              </li>
            ))}
          </ul>
          {results.length === 0 && <p role="status" className="px-3 py-2 text-xs text-slate-600">No se encontraron pacientes.</p>}
        </div>
      )}
    </div>
  );
}
