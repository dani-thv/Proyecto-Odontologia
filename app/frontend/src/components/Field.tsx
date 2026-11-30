import { useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { cloneElement } from "react";

interface FieldProps {
  label: string;
  error?: string | null;
  hint?: ReactNode;
  prefix?: ReactNode;
  /** Un solo control (input/select) al que se le inyecta el `id` para asociar la etiqueta. */
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}

/** Etiqueta asociada por `htmlFor` al control, con mensaje de error accesible. */
export default function Field({ label, error, hint, prefix, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const control = cloneElement(children, {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : hint ? hintId : undefined,
  });
  return (
    <div>
      <label className="form-label" htmlFor={id}>{label}</label>
      {prefix ? (
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2 flex items-center">{prefix}</span>
          {control}
        </div>
      ) : control}
      {hint && !error && <p id={hintId} className="mt-1 text-[11px] text-slate-500">{hint}</p>}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p>
      )}
    </div>
  );
}
