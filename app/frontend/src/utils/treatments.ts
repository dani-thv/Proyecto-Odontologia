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
  return { estimatedSessions: periods * treatment.sessionsPerPeriod, estimatedEnd: addDays(end, -1) };
}

export function sessionLength(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours > 0 ? `${hours} h` : "", remainder > 0 ? `${remainder} min` : ""].filter(Boolean).join(" ");
}
