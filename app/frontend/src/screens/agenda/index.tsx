import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { AppointmentInput, DoctorId, Patient, PendingPatient } from "@/types";
import { useClinic } from "@/state/ClinicContext";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useToast } from "@/components/Toast";
import { messageOf } from "@/api/http";
import Modal from "@/components/Modal";
import { useClinicClock } from "@/hooks/useClinicClock";
import { DAY_NAMES, addDays, parseISODate, startOfWeek, weekdayIndex } from "@/utils/dates";
import { formatTime } from "@/utils/format";
import { validateAppointment } from "@/utils/schedule";
import AppointmentFormModal from "./AppointmentFormModal";
import DesktopAgenda from "./DesktopAgenda";
import MobileAgenda from "./MobileAgenda";
import PendingList from "./PendingList";
import { SLOTS, type AgendaDoctor } from "./layout";

type Editor =
  | { mode: "create"; draft: Partial<AppointmentInput>; fromPendingId?: string; keepDoctor?: boolean }
  | { mode: "edit"; id: string; rescheduling?: boolean; draft?: Partial<AppointmentInput> };

export default function Agenda() {
  const { today } = useClinicClock();
  const { appointments, pending, patients, addAppointment, updateAppointment, removeAppointment, addPatient } = useClinic();
  const isMobile = useIsMobile();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [weekStart, setWeekStart] = useState(() => startOfWeek(weekdayIndex(today) === 6 ? addDays(today, 1) : today));
  const [doctorId, setDoctorId] = useState<AgendaDoctor>("carlos");
  const [selectedDate, setSelectedDate] = useState(today);
  const [pendingSheetOpen, setPendingSheetOpen] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const movingAppointments = useRef(new Set<string>());

  const weekDates = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const activeDate = weekDates.includes(selectedDate) ? selectedDate : weekDates[0]!;
  const defaultDate = isMobile ? activeDate : weekDates.includes(today) ? today : weekDates[0]!;
  const visible = useMemo(() => doctorId === "all" ? appointments : appointments.filter((a) => a.doctorId === doctorId), [appointments, doctorId]);

  const openNew = useCallback(
    () => setEditor({ mode: "create", draft: { date: defaultDate, doctorId: doctorId === "all" ? undefined : doctorId } }),
    [defaultDate, doctorId],
  );

  // "Nueva cita" desde el dashboard llega como /agenda?nueva=1
  useEffect(() => {
    if (params.get("nueva")) {
      openNew();
      setParams({}, { replace: true });
    }
  }, [params, setParams, openNew]);

  useEffect(() => {
    const id = params.get("cita");
    if (!id) return;
    const appointment = appointments.find((a) => a.id === id);
    if (!appointment) return;
    const rescheduling = params.get("accion") === "reagendar" &&
      appointment.status !== "attended" && appointment.status !== "cancelled";
    setWeekStart(startOfWeek(appointment.date));
    setSelectedDate(appointment.date);
    setDoctorId(appointment.doctorId);
    setEditor({ mode: "edit", id, rescheduling,
      draft: rescheduling && appointment.status === "confirmed" ? { status: "pending" } : undefined });
    setParams({}, { replace: true });
  }, [appointments, params, setParams]);

  const shiftWeek = (days: number) => {
    const next = addDays(weekStart, days);
    setWeekStart(next);
    setSelectedDate(next);
  };
  const goToday = () => {
    setWeekStart(startOfWeek(weekdayIndex(today) === 6 ? addDays(today, 1) : today));
    setSelectedDate(today);
  };

  const doctorForDraft = (patientId?: string | null) =>
    doctorId === "all" ? patients.find((p) => p.id === patientId)?.doctorId : doctorId;

  const openCreateAt = (date: string, slotIndex: number | undefined, professional?: DoctorId) => {
    const slot = slotIndex === undefined ? undefined : SLOTS[slotIndex];
    setEditor({ mode: "create", keepDoctor: !!professional, draft: { date, doctorId: professional ?? doctorForDraft(), startHour: slot?.hour, startMin: slot?.min } });
  };

  const reschedule = (p: PendingPatient) => {
    setPendingSheetOpen(false);
    setEditor({
      mode: "create",
      fromPendingId: p.id,
      draft: { patientId: p.patientId, patient: p.name, treatment: p.treatment, doctorId: doctorForDraft(p.patientId), date: defaultDate },
    });
  };

  const label = (date: string) => `${DAY_NAMES[weekdayIndex(date)]} ${parseISODate(date).getDate()}`;

  const dropPending = (p: PendingPatient, date: string, hour: number, min: number, professional?: DoctorId) => {
    setEditor({
      mode: "create", fromPendingId: p.id, keepDoctor: !!professional,
      draft: { patientId: p.patientId, patient: p.name, treatment: p.treatment, doctorId: professional ?? doctorForDraft(p.patientId), date, startHour: hour, startMin: min },
    });
  };

  const moveAppointment = async (id: string, date: string, hour: number, min: number) => {
    const current = appointments.find((a) => a.id === id);
    if (!current || movingAppointments.current.has(id)) return;
    if (current.status === "attended") return toast("Deshaz la asistencia antes de mover esta cita.", "error");
    if (current.date === date && current.startHour === hour && current.startMin === min) return;
    if (!patients.some((patient) => patient.id === current.patientId)) {
      setEditor({ mode: "edit", id, draft: { date, startHour: hour, startMin: min } });
      return;
    }
    const { id: _id, ...rest } = current;
    const input: AppointmentInput = { ...rest, date, startHour: hour, startMin: min };
    const problem = validateAppointment(input, appointments, id);
    if (problem) return toast(problem, "error");
    movingAppointments.current.add(id);
    try {
      await updateAppointment(id, input);
      toast(`Cita reubicada a ${label(date)} a las ${formatTime(hour, min)}`);
    } catch (e) {
      toast(messageOf(e), "error");
    } finally {
      movingAppointments.current.delete(id);
    }
  };

  const editing = editor?.mode === "edit" ? appointments.find((a) => a.id === editor.id) : undefined;
  const closeEditor = () => setEditor(null);
  const createPatientForAppointment = async (input: Omit<Patient, "id">) => {
    const patient = await addPatient(input);
    toast(`Paciente ${patient.name} registrado`);
    return patient;
  };

  return (
    <div className="flex h-full w-full flex-col">
      {isMobile ? (
        <MobileAgenda
          weekStart={weekStart} weekDates={weekDates} selectedDate={activeDate} onSelectDate={setSelectedDate}
          doctorId={doctorId} onDoctorChange={setDoctorId} appointments={visible}
          pendingCount={pending.length} onOpenPending={() => setPendingSheetOpen(true)}
          onPrevWeek={() => shiftWeek(-7)} onNextWeek={() => shiftWeek(7)}
          onNew={openNew} onCreateAt={openCreateAt} onEdit={(id) => setEditor({ mode: "edit", id })}
          onMove={moveAppointment}
        />
      ) : (
        <DesktopAgenda
          weekStart={weekStart} weekDates={weekDates} doctorId={doctorId} onDoctorChange={setDoctorId}
          appointments={visible} pending={pending}
          onPrevWeek={() => shiftWeek(-7)} onNextWeek={() => shiftWeek(7)} onToday={goToday}
          onNew={openNew} onCreateAt={openCreateAt} onEdit={(id) => setEditor({ mode: "edit", id })}
          onReschedule={reschedule} onMove={moveAppointment} onDropPending={dropPending}
        />
      )}

      {isMobile && pendingSheetOpen && (
        <Modal
          variant="sheet"
          title="Pendientes de reagendar"
          subtitle={`${pending.length} pacientes en espera`}
          onClose={() => setPendingSheetOpen(false)}
        >
          <PendingList pending={pending} variant="sheet" onReschedule={reschedule} rescheduleLabel={`Agendar para ${label(activeDate)}`} />
        </Modal>
      )}

      {editor?.mode === "create" && (
        <AppointmentFormModal
          mode="create"
          initial={editor.draft}
          keepDoctor={editor.keepDoctor}
          patients={patients}
          appointments={appointments}
          onCreatePatient={createPatientForAppointment}
          onClose={closeEditor}
          onSave={async (input) => {
            const source = pending.find((patient) => patient.id === editor.fromPendingId);
            const fromPendingId = source?.patientId && source.patientId !== input.patientId ? undefined : source?.id;
            await addAppointment(input, fromPendingId);
            toast(`Cita programada para ${input.patient}`);
            closeEditor();
          }}
        />
      )}

      {editor?.mode === "edit" && editing && (
        <AppointmentFormModal
          mode="edit"
          editId={editing.id}
          focusSchedule={editor.rescheduling}
          initial={{ ...editing, ...editor.draft }}
          patients={patients}
          appointments={appointments}
          onCreatePatient={createPatientForAppointment}
          onClose={closeEditor}
          onSave={async (input) => {
            await updateAppointment(editing.id, input);
            toast("Cita actualizada");
            closeEditor();
          }}
          onDelete={async () => {
            await removeAppointment(editing.id);
            toast("Cita eliminada");
            closeEditor();
          }}
        />
      )}
    </div>
  );
}
