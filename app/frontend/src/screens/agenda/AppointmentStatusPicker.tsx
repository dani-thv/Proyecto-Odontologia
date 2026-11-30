import { useId, useRef, useState } from "react";
import type { AppointmentStatus } from "@/types";
import { STATUS, STATUS_ORDER } from "@/constants/status";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";

const descriptions: Record<AppointmentStatus, string> = {
  confirmed: "La asistencia está confirmada",
  pending: "Pendiente de confirmación",
  urgent: "Requiere atención prioritaria",
  cancelled: "La cita fue cancelada",
  attended: "La sesión ya se realizó",
};

function StatusIcon({ status }: { status: AppointmentStatus }) {
  const style = STATUS[status];
  return <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl"
    style={{ backgroundColor: style.bg, color: style.text }}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {status === "confirmed" && <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>}
      {status === "pending" && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
      {status === "urgent" && <><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></>}
      {status === "cancelled" && <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>}
      {status === "attended" && <><rect x="4" y="4" width="16" height="16" rx="5" /><path d="m8 12 2.5 2.5L16 9" /></>}
    </svg>
  </span>;
}

export default function AppointmentStatusPicker({ value, onChange, disabled }: {
  value: AppointmentStatus; onChange: (status: AppointmentStatus) => void; disabled: boolean;
}) {
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const options = value === "attended" ? [value, ...STATUS_ORDER] : STATUS_ORDER;
  return <div ref={container} className="relative min-w-0" onBlur={(event) => {
    if (!container.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
  }}>
    <span id={`${id}-label`} className="form-label block">Estado</span>
    <button ref={trigger} type="button" disabled={disabled} aria-labelledby={`${id}-label ${id}-value`}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
      onClick={() => setOpen(!open)}
      className="input flex min-h-11 w-full items-center gap-2 px-2 text-left disabled:opacity-50">
      <StatusIcon status={value} /><span id={`${id}-value`} className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{STATUS[value].label}</span>
      <ChevronDownIcon size={16} className="shrink-0 text-slate-500" />
    </button>
    {open && <div className="absolute bottom-full left-0 z-20 mb-1 w-max max-w-[min(90vw,320px)] min-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
      <div id={`${id}-options`} role="listbox" aria-label="Estado de la cita">
        {options.map((status) => <button key={status} type="button" role="option" aria-selected={status === value}
          onClick={() => { onChange(status); setOpen(false); trigger.current?.focus(); }}
          className="flex min-h-12 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-brand-soft focus-visible:bg-brand-soft">
          <StatusIcon status={status} />
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{STATUS[status].label}</span><span className="block text-xs text-slate-500">{descriptions[status]}</span></span>
          {status === value && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
        </button>)}
      </div>
    </div>}
  </div>;
}
