import { clinicTime } from "@/hooks/useClinicClock";
import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type { Payment, PaymentMethod, TreatmentPlan } from "@/types";
import { ApiError, messageOf } from "@/api/http";
import { METHODS, planPending } from "@/utils/finance";
import { formatCOP } from "@/utils/format";
import Modal from "./Modal";
import Field from "./Field";

interface Props {
  plan: TreatmentPlan;
  patientName: string;
  today: string;
  onSave: (payment: Omit<Payment, "id">) => Promise<void>;
  onClose: () => void;
}

export default function PaymentFormModal({ plan, patientName, today, onSave, onClose }: Props) {
  const pending = planPending(plan);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("Efectivo");
  const [concept, setConcept] = useState(plan.payments.length === 0 ? `Cuota inicial – ${plan.concept}` : `Abono – ${plan.concept}`);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const changeAmount = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const raw = input.value;
    if (!/^\s*\$?\s*[\d.]*\s*$/.test(raw)) return;

    const selection = input.selectionStart ?? raw.length;
    const digits = raw.replace(/\D/g, "");
    const digitsBeforeCaret = raw.slice(0, selection).replace(/\D/g, "").length;
    const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    // Preserve the caret by digit count when regrouping changes the string length.
    let caret = 0;
    let seen = 0;
    while (caret < formatted.length && seen < digitsBeforeCaret) {
      if (formatted[caret] !== ".") seen += 1;
      caret += 1;
    }
    if (formatted === amount && formatted[caret] === "." &&
        (e.nativeEvent as InputEvent).inputType === "deleteContentForward") {
      caret += 1;
    }
    input.value = formatted;
    input.setSelectionRange(caret, caret);
    setAmount(formatted);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount.replace(/\D/g, ""));
    let validationError: string | null = null;
    if (!value) validationError = "Escribe el valor del abono.";
    else if (value > pending) validationError = `El abono no puede superar el saldo pendiente (${formatCOP(pending)}).`;
    else if (!Number.isSafeInteger(value)) validationError = "Escribe un valor entero válido en pesos.";
    setAmountError(validationError);
    if (validationError) return;

    setFormError(null);
    setSaving(true);
    try {
      await onSave({
        date: today,
        time: clinicTime().time,
        concept: value === pending && plan.payments.length === 0 ? `Pago total – ${plan.concept}` : concept.trim() || `Abono – ${plan.concept}`,
        amount: value,
        method,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) setAmountError(err.message);
      else if (err instanceof ApiError && err.errors?.amount) setAmountError(err.errors.amount);
      else setFormError(messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Registrar abono"
      subtitle={`${patientName} · Saldo pendiente ${formatCOP(pending)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="payment-form" className="btn-orange" disabled={saving}>
            {saving ? "Guardando…" : "Registrar abono"}
          </button>
        </>
      }
    >
      <form id="payment-form" onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
            {formError}
          </p>
        )}
        <Field
          label="Valor del abono (COP) *"
          error={amountError}
          prefix={<span className="grid size-6 place-items-center rounded-md bg-emerald-100 text-sm font-bold text-emerald-800">$</span>}
        >
          <input className="input pl-10! tabular-nums" inputMode="numeric" value={amount} onChange={changeAmount} placeholder="150.000" autoComplete="off" />
        </Field>
        <Field label="Método de pago">
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Concepto" hint="Descripción del pago que aparece en el historial y en el recibo.">
          <input className="input" value={concept} onChange={(e) => setConcept(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
