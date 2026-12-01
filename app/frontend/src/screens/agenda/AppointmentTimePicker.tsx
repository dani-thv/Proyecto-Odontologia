import { useEffect, useId, useRef, type ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";
import { useAppointmentPopover } from "./useAppointmentPopover";

export default function AppointmentTimePicker({ value, presets, available, open, disabled, invalid, onOpenChange, onChange, hint }: {
  value: string;
  presets: string[];
  available: string[];
  open: boolean;
  disabled: boolean;
  invalid: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (time: string) => void;
  hint: ReactNode;
}) {
  const id = useId();
  const { anchor, panel } = useAppointmentPopover(open, () => onOpenChange(false));
  const toggle = useRef<HTMLButtonElement>(null);
  const allowed = new Set(available);

  useEffect(() => {
    if (!open) return;
    const region = panel.current;
    const selected = region?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    (selected ?? region?.querySelector<HTMLButtonElement>("button:enabled"))?.focus({ preventScroll: true });
    selected?.scrollIntoView?.({ block: "nearest" });
  }, [open, panel]);

  return <div className="min-w-0">
    <label className="form-label" htmlFor={id}>Hora de inicio</label>
    <div ref={anchor} className="relative">
      <input id={id} type="text" className="input w-full pr-11! tabular-nums" placeholder="HH:MM"
        value={value} maxLength={5} autoComplete="off" disabled={disabled}
        aria-invalid={invalid || undefined} aria-describedby={`${id}-hint`}
        onChange={(event) => { onOpenChange(false); onChange(event.target.value); }}
        onBlur={() => { if (/^\d:\d{2}$/.test(value)) onChange(`0${value}`); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && presets.length) {
            event.preventDefault();
            onOpenChange(true);
          }
        }} />
      <button ref={toggle} type="button" aria-label="Mostrar horas disponibles" disabled={disabled || !presets.length}
        aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined}
        className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-brand transition-all duration-150 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40"
        onClick={() => onOpenChange(!open)}>
        <ChevronDownIcon size={16} className={open ? "rotate-180" : ""} />
      </button>
      {open && <div id={`${id}-panel`} ref={panel} popover={typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype ? "manual" : undefined} role="group" aria-label="Horas disponibles"
        className="appointment-popover appointment-time-popover p-1.5">
        {presets.map((time) => {
          const selected = time === value;
          return <button key={time} type="button" aria-pressed={selected} disabled={disabled || !allowed.has(time)}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm tabular-nums
              disabled:cursor-not-allowed disabled:text-slate-300 ${selected
              ? "bg-sky-50 font-medium text-sky-700" : "text-slate-700 enabled:hover:bg-slate-100"}`}
            onClick={() => {
              onChange(time);
              onOpenChange(false);
              toggle.current?.focus({ preventScroll: true });
            }}>
            {time}
            {selected && <CheckIcon size={16} aria-hidden="true" className="shrink-0" />}
          </button>;
        })}
      </div>}
    </div>
    <div id={`${id}-hint`} className="mt-1 text-[11px] text-slate-500">
      {invalid ? <span className="text-red-700">Elige un turno disponible con minutos :00 o :30.</span> : hint}
    </div>
  </div>;
}
