import { useId, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";

const art = {
  single: { color: "#217652", bg: "#E4F6EE", path: "M12 3v4m0 10v4M3 12h4m10 0h4M9 12l2 2 4-4" },
  week: { color: "#086594", bg: "#DCEFFA", path: "M4 8h16v9H4zM8 8V5m8 3V5M4 11h16m-12 3h2m4 0h2" },
  month: { color: "#7349A3", bg: "#EFE7FA", path: "M4 6h16v15H4zM8 3v5m8-5v5M4 11h16m-12 4h2m4 0h2m-8 3h2m4 0h2" },
  year: { color: "#A95616", bg: "#FFF1DB", path: "M4 8h16v12H4zM4 12h16M8 8c-4-4 0-8 4 0 4-8 8-4 4 0m-4 0v12" },
  hour: { color: "#086594", bg: "#DCEFFA", path: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2" },
  minute: { color: "#A95616", bg: "#FFF1DB", path: "M19 14a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM10 3h4m-2 0v4m5 2 2-2m-7 3v4l2 1" },
};

function OptionArt({ mark }: { mark: keyof typeof art }) {
  const { color, bg, path } = art[mark];
  return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ color, backgroundColor: bg }}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
  </span>;
}

export interface TreatmentOption<T extends string> {
  value: T;
  label: string;
  detail?: string;
  mark: keyof typeof art;
}

export default function TreatmentOptionPicker<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: TreatmentOption<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => option.value === value);
  return <div ref={root} className="relative min-w-0 flex-1" onBlur={(event) => {
    if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
  }}>
    <button ref={trigger} type="button" aria-label={`${label}: ${selected?.label ?? ""}`}
      aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => setOpen(!open)}
      className="input flex min-h-11 w-full items-center gap-2 px-2 text-left">
      {selected && <OptionArt mark={selected.mark} />}
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{selected?.label}</span>
      <ChevronDownIcon size={15} className="shrink-0 text-slate-500" />
    </button>
    {open && <div id={id} className="absolute inset-x-0 top-full z-30 mt-1 rounded-xl border border-slate-200 bg-white p-1 shadow-lg" role="group" aria-label={label}>
      {options.map((option) => <button key={option.value} type="button" onClick={() => {
        onChange(option.value);
        setOpen(false);
        trigger.current?.focus();
      }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-brand-soft focus-visible:bg-brand-soft">
        <OptionArt mark={option.mark} />
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-800">{option.label}</span>
          {option.detail && <span className="block text-xs text-slate-500">{option.detail}</span>}</span>
        {option.value === value && <CheckIcon size={16} className="shrink-0 text-emerald-700" />}
      </button>)}
    </div>}
  </div>;
}
