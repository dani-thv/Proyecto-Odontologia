import { useLayoutEffect, useRef } from "react";

export function useAppointmentPopover(open: boolean, onClose: () => void, width?: number) {
  const anchor = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const target = anchor.current;
    const popup = panel.current;
    if (!open || !target || !popup) return;

    const position = () => {
      const rect = target.getBoundingClientRect();
      const viewport = window.visualViewport;
      const leftEdge = (viewport?.offsetLeft ?? 0) + 12;
      const topEdge = (viewport?.offsetTop ?? 0) + 12;
      const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth) - 24;
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - 24;
      const popupWidth = width === undefined ? rect.width : Math.min(width, rightEdge - leftEdge);
      popup.style.width = `${popupWidth}px`;
      popup.style.left = `${width === undefined ? rect.left : Math.max(leftEdge, Math.min(rect.left, rightEdge - popupWidth))}px`;
      const below = bottomEdge - rect.bottom - 8;
      const above = rect.top - topEdge - 8;
      const flip = below < Math.min(popup.scrollHeight, width === undefined ? 240 : 340) && above > below;
      const maxHeight = Math.max(0, flip ? above : below);
      popup.style.setProperty("--appointment-popover-room", `${maxHeight}px`);
      popup.style.top = `${flip ? rect.top - 8 - Math.min(popup.offsetHeight, maxHeight) : rect.bottom + 8}px`;
    };
    popup.showPopover?.();
    position();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(position);
    observer?.observe(target);
    observer?.observe(popup);

    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !target.contains(event.target) && !popup.contains(event.target)) close.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      close.current();
      target.querySelector<HTMLElement>("[aria-expanded]")?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      observer?.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
      popup.hidePopover?.();
    };
  }, [open, width]);

  return { anchor, panel };
}
