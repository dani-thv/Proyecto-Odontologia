import type { TreatmentInput } from "@/types";
import { addDays, diffDays, parseISODate, toISODate } from "./dates";

export function treatmentEstimate(treatment: TreatmentInput, startsOn: string) {
  if (treatment.frequency === "single") return { estimatedSessions: 1, estimatedEnd: startsOn };
  const count = treatment.durationCount ?? 0;
  if (!startsOn || !count) return { estimatedSessions: 0, estimatedEnd: startsOn };

  let end: string;
  if (treatment.durationUnit === "weeks") {
    end = addDays(startsOn, count * 7);
  } else {
    const start = parseISODate(startsOn);
    const target = new Date(start.getFullYear(), start.getMonth() + count, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(start.getDate(), maxDay));
    end = toISODate(target);
  }
  const periods = treatment.frequency === "monthly" ? count : Math.round(diffDays(startsOn, end) / 7);
  const estimatedSessions = periods * treatment.sessionsPerPeriod;
  return { estimatedSessions, estimatedEnd: projectedPlanEnd(
    startsOn, estimatedSessions, treatment.frequency, treatment.sessionsPerPeriod,
  ) };
}

export function sessionLength(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours > 0 ? `${hours} h` : "", remainder > 0 ? `${remainder} min` : ""].filter(Boolean).join(" ");
}

/** Proyecta la última sesión a partir de la primera, conservando el día de anclaje mensual. */
export function projectedPlanEnd(
  start: string, sessions: number, frequency: TreatmentInput["frequency"], sessionsPerPeriod = 1,
) {
  if (!start || !Number.isInteger(sessions) || sessions < 1 || sessions > 20000 ||
      !Number.isInteger(sessionsPerPeriod) || sessionsPerPeriod < 1) return "";
  if (frequency === "single") return start;
  const period = Math.floor((sessions - 1) / sessionsPerPeriod);
  const offset = (sessions - 1) % sessionsPerPeriod;
  if (frequency === "weekly") return addDays(start, period * 7 + Math.floor(offset * 7 / sessionsPerPeriod));
  const origin = parseISODate(start);
  const month = (index: number) => {
    const date = new Date(origin.getFullYear(), origin.getMonth() + index, 1);
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(origin.getDate(), last));
    return toISODate(date);
  };
  const periodStart = month(period);
  return addDays(periodStart, Math.floor(offset * diffDays(periodStart, month(period + 1)) / sessionsPerPeriod));
}
