import { useEffect, useRef, type PointerEvent } from "react";
import { GripIcon } from "@/components/icons";
import { STATUS } from "@/constants/status";
import type { Appointment, Doctor, DoctorId } from "@/types";
import { DAY_NAMES, parseISODate } from "@/utils/dates";
import { formatTime } from "@/utils/format";
import { MIN_DAY_WIDTH, SLOTS, SLOT_H, TIME_COL, gridColumns, heightPx, isClosedSlot, topPx } from "./layout";

interface Props {
  weekDates: string[];
  appointments: Appointment[];
  doctors: Doctor[];
  onCreateAt: (date: string, slotIndex: number, professional?: DoctorId) => void;
  onEdit: (id: string) => void;
  onMove: (id: string, date: string, hour: number, min: number) => void | Promise<void>;
}

type Drag = {
  id: string;
  pointerId: number;
  card: HTMLDivElement;
  startX: number;
  startY: number;
  x: number;
  y: number;
  grabOffsetY: number;
  scrollLeft: number;
  scrollTop: number;
  frame: number | null;
};

function edgeSpeed(position: number, start: number, end: number) {
  if (position < start || position > end) return 0;
  const edge = Math.min(40, (end - start) / 3);
  return (Math.max(0, edge - (end - position)) - Math.max(0, edge - (position - start))) / 4;
}

