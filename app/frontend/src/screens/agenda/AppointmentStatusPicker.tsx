import { useId } from "react";
import type { AppointmentStatus } from "@/types";
import { STATUS, STATUS_ORDER } from "@/constants/status";

export default function AppointmentStatusPicker({ value, onChange, disabled }: {
  value: AppointmentStatus; onChange: (status: AppointmentStatus) => void; disabled: boolean;
}) {
  const id = useId();
  const options = value === "attended" ? [value, ...STATUS_ORDER] : STATUS_ORDER;

  return (
    <div className="min-w-0">
      <label className="form-label" htmlFor={id}>Estado</label>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-2 -translate-y-1/2 rounded-full"
          style={{ backgroundColor: STATUS[value].text }}
        />
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value as AppointmentStatus)}
          disabled={disabled}
          className="input min-h-11 pl-8! disabled:opacity-50"
        >
          {options.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}
        </select>
      </div>
    </div>
  );
}
