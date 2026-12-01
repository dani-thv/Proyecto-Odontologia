import { useEffect, useId, useRef, useState } from "react";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { addDays, formatLongDate, formatShortDate, parseISODate, startOfWeek, toISODate } from "@/utils/dates";
import { useAppointmentPopover } from "./useAppointmentPopover";
import { closingHour } from "@/utils/schedule";

const dayOffsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const weekdays = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const monthLabel = new Intl.DateTimeFormat("es-CO", { month: "long" });

export default function AppointmentDatePicker({ value, today, onChange, hasAvailability, disabled, open, onOpenChange }: {
  value: string;
  today: string;
  onChange: (value: string) => void;
  hasAvailability: (value: string) => boolean;
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const { anchor, panel: calendar } = useAppointmentPopover(open, () => onOpenChange(false), 320);
  const trigger = useRef<HTMLButtonElement>(null);
  const [month, setMonth] = useState(value.slice(0, 7));
  const first = `${month}-01`;
  const monthDate = parseISODate(first);
  const dates = Array.from({ length: 42 }, (_, index) => addDays(startOfWeek(first), index));
  useEffect(() => {
    if (!open) return;
    const selected = calendar.current?.querySelector<HTMLButtonElement>('[data-calendar-day][aria-pressed="true"]:enabled');
    (selected ?? calendar.current?.querySelector<HTMLButtonElement>('[data-calendar-day]:enabled'))?.focus();
  }, [open]);
  const moveMonth = (offset: number) => {
    setMonth(toISODate(new Date(monthDate.getFullYear(), monthDate.getMonth() + offset, 1)).slice(0, 7));
  };
  const close = () => {
    onOpenChange(false);
    trigger.current?.focus();
  };

  return <div ref={anchor} className="min-w-0">
    <label className="form-label" htmlFor={id}>Fecha</label>
    <button ref={trigger} id={id} type="button" className="input flex w-full items-center justify-between gap-2 text-left"
      aria-label={`Fecha: ${formatShortDate(value)}`} aria-expanded={open} aria-controls={open ? `${id}-calendar` : undefined} disabled={disabled}
      onClick={() => { if (!open) setMonth(value.slice(0, 7)); onOpenChange(!open); }}>
      {formatShortDate(value)} <CalendarIcon size={16} className="shrink-0 text-brand" />
    </button>
    {open && <div ref={calendar} id={`${id}-calendar`} popover={typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype ? "manual" : undefined} role="group" aria-label="Calendario de citas"
      className="appointment-popover p-3">
      <div className="grid grid-cols-[36px_1fr_36px] items-center gap-2">
        <button type="button" className="grid size-9 cursor-pointer place-items-center rounded-full text-slate-600 transition-all duration-150 hover:bg-sky-50" aria-label="Mes anterior" onClick={() => moveMonth(-1)}><ChevronLeftIcon size={16} /></button>
        <span className="text-center text-sm font-bold text-navy first-letter:uppercase" aria-live="polite">{monthLabel.format(monthDate)} {monthDate.getFullYear()}</span>
        <button type="button" className="grid size-9 cursor-pointer place-items-center rounded-full text-slate-600 transition-all duration-150 hover:bg-sky-50" aria-label="Mes siguiente" onClick={() => moveMonth(1)}><ChevronRightIcon size={16} /></button>
      </div>
      <div className="mt-2 grid grid-cols-7 justify-items-center gap-y-0.5 text-center">
        {weekdays.map((day) => <span key={day} className="py-1 text-xs font-medium text-slate-500">{day}</span>)}
        {dates.map((date) => {
          if (!date.startsWith(month)) return <span key={date} />;
          const closed = closingHour(date) === null;
          const full = !closed && !hasAvailability(date);
          const selected = date === value;
          return <button key={date} data-calendar-day={date} type="button" disabled={closed || full}
            onKeyDown={(event) => {
              const offset = dayOffsets[event.key];
              if (!offset) return;
              event.preventDefault();
              const stride = Math.sign(offset);
              for (let next = addDays(date, offset); next.startsWith(month); next = addDays(next, stride)) {
                const target = calendar.current?.querySelector<HTMLButtonElement>(`[data-calendar-day="${next}"]:enabled`);
                if (target) { target.focus(); break; }
              }
            }}
            aria-label={`${formatLongDate(date)}${closed ? ", cerrado" : full ? ", sin horarios disponibles" : ""}`}
            aria-current={date === today ? "date" : undefined} aria-pressed={selected}
            className={`relative grid aspect-square w-full max-w-9 place-items-center rounded-full text-xs font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:text-slate-300 ${selected ? "bg-brand text-white disabled:bg-slate-100" : "text-navy enabled:hover:bg-sky-50"} ${date === today ? "after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-current" : ""}`}
            onClick={() => { onChange(date); close(); }}>{parseISODate(date).getDate()}</button>;
        })}
      </div>
      <p className="mt-2 border-t border-slate-100 px-1 pt-2 text-xs text-slate-500">Los días deshabilitados están cerrados o sin turnos.</p>
    </div>}
  </div>;
}
