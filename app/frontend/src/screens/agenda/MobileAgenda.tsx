import { useState } from "react";
import type { Appointment, DoctorId } from "@/types";
import { DOCTORS } from "@/constants/doctors";
import { STATUS } from "@/constants/status";
import { DAY_NAMES, formatWeekRange, parseISODate } from "@/utils/dates";
import { formatTime } from "@/utils/format";
import { formatTimeRange, toMinutes } from "@/utils/schedule";
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, PlusIcon } from "@/components/icons";
import MobileWeekAgenda from "./MobileWeekAgenda";
import { SLOTS, isClosedSlot, type AgendaDoctor } from "./layout";

interface Props {
  weekStart: string;
  weekDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  doctorId: AgendaDoctor;
  onDoctorChange: (id: AgendaDoctor) => void;
  appointments: Appointment[];
  pendingCount: number;
  onOpenPending: () => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onNew: () => void;
  onCreateAt: (date: string, slotIndex: number | undefined, professional?: DoctorId) => void;
  onEdit: (id: string) => void;
  onMove: (id: string, date: string, hour: number, min: number) => void | Promise<void>;
}

export default function MobileAgenda(props: Props) {
  const {
    weekStart, weekDates, selectedDate, onSelectDate, doctorId, onDoctorChange, appointments,
    pendingCount, onOpenPending, onPrevWeek, onNextWeek, onNew, onCreateAt, onEdit, onMove,
  } = props;
  const [view, setView] = useState<"day" | "week">("day");

  const all = doctorId === "all";
  const doctors = all ? DOCTORS : DOCTORS.filter((doctor) => doctor.id === doctorId);

  const tab = (id: "day" | "week", label: string) => (
    <button
      type="button"
      aria-pressed={view === id}
      onClick={() => setView(id)}
      className={`cursor-pointer rounded-md border-0 px-2 py-[3px] text-[11px] font-bold ${view === id ? "bg-white text-brand" : "bg-transparent text-slate-500"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-1 flex items-center justify-center gap-1">
        <button type="button" className="btn-ghost min-h-11 min-w-11 border-0 bg-transparent px-2 py-1" aria-label="Semana anterior" onClick={onPrevWeek}>
          <ChevronLeftIcon size={15} strokeWidth={2.2} />
        </button>
        <span className="text-[13px] font-bold text-slate-800" aria-live="polite">{formatWeekRange(weekStart)}</span>
        <button type="button" className="btn-ghost min-h-11 min-w-11 border-0 bg-transparent px-2 py-1" aria-label="Semana siguiente" onClick={onNextWeek}>
          <ChevronRightIcon size={15} strokeWidth={2.2} />
        </button>
      </div>

      <div className="day-strip">
        {weekDates.map((date, i) => {
          const hasAppts = appointments.some((a) => a.date === date);
          const dayNum = parseISODate(date).getDate();
          return (
            <button
              key={date}
              type="button"
              className={`day-pill${selectedDate === date ? " active" : ""}`}
              onClick={() => onSelectDate(date)}
              aria-label={`${DAY_NAMES[i]} ${dayNum}`}
              aria-pressed={selectedDate === date}
            >
              <span className="day-pill-name">{DAY_NAMES[i]}</span>
              <span className="day-pill-date">{dayNum}</span>
              {hasAppts && <span className="day-pill-dot" />}
            </button>
          );
        })}
      </div>

      <div className="clinic-toolbar mb-2.5 mt-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <select
            className="input h-8 max-w-[150px] border-slate-300 bg-white pl-2 pr-7 py-1 text-xs font-semibold"
            aria-label="Doctor"
            value={doctorId}
            onChange={(e) => onDoctorChange(e.target.value as AgendaDoctor)}
          >
            <option value="all">Todos los profesionales</option>
            {DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <div className="inline-flex rounded-lg bg-slate-200 p-0.5" role="group" aria-label="Vista">
            {tab("day", "Día")}
            {tab("week", "Semana")}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPending}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-brand bg-blue-50 px-2.5 py-1 font-[inherit] text-xs font-bold text-brand"
          >
            <span>⏳ Pendientes</span>
            <span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-extrabold text-white">{pendingCount}</span>
          </button>
          <button type="button" className="btn-orange min-h-11 px-2.5 py-1 text-xs" onClick={onNew}>
            <PlusIcon size={12} strokeWidth={2.5} /> <span>Agregar cita</span>
          </button>
        </div>
      </div>

      {view === "day" ? (
        <div className="card card-shadow clinic-feature-panel min-h-0 flex-1 overflow-y-auto bg-white px-2.5 pb-10 pt-2.5">
          {doctors.map((doctor) => {
            const visits = appointments.filter((a) => a.date === selectedDate && a.doctorId === doctor.id);
            const slots = all ? [] : [...SLOTS];
            for (const visit of visits) {
              const { startHour: hour, startMin: min } = visit;
              if (!slots.some((slot) => slot.hour === hour && slot.min === min)) {
                slots.push({ index: -1, hour, min, label: formatTime(hour, min) });
              }
            }
            slots.sort((a, b) => toMinutes(a.hour, a.min) - toMinutes(b.hour, b.min));
            return <section key={doctor.id} aria-label={all ? doctor.name : undefined} className="mb-3 flex flex-col gap-1">
              {all && <>
                <div className="mb-1 flex items-center justify-between gap-2 rounded-lg bg-brand-soft px-3 py-1">
                  <h3 className="text-sm font-bold text-navy">{doctor.name}</h3>
                  <button type="button" className="btn-ghost min-h-10 text-brand"
                    aria-label={`Agendar con ${doctor.name}`} onClick={() => onCreateAt(selectedDate, undefined, doctor.id)}>
                    <PlusIcon size={14} /> Agendar
                  </button>
                </div>
                {visits.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">Sin citas para este día.</p>}
              </>}
              {slots.map((s) => {
                const closed = isClosedSlot(selectedDate, s);
                const starting = visits.filter((a) => a.startHour === s.hour && a.startMin === s.min);
                return (
                  <div key={s.label} className="flex min-h-[46px] items-stretch gap-2.5">
                    <div className="w-11 shrink-0 pt-1 text-right text-[11.5px] font-semibold text-slate-400">{s.label}</div>
                    <div className="flex-1 border-t border-slate-100 pb-1 pt-0.5">
                      {starting.length > 0 ? (
                        starting.map((a) => {
                          const st = STATUS[a.status];
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => onEdit(a.id)}
                              className="mb-1 block w-full cursor-pointer rounded-lg px-2.5 py-2 text-left font-[inherit] shadow-sm"
                              style={{ background: st.bg, border: `1px solid ${st.border}35`, borderLeft: `4px solid ${st.border}` }}
                            >
                              <span className="flex items-start justify-between gap-1.5">
                                <span className="text-[13.5px] font-bold leading-tight" style={{ color: st.text }}>{a.patient}</span>
                                <span className="rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-bold" style={{ color: st.text }}>{st.label}</span>
                              </span>
                              <span className="mt-0.5 block text-[11.5px] text-slate-600">{a.treatment}</span>
                              <span className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1"><ClockIcon size={11} /> {formatTimeRange(a)} ({a.durationMin} min)</span>
                                <span className="font-semibold text-brand">Detalles ›</span>
                              </span>
                            </button>
                          );
                        })
                      ) : closed ? (
                        <div className="flex h-full min-h-9 items-center pl-2 text-[11px] text-slate-300">Cerrado</div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onCreateAt(selectedDate, s.index, doctor.id)}
                          className="flex h-full min-h-9 w-full cursor-pointer items-center rounded-md border-0 bg-transparent pl-2 text-left font-[inherit] text-[11.5px] text-slate-300 hover:bg-slate-50"
                          aria-label={`Agendar a las ${formatTime(s.hour, s.min)}${all ? ` con ${doctor.name}` : ""}`}
                        >
                          <span className="opacity-70">+ Agendar horario</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>;
          })}
        </div>
      ) : (
        <MobileWeekAgenda
          key={`${weekStart}-${doctorId}`}
          weekDates={weekDates}
          doctors={doctors}
          appointments={appointments}
          onCreateAt={onCreateAt}
          onEdit={onEdit}
          onMove={onMove}
        />
      )}
    </div>
  );
}