export default function MobileWeekAgenda({ weekDates, doctors, appointments, onCreateAt, onEdit, onMove }: Props) {
  const all = doctors.length > 1;
  const columns = weekDates.flatMap((date) => doctors.map((doctor) => ({ date, doctor })));
  const template = gridColumns(columns.length);
  const viewport = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  useEffect(() => () => {
    const active = drag.current;
    if (active?.frame != null) cancelAnimationFrame(active.frame);
  }, []);

  const dropPosition = (x: number, y: number, grabOffsetY: number, id: string) => {
    const bounds = viewport.current?.getBoundingClientRect();
    const days = grid.current?.getBoundingClientRect();
    const headerBottom = header.current?.getBoundingClientRect().bottom;
    if (!bounds || !days || headerBottom === undefined) return null;
    if (x < bounds.left + TIME_COL || x >= bounds.right || y < Math.max(headerBottom, days.top) || y >= Math.min(bounds.bottom, days.bottom)) return null;

    const dayWidth = (days.width - TIME_COL) / columns.length;
    const dayIndex = Math.floor((x - days.left - TIME_COL) / dayWidth);
    const column = columns[dayIndex];
    const slot = SLOTS[Math.max(0, Math.round((y - days.top - grabOffsetY) / SLOT_H))];
    if (!column || !slot || isClosedSlot(column.date, slot) ||
        !appointments.some((appointment) => appointment.id === id && appointment.doctorId === column.doctor.id)) return null;
    return { date: column.date, slot, dayWidth, left: TIME_COL + dayIndex * dayWidth };
  };

  const updateDrag = () => {
    const active = drag.current;
    const scroller = viewport.current;
    const dayHeader = header.current;
    const target = marker.current;
    if (!active || !scroller || !dayHeader || !target) return;

    const bounds = scroller.getBoundingClientRect();
    scroller.scrollLeft += edgeSpeed(active.x, bounds.left + TIME_COL, bounds.right);
    scroller.scrollTop += edgeSpeed(active.y, dayHeader.getBoundingClientRect().bottom, bounds.bottom);
    const dx = active.x - active.startX + scroller.scrollLeft - active.scrollLeft;
    const dy = active.y - active.startY + scroller.scrollTop - active.scrollTop;
    active.card.style.translate = `${dx}px ${dy}px`;

    const position = dropPosition(active.x, active.y, active.grabOffsetY, active.id);
    target.hidden = !position;
    if (position) {
      target.style.width = `${position.dayWidth}px`;
      target.style.translate = `${position.left}px ${position.slot.index * SLOT_H}px`;
    }
    active.frame = requestAnimationFrame(updateDrag);
  };

  const startDrag = (event: PointerEvent<HTMLSpanElement>, id: string) => {
    const scroller = viewport.current;
    const card = event.currentTarget.closest<HTMLDivElement>("[data-week-appointment]");
    if (drag.current || !scroller || !card || !event.isPrimary || event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id, card, pointerId: event.pointerId, frame: null,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
      grabOffsetY: event.clientY - card.getBoundingClientRect().top,
      scrollLeft: scroller.scrollLeft, scrollTop: scroller.scrollTop,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLSpanElement>) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    active.x = event.clientX;
    active.y = event.clientY;
    if (active.frame === null && Math.hypot(active.x - active.startX, active.y - active.startY) >= 6) {
      active.card.dataset.dragging = "true";
      updateDrag();
    }
  };

  const endDrag = (event: PointerEvent<HTMLSpanElement>, dropped: boolean) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drag.current = null;
    if (active.frame === null) return;

    cancelAnimationFrame(active.frame);
    delete active.card.dataset.dragging;
    active.card.style.translate = "";
    if (marker.current) marker.current.hidden = true;

    const position = dropped && dropPosition(event.clientX, event.clientY, active.grabOffsetY, active.id);
    if (position) void onMove(active.id, position.date, position.slot.hour, position.slot.min);
  };

  return (
    <div className="card card-shadow flex min-h-0 flex-1 flex-col overflow-hidden">
      <p className="flex items-center gap-1.5 border-b border-slate-200 px-3 py-2 text-xs text-slate-600">
        <GripIcon size={14} /> Arrastra desde los puntos para mover una cita.
      </p>
      <div ref={viewport} className="agenda-calendar relative min-h-0 flex-1 overflow-auto">
        <div style={{ minWidth: TIME_COL + columns.length * MIN_DAY_WIDTH }}>
          <div ref={header} className="sticky top-0 z-30 grid border-b border-slate-200 bg-white" style={{ gridTemplateColumns: template }}>
            <div className="sticky left-0 z-10 border-r border-brand/25 bg-white px-2 py-2 text-right text-xs font-semibold text-slate-500">Hora</div>
            {weekDates.map((date, index) => (
              <div key={date} style={{ gridColumn: `span ${doctors.length}` }} className="border-r border-slate-200 px-2 py-2 text-center text-xs font-bold text-slate-700">
                {DAY_NAMES[index]} {parseISODate(date).getDate()}
              </div>
            ))}
            {all && <>
              <div className="sticky left-0 z-10 border-r border-t border-slate-200 bg-white" />
              {columns.map(({ date, doctor }) => <div key={`${date}-${doctor.id}`}
                className="border-r border-t border-slate-200 px-1 py-1 text-center text-xs font-semibold text-navy">{doctor.name}</div>)}
            </>}
          </div>
          <div ref={grid} className="relative isolate grid overflow-clip" style={{ gridTemplateColumns: template }}>
            <div className="sticky left-0 z-20 border-r border-brand/25 bg-white shadow-[3px_0_8px_#17324a14]">
              {SLOTS.map((slot) => (
                <div key={slot.index} className="flex justify-end border-b border-slate-100 pr-2.5 pt-0.5 text-[11px] font-medium text-slate-500" style={{ height: SLOT_H }}>
                  {slot.label}
                </div>
              ))}
            </div>
            {columns.map(({ date, doctor }) => (
              <div key={`${date}-${doctor.id}`} className="relative border-r border-slate-200">
                {SLOTS.map((slot) => {
                  const closed = isClosedSlot(date, slot);
                  return (
                    <div
                      key={slot.index}
                      className={`border-b border-slate-100 ${closed ? "bg-slate-50" : "cursor-pointer"}`}
                      style={{ height: SLOT_H }}
                      onClick={() => !closed && onCreateAt(date, slot.index, doctor.id)}
                    />
                  );
                })}
                {appointments.filter((appointment) => appointment.date === date && appointment.doctorId === doctor.id).map((appointment) => {
                  const status = STATUS[appointment.status];
                  return (
                    <div
                      key={appointment.id}
                      data-week-appointment
                      className="absolute inset-x-1 z-10 flex select-none overflow-hidden rounded-md shadow-sm data-[dragging=true]:z-[15] data-[dragging=true]:shadow-lg"
                      style={{
                        top: topPx(appointment.startHour, appointment.startMin),
                        height: Math.max(heightPx(appointment.durationMin) - 3, 44),
                        background: status.bg,
                        borderLeft: `3px solid ${status.border}`,
                        color: status.text,
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Editar cita de ${appointment.patient}, ${formatTime(appointment.startHour, appointment.startMin)}${all ? `, ${doctor.name}` : ""}`}
                        onClick={() => onEdit(appointment.id)}
                        className="min-w-0 flex-1 cursor-pointer px-2 py-1.5 text-left"
                      >
                        <span className="block break-words text-xs font-bold leading-tight">{appointment.patient}</span>
                        <span className="block truncate text-[10.5px] text-slate-600">{appointment.treatment}</span>
                      </button>
                      <span
                        aria-hidden="true"
                        className="grid w-11 shrink-0 touch-none cursor-grab place-items-center border-l border-current/15 active:cursor-grabbing [-webkit-touch-callout:none]"
                        onContextMenu={(event) => event.preventDefault()}
                        onPointerDown={(event) => startDrag(event, appointment.id)}
                        onPointerMove={moveDrag}
                        onPointerUp={(event) => endDrag(event, true)}
                        onPointerCancel={(event) => endDrag(event, false)}
                        onLostPointerCapture={(event) => endDrag(event, false)}
                      >
                        <GripIcon size={18} />
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
            <div ref={marker} hidden aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[5] rounded border-2 border-dashed border-brand bg-brand/10" style={{ height: SLOT_H }} />
          </div>
        </div>
      </div>
    </div>
  );
}
