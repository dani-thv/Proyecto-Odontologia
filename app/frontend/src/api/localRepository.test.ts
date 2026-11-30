import { describe, expect, it } from "vitest";
import { createLocalRepository } from "./localRepository";
import { clinicTime } from "@/hooks/useClinicClock";
import { addDays, weekdayIndex } from "@/utils/dates";

const nextOpenDay = (offset: number) => {
  const day = addDays(clinicTime().today, offset);
  return weekdayIndex(day) === 6 ? addDays(day, 1) : day;
};

describe("localRepository", () => {
  it("carga los datos de ejemplo y ordena los pendientes por antigüedad", async () => {
    const data = await createLocalRepository().load();
    expect(data.patients).toHaveLength(10);
    expect(data.appointments).toHaveLength(5);
    expect(data.pending).toHaveLength(1);
    expect(data.pending[0]?.name).toBe("Elena Marín");
  });

  it("agendar desde pendientes saca al paciente de la lista", async () => {
    const repo = createLocalRepository();
    const [first] = await repo.loadPending();
    await repo.addAppointment({
      patientId: first!.patientId, patient: first!.name, treatment: first!.treatment, doctorId: "carlos",
      date: nextOpenDay(0), startHour: 16, startMin: 0, durationMin: 60, status: "confirmed",
    }, first!.id);
    expect(await repo.loadPending()).toHaveLength(0);
  });

  it("confirmar un recordatorio confirma la cita; borrar la cita borra el recordatorio", async () => {
    const repo = createLocalRepository();
    const [reminder] = await repo.loadReminders();
    await repo.confirmReminder(reminder!.id);
    expect((await repo.loadAppointments()).find((a) => a.id === reminder!.appointmentId)?.status).toBe("confirmed");
    await repo.removeAppointment(reminder!.appointmentId);
    expect((await repo.loadReminders()).some((r) => r.id === reminder!.id)).toBe(false);
  });

  it("un abono devuelve el tratamiento con el pago nuevo y no altera copias anteriores", async () => {
    const repo = createLocalRepository();
    const before = (await repo.load()).plans.find((p) => p.id === "demo-plan-0")!;
    const after = await repo.addPayment("demo-plan-0", { date: clinicTime().today, concept: "x", amount: 1000, method: "Efectivo" });
    expect(after.payments).toHaveLength(before.payments.length + 1);
    expect(before.payments).toHaveLength(1);
  });
});
