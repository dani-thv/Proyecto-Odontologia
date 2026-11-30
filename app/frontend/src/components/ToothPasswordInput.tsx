import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { ToothIcon } from "./icons";

type Props = Omit<ComponentPropsWithoutRef<"input">, "type" | "value" | "onChange" | "placeholder"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export default function ToothPasswordInput({ value, onValueChange, className = "", ...props }: Props) {
  const [showTeeth, setShowTeeth] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const input = useRef<HTMLInputElement>(null);
  const mask = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const length = showTeeth ? Array.from(value).length : 0;
  const { start, end } = selection;
  const caretIndex = start === end ? Math.min(end, length) : null;

  const syncTouchScroll = (field: HTMLInputElement) => {
    if (!mask.current || !window.matchMedia("(pointer: coarse)").matches) return false;
    mask.current.scrollLeft = field.scrollLeft;
    return true;
  };

  const updateSelection = (field: HTMLInputElement) => {
    const { selectionStart, selectionEnd, value } = field;
    if (selectionStart === null || selectionEnd === null) return;
    setSelection({
      start: Array.from(value.slice(0, selectionStart)).length,
      end: Array.from(value.slice(0, selectionEnd)).length,
    });
  };

  useLayoutEffect(() => {
    const track = mask.current;
    const cursor = caret.current;
    if (input.current && syncTouchScroll(input.current)) return;
    if (!track || !cursor) return;
    const left = cursor.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    if (left < track.scrollLeft) track.scrollLeft = left;
    else if (left + 2 > track.scrollLeft + track.clientWidth) track.scrollLeft = left + 2 - track.clientWidth;
  }, [caretIndex, length]);

  return (
    <div className={length ? "password-field password-field-filled" : "password-field"}>
      <input
        {...props}
        ref={input}
        type="password"
        className={`input font-medium ${className}`}
        placeholder=" "
        value={value}
        onSelect={(event) => updateSelection(event.currentTarget)}
        onScroll={(event) => syncTouchScroll(event.currentTarget)}
        onFocus={(event) => updateSelection(event.currentTarget)}
        onChange={(event) => {
          const value = event.currentTarget.value;
          const { inputType } = event.nativeEvent as InputEvent;
          updateSelection(event.currentTarget);
          if (!value) setShowTeeth(false);
          else if (inputType && inputType !== "insertReplacementText") setShowTeeth(true);
          onValueChange(value);
        }}
      />
      {length > 0 && (
        <div ref={mask} className="password-mask" aria-hidden="true">
          <div className="password-mask-track">
            {Array.from({ length }, (_, index) => (
              <span
                key={index}
                className={index >= start && index < end ? "password-tooth password-tooth-selected" : "password-tooth"}
              >
                <ToothIcon size={15} />
                {caretIndex === index && <span ref={caret} className="password-caret" />}
              </span>
            ))}
            {caretIndex === length && <span ref={caret} className="password-caret password-caret-end" />}
          </div>
        </div>
      )}
    </div>
  );
}
