import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { Patient, TreatmentPlan } from "@/types";
import { CheckIcon, SearchIcon } from "@/components/icons";
import { formatCOP } from "@/utils/format";
import { planPending } from "@/utils/finance";
import PersonAvatar from "@/components/PersonAvatar";

export type Account = { patient: Patient; plans: TreatmentPlan[] };

export default function PaymentAccountPicker({ accounts, current, onSelect }: {
  accounts: Account[]; current: Account; onSelect: (id: string) => void;
}) {
  const id = useId();
  const activeOption = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const search = normalize(query.trim());
  const digits = query.replace(/\D/g, "");
  const results = accounts.filter(({ patient, plans }) => !search ||
    normalize(patient.name).includes(search) || plans.some((plan) => normalize(plan.concept).includes(search)) ||
    (digits !== "" && patient.cedula.replace(/\D/g, "").includes(digits)));
  const close = () => { setOpen(false); setQuery(""); setActive(-1); };
  const choose = (account: Account) => { onSelect(account.patient.id); close(); };
  const keyboard = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const next = event.key === "ArrowDown" ? Math.min(active + 1, results.length - 1) : active <= 0 ? results.length - 1 : active - 1;
      setActive(next);
      requestAnimationFrame(() => activeOption.current?.scrollIntoView({ block: "nearest" }));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (results[active]) choose(results[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  return <div className="relative min-w-0 flex-1 mobile:basis-full">
    <label htmlFor={id} className="mb-1 block text-[11.5px] font-bold uppercase tracking-wide text-slate-500">Seleccionar paciente</label>
    <div className="relative">
      <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
      <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        className="input w-full border-slate-300 bg-white px-9! text-sm font-semibold" autoComplete="off"
        value={open ? query : current.patient.name}
        placeholder="Buscar por paciente, cédula o tratamiento"
        onFocus={() => { setQuery(""); setOpen(true); }} onClick={() => setOpen(true)} onBlur={close}
        onChange={(event) => { setQuery(event.target.value); setActive(-1); setOpen(true); }} onKeyDown={keyboard} />
      <CheckIcon size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-700" />
    </div>
    {open && <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
      <ul id={`${id}-list`} role="listbox" aria-label="Pacientes" className="max-h-64 overflow-y-auto overscroll-contain">
        {results.map((account, index) => <li key={account.patient.id} id={`${id}-${index}`} role="option"
          ref={active === index ? activeOption : undefined} aria-selected={account.patient.id === current.patient.id}
          onMouseDown={(event) => event.preventDefault()} onClick={() => choose(account)}
          className={`flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-brand-soft ${active === index ? "bg-brand-soft" : ""}`}>
          <PersonAvatar patientId={account.patient.id} size={36} />
          <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold text-slate-800">{account.patient.name}</span>
            <span className="block break-words text-xs text-slate-500">C.C. {account.patient.cedula} · Saldo {formatCOP(account.plans.reduce((sum, plan) => sum + planPending(plan), 0))}</span></span>
          {account.patient.id === current.patient.id && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
        </li>)}
      </ul>
      {results.length === 0 && <p role="status" className="px-3 py-3 text-sm text-slate-600">No se encontraron resultados.</p>}
    </div>}
  </div>;
}
