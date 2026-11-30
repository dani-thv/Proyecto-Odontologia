import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "@/test/render";
import Dashboard from "./Dashboard";

describe("Dashboard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("calcula las cifras desde las citas (sin números fijos)", () => {
    renderApp(<Dashboard />);
    expect(screen.getByText(/Hoy hay/)).toHaveTextContent("Hoy hay 2 citas programadas");
    const today = screen.getByRole("region", { name: "Citas del día" });
    expect(within(today).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Dr. Carlos (1) · Dra. Liliana (1)")).toBeInTheDocument();
  });

  it("confirmar un recordatorio actualiza la cita y los contadores", async () => {
    const user = userEvent.setup();
    renderApp(<Dashboard />);
    const reminders = screen.getByRole("region", { name: "Recordatorios de la próxima jornada" });
    expect(within(reminders).getByText("1 pendientes")).toBeInTheDocument();

    await user.click(within(reminders).getByRole("button", { name: "Confirmar cita de Elena Marín" }));
    expect(within(reminders).getByText("0 pendientes")).toBeInTheDocument();
    expect(within(reminders).getByText(/Confirmado/)).toBeInTheDocument();
  });

  it("descartar un recordatorio lo quita de la lista", async () => {
    const user = userEvent.setup();
    renderApp(<Dashboard />);
    await user.click(screen.getByRole("button", { name: "Descartar recordatorio de Elena Marín" }));
    expect(screen.queryByText("Elena Marín")).not.toBeInTheDocument();
  });
});
