import type { ComponentPropsWithoutRef } from "react";

function groupCop(value: string) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

type Props = Omit<ComponentPropsWithoutRef<"input">, "value" | "onChange" | "type"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export default function CopInput({ value, onValueChange, ...props }: Props) {
  return <input {...props} type="text" inputMode="numeric" autoComplete="off" value={groupCop(value)}
    onPaste={(event) => {
      const raw = event.clipboardData.getData("text");
      if (!/^\s*\$?\s*(?:\d+|\d{1,3}(?:\.\d{3})+)\s*$/.test(raw)) event.preventDefault();
    }}
    onChange={(event) => {
      const input = event.currentTarget;
      const raw = input.value;
      const digits = raw.replace(/\D/g, "");
      if (!/^\s*\$?\s*[\d.]*\s*$/.test(raw) || digits.length > 12) return;
      const formatted = groupCop(digits);
      const before = raw.slice(0, input.selectionStart ?? raw.length).replace(/\D/g, "").length;
      let caret = 0;
      let seen = 0;
      while (seen < before) {
        if (formatted[caret] !== ".") seen++;
        caret++;
      }
      if (formatted === groupCop(value) && formatted[caret] === "." &&
          (event.nativeEvent as InputEvent).inputType === "deleteContentForward") caret++;
      input.value = formatted;
      input.setSelectionRange(caret, caret);
      onValueChange(digits);
    }} />;
}
