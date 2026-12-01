import type { ClinicData } from "@/api/repository";
import type { Appointment, Treatment, TreatmentPlan } from "@/types";
import { addDays, weekdayIndex } from "@/utils/dates";
import { projectedPlanEnd, treatmentEstimate } from "@/utils/treatments";

export function createDemoData(today: string): ClinicData {
  const nextOpenDay = (offset: number) => {
    const day = addDays(today, offset);
    return weekdayIndex(day) === 6 ? addDays(day, 1) : day;
  };
  const treatments: Treatment[] = [
    { id: "demo-1", name: "Control de ortodoncia", basePrice: 1800000, defaultDurationMin: 60,
      frequency: "monthly", sessionsPerPeriod: 1, durationCount: 12, durationUnit: "months", active: true },
    { id: "demo-2", name: "Limpieza dental", basePrice: 120000, defaultDurationMin: 60,
      frequency: "single", sessionsPerPeriod: 1, durationCount: null, durationUnit: null, active: true },
    { id: "demo-3", name: "Adaptación de aparato maxilar", basePrice: 480000, defaultDurationMin: 120,
      frequency: "weekly", sessionsPerPeriod: 2, durationCount: 4, durationUnit: "weeks", active: true },
  ];
  const names = ["Lucía Prado", "Mateo Sierra", "Elena Marín", "Sara Beltrán", "Nicolás Rojas", "Valeria Pineda", "Tomás Cárdenas", "Gabriela Mora", "Daniela Reyes", "Samuel Acosta"];
  const patients: ClinicData["patients"] = names.map((name, i) => ({
    id: `demo-patient-${i}`, name, cedula: `1.000.000.${String(i + 1).padStart(3, "0")}`, phone: `300 000 ${String(i + 1).padStart(4, "0")}`,
    doctorId: i % 2 === 1 ? "liliana" : "carlos", lastVisit: i === 0 ? nextOpenDay(-14) : null,
  }));
  const plans: TreatmentPlan[] = treatments.map((t, i) => {
    const startsOn = nextOpenDay([-45, 0, 1][i]!);
    const { estimatedSessions } = treatmentEstimate(t, startsOn);
    return { id: `demo-plan-${i}`, patientId: patients[i]!.id, concept: t.name, treatmentId: t.id,
      totalCost: t.basePrice!, status: "active", startsOn, sessionMinutes: t.defaultDurationMin,
      estimatedSessions, frequency: t.frequency, sessionsPerPeriod: t.sessionsPerPeriod, manualEnd: false,
      estimatedEnd: projectedPlanEnd(startsOn, estimatedSessions, t.frequency, t.sessionsPerPeriod), payments: [
        { id: `demo-pay-${i}`, date: today, time: "08:00", concept: "Abono de demostración",
          amount: [350000, 120000, 80000][i]!, method: i === 1 ? "Transferencia" : "Efectivo" },
      ] };
  });
  const appointment = (i: number, id: string, date: string, startHour: number, status: Appointment["status"]): Appointment => ({
    id, patientId: patients[i]!.id, patient: patients[i]!.name, doctorId: patients[i]!.doctorId,
    treatment: plans[i]!.concept, planId: plans[i]!.id, durationMin: plans[i]!.sessionMinutes!,
    date, startHour, startMin: 0, status,
  });
  return { patients, plans, treatments,
    appointments: [
      appointment(0, "demo-apt-1", nextOpenDay(-42), 8, "attended"),
      appointment(0, "demo-apt-2", nextOpenDay(-14), 8, "attended"),
      appointment(0, "demo-apt-3", nextOpenDay(0), 8, "confirmed"),
      appointment(1, "demo-apt-4", nextOpenDay(0), 9, "confirmed"),
      appointment(2, "demo-apt-5", nextOpenDay(1), 10, "pending"),
    ],
    reminders: [{ id: "demo-reminder", appointmentId: "demo-apt-5", status: "pending" }],
    pending: [{ id: "demo-pending", patientId: patients[2]!.id, name: patients[2]!.name,
      treatment: treatments[2]!.name, phone: patients[2]!.phone, requestedOn: addDays(today, -2) }],
  };
}
