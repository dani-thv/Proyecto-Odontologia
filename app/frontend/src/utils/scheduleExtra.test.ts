import { describe, expect, it } from "vitest";
import { availableStartTimes, validateAppointment } from "./schedule";
import type { Appointment, AppointmentInput } from "@/types";

describe("scheduleExtra - validateAppointment", () => {
  const existing: Appointment[] = [
    {
      id: "1",
      patient: "Carlos Gomez",
      treatment: "Limpieza",
      doctorId: "carlos",
      patientId: null,
      date: "2026-09-18",
      startHour: 8,
      startMin: 0,
      durationMin: 60,
      status: "confirmed",
    },
  ];

  it("permite citas consecutivas sin solapamiento (termina a las 09:00 e inicia a las 09:00)", () => {
    const candidate: AppointmentInput = {
      patient: "Maria Perez",
      treatment: "Revision",
      doctorId: "carlos",
      patientId: null,
      date: "2026-09-18",
      startHour: 9,
      startMin: 0,
      durationMin: 60,
      status: "confirmed",
    };
    const res = validateAppointment(candidate, existing);
    expect(res).toBeNull();
  });

  it("rechaza citas que terminan despues de la hora de cierre de la clinica (18:00)", () => {
    const candidate: AppointmentInput = {
      patient: "Pedro Lopez",
      treatment: "Revision",
      doctorId: "carlos",
      patientId: null,
      date: "2026-09-18",
      startHour: 17,
      startMin: 30,
      durationMin: 60,
      status: "confirmed",
    };
    const res = validateAppointment(candidate, existing);
    expect(res).toContain("cierre");
  });
});

describe("horarios ofrecidos para la cita", () => {
  const visit: Appointment = {
    id: "a", patientId: null, patient: "Paciente", treatment: "", doctorId: "carlos",
    date: "2026-11-27", startHour: 9, startMin: 30, durationMin: 60, status: "confirmed",
  };

  it("respeta el cierre según la duración y bloquea el domingo", () => {
    const weekday = { ...visit, durationMin: 90 };
    expect(availableStartTimes(weekday, []).at(-1)).toBe("16:30");
    expect(availableStartTimes({ ...weekday, date: "2026-11-28" }, []).at(-1)).toBe("12:30");
    expect(availableStartTimes({ ...weekday, date: "2026-11-29" }, [])).toEqual([]);
  });

  it("excluye solo los cruces vigentes del profesional y permite conservar la cita en edición", () => {
    expect(availableStartTimes(visit, [visit])).not.toContain("09:30");
    expect(availableStartTimes(visit, [{ ...visit, doctorId: "liliana" }])).toContain("09:30");
    expect(availableStartTimes(visit, [{ ...visit, status: "cancelled" }])).toContain("09:30");
    expect(availableStartTimes(visit, [visit], visit.id)).toContain("09:30");
  });
});
