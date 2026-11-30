import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMobileViewport } from "@/test/setup";
import { renderApp } from "@/test/render";
import Agenda from "./index";

describe("Agenda (escritorio)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("muestra la semana de la demo y las citas del doctor activo", () => {
    renderApp(<Agenda />);
    expect(screen.getByText("23 de nov – 28 de nov de 2026")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Lucía Prado/ }).length).toBeGreaterThan(0);
    // Citas de Dra. Liliana no aparecen en la pestaña inicial del Dr. Carlos
    expect(screen.queryByRole("button", { name: /Mateo Sierra/ })).not.toBeInTheDocument();
  });

  it("cambia de doctor con las pestañas", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("tab", { name: /Dra. Liliana/ }));
    expect(screen.getAllByRole("button", { name: /Mateo Sierra/ }).length).toBeGreaterThan(0);
  });

  it("navega entre semanas y vuelve con Hoy", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(screen.getByText("30 de nov – 5 de dic de 2026")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Semana anterior" }));
    await user.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(screen.getByText("16 de nov – 21 de nov de 2026")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    expect(screen.getByText("23 de nov – 28 de nov de 2026")).toBeInTheDocument();
  });

  it("abre la edición con el teclado (Enter sobre una cita)", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    const appt = screen.getAllByRole("button", { name: /Lucía Prado/ })[0]!;
    appt.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Editar cita" })).toBeInTheDocument();
  });

  it("registra un paciente desde la cita y conserva los datos del formulario", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    const dialog = screen.getByRole("dialog", { name: "Nueva cita" });
    await user.type(within(dialog).getByLabelText("Paciente *"), "Paciente Nuevo");
    await user.clear(within(dialog).getByLabelText("Hora de inicio"));
    await user.type(within(dialog).getByLabelText("Hora de inicio"), "15:00");
    await user.click(within(dialog).getByRole("button", { name: "Agregar paciente" }));
    const patientForm = screen.getByRole("dialog", { name: "Nuevo paciente" });
    expect(within(patientForm).getByLabelText("Nombre completo *")).toHaveValue("Paciente Nuevo");
    await user.type(within(patientForm).getByLabelText("Cédula *"), "234567890");
    await user.type(within(patientForm).getByLabelText("Teléfono *"), "3005551234");
    await user.click(within(patientForm).getByRole("button", { name: "Guardar paciente" }));
    const restored = await screen.findByRole("dialog", { name: "Nueva cita" });
    expect(within(restored).getByLabelText("Paciente *")).toHaveValue("Paciente Nuevo");
    expect(within(restored).getByLabelText("Hora de inicio")).toHaveValue("15:00");
    await user.click(within(restored).getByRole("button", { name: "Guardar cita" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cita programada para Paciente Nuevo");
    expect(screen.getAllByRole("button", { name: /Paciente Nuevo/ }).length).toBeGreaterThan(0);
  });

  it("rechaza una cita que se cruza con otra del mismo doctor", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    const dialog = screen.getByRole("dialog", { name: "Nueva cita" });
    await user.type(within(dialog).getByLabelText("Paciente *"), "Nicolás");
    await user.click(within(dialog).getByRole("option", { name: /Nicolás Rojas/ }));
    // Miércoles 25, 08:30: choca con Lucía Prado (08:00–09:00) del Dr. Carlos
    await user.clear(within(dialog).getByLabelText("Hora de inicio"));
    await user.type(within(dialog).getByLabelText("Hora de inicio"), "08:30");
    await user.click(within(dialog).getByRole("button", { name: "Guardar cita" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/Se cruza con la cita de Lucía Prado/);
    expect(screen.getByRole("dialog", { name: "Nueva cita" })).toBeInTheDocument();
  });

  it("elimina una cita tras confirmar", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getAllByRole("button", { name: /Elena Marín/ })[0]!);
    await user.click(screen.getByRole("button", { name: "Eliminar cita" }));
    const confirm = screen.getByRole("dialog", { name: "Eliminar cita" });
    await user.click(within(confirm).getByRole("button", { name: "Eliminar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cita eliminada");
  });

  it("reagenda un paciente pendiente y lo saca de la lista", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    expect(screen.getByText("1 pacientes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reagendar a Elena Marín" }));
    const dialog = screen.getByRole("dialog", { name: "Nueva cita" });
    expect(within(dialog).getByLabelText("Paciente *")).toHaveValue("Elena Marín");
    await user.clear(within(dialog).getByLabelText("Hora de inicio"));
    await user.type(within(dialog).getByLabelText("Hora de inicio"), "16:00");
    await user.click(within(dialog).getByRole("button", { name: "Guardar cita" }));
    expect(screen.getByText("0 pacientes")).toBeInTheDocument();
  });
});

describe("Agenda (móvil)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("muestra la tira de días y la vista Día con las citas del día", () => {
    setMobileViewport(true);
    renderApp(<Agenda />);
    expect(screen.getByRole("button", { name: "Mié 25" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Lucía Prado/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pendientes/ })).toBeInTheDocument();
  });
});
