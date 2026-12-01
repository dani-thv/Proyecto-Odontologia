import { useId, useRef, useState } from "react";
import { DOCTORS } from "@/constants/doctors";
import type { Doctor, DoctorId } from "@/types";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";

function DoctorAvatar({ doctor }: { doctor: Doctor }) {
  const woman = doctor.id === "liliana";
  return <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10 shrink-0">
    <circle cx="20" cy="20" r="19" fill={woman ? "#F5E7FA" : "#DDF3FA"} />
    {woman && <path d="M10 22c-2-10 2-16 10-16s12 7 10 16v7H10Z" fill="#664A4D" />}
    <path d="M7 36c1-7 5-10 13-10s12 3 13 10" fill="#fff" stroke={woman ? "#946CA2" : "#4084A1"} strokeWidth="1.4" />
    <path d="m16 28 4 5 4-5" fill="#BDE6EC" stroke="#4084A1" strokeWidth="1.2" />
    <circle cx="20" cy="18" r="9" fill="#F9C99E" stroke="#9A674C" strokeWidth="1.2" />
    <path d={woman ? "M11 17c0-7 4-10 9-10 5 0 9 3 9 10-3-1-5-3-6-5-3 3-7 4-12 5Z" : "M11 16c0-6 4-9 9-9 5 0 9 3 9 9-3 0-5-2-7-4-3 3-6 4-11 4Z"} fill="#664A4D" />
    <circle cx="17" cy="19" r="1" fill="#5E4439" /><circle cx="23" cy="19" r="1" fill="#5E4439" />
    <path d="M17.5 22.5c1.4 1.5 3.6 1.5 5 0" fill="none" stroke="#9A674C" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M27 31h4m-2-2v4" stroke={woman ? "#B46BB6" : "#3989AC"} strokeWidth="1.4" strokeLinecap="round" />
  </svg>;
}

export default function AppointmentDoctorPicker({ value, onChange, disabled, hint, label = "Profesional", openUp = false, inFlow = false }: {
  value: DoctorId; onChange: (id: DoctorId) => void; disabled: boolean; hint?: string; label?: string; openUp?: boolean; inFlow?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = DOCTORS.find((doctor) => doctor.id === value);
  const choose = (doctor: Doctor) => {
    onChange(doctor.id);
    setOpen(false);
    trigger.current?.focus();
  };
  return <div className="relative" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    trigger.current?.focus();
  }}>
    <label className="form-label" htmlFor={id}>{label}</label>
    <button id={id} ref={trigger} type="button" disabled={disabled}
      aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
      aria-describedby={hint ? `${id}-hint` : undefined}
      onClick={() => setOpen((previous) => !previous)}
      className="input flex min-h-11 items-center gap-2 text-left disabled:opacity-50">
      {selected && <DoctorAvatar doctor={selected} />}
      <span className="min-w-0 flex-1 text-sm font-semibold">{selected?.label ?? "Elegir profesional"}</span>
      <ChevronDownIcon size={16} className="shrink-0 text-slate-500" />
    </button>
    {hint && <p id={`${id}-hint`} className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    {open && !disabled && <div className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg ${inFlow ? "mt-1" : openUp ? "absolute inset-x-0 bottom-full z-20 mb-1" : "absolute inset-x-0 top-full z-20 mt-1"}`}>
      <div id={`${id}-list`} role="group" aria-label="Profesionales" className="max-h-48 overflow-y-auto overscroll-contain">
        {DOCTORS.map((doctor) => (
          <button key={doctor.id} type="button" aria-pressed={doctor.id === value}
            className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left hover:bg-brand-soft focus-visible:bg-brand-soft"
            onClick={() => choose(doctor)}>
            <DoctorAvatar doctor={doctor} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-800">{doctor.name}</span>
              <span className="block text-xs text-slate-500">{doctor.specialty}</span>
            </span>
            {doctor.id === value && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
          </button>
        ))}
      </div>
    </div>}
  </div>;
}
