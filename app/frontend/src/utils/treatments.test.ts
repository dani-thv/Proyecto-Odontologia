import { describe, expect, it } from "vitest";
import { sessionLength, treatmentEstimate } from "./treatments";

describe("treatments utils", () => {
  it("estima 1 sesión y misma fecha para tratamientos de sesión única", () => {
    expect(
      treatmentEstimate(
        {
          name: "Limpieza dental",
          basePrice: 120000,
          defaultDurationMin: 60,
          frequency: "single",
          sessionsPerPeriod: 1,
          durationCount: null,
          durationUnit: null,
        },
        "2026-11-25",
      ),
    ).toEqual({ estimatedSessions: 1, estimatedEnd: "2026-11-25" });
  });

  it("calcula sesiones y fecha fin para tratamientos semanales", () => {
    expect(
      treatmentEstimate(
        {
          name: "Adaptación maxilar",
          basePrice: 480000,
          defaultDurationMin: 120,
          frequency: "weekly",
          sessionsPerPeriod: 2,
          durationCount: 4,
          durationUnit: "weeks",
        },
        "2026-11-01",
      ),
    ).toEqual({ estimatedSessions: 8, estimatedEnd: "2026-11-28" });
  });

  it("calcula sesiones y fecha fin para tratamientos mensuales", () => {
    expect(
      treatmentEstimate(
        {
          name: "Ortodoncia",
          basePrice: 1800000,
          defaultDurationMin: 60,
          frequency: "monthly",
          sessionsPerPeriod: 1,
          durationCount: 12,
          durationUnit: "months",
        },
        "2026-01-31",
      ),
    ).toEqual({ estimatedSessions: 12, estimatedEnd: "2027-01-30" });
  });

  it("formatea la duración de sesión en horas y minutos", () => {
    expect(sessionLength(45)).toBe("45 min");
    expect(sessionLength(60)).toBe("1 h");
    expect(sessionLength(90)).toBe("1 h 30 min");
    expect(sessionLength(120)).toBe("2 h");
  });
});
