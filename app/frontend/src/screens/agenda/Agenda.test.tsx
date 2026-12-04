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

  it("registra el primer paciente y asigna su tratamiento sin perder el horario de la cita", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />, { initial: { patients: [], appointments: [], pending: [], plans: [], reminders: [] } });
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    const dialog = screen.getByRole("dialog", { name: "Nueva cita" });
    await user.type(within(dialog).getByLabelText("Paciente *"), "Paciente Nuevo");
    await user.click(within(dialog).getByRole("button", { name: "Mostrar horas disponibles" }));
    await user.click(within(dialog).getByRole("button", { name: "15:00" }));
    await user.click(within(dialog).getByRole("button", { name: "Agregar paciente" }));
    const patientForm = screen.getByRole("dialog", { name: "Nuevo paciente" });
    expect(within(patientForm).getByLabelText("Nombre completo *")).toHaveValue("Paciente Nuevo");
    await user.type(within(patientForm).getByLabelText("Cédula *"), "234567890");
    await user.type(within(patientForm).getByLabelText("Teléfono *"), "3005551234");
    await user.click(within(patientForm).getByRole("button", { name: "Guardar y asignar tratamiento" }));
    const profile = within(await screen.findByRole("dialog", { name: "Ficha del Paciente" }));
    await user.selectOptions(profile.getByLabelText("Tratamiento"), "demo-1");
    await user.click(profile.getByRole("button", { name: "Guardar plan" }));
    const restored = await screen.findByRole("dialog", { name: "Nueva cita" });
    expect(within(restored).getByLabelText("Paciente *")).toHaveValue("Paciente Nuevo");
    expect(within(restored).getByRole("textbox", { name: "Hora de inicio" })).toHaveValue("15:00");
    expect(within(restored).getByRole("combobox", { name: "Tratamiento" })).toHaveValue("Control de ortodoncia");
    const state = within(restored).getByRole("combobox", { name: "Estado" });
    await user.selectOptions(state, "urgent");
    expect(state).toHaveValue("urgent");
    await user.click(within(restored).getByRole("button", { name: "Guardar cita" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cita programada para Paciente Nuevo");
    await user.click(screen.getAllByRole("button", { name: /Paciente Nuevo/ })[0]!);
    const saved = within(await screen.findByRole("dialog", { name: "Editar cita" }));
    expect(saved.getByRole("combobox", { name: "Estado" })).toHaveValue("urgent");
  });

  it("asigna un plan desde la ficha y restaura la cita con el plan seleccionado", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    const draft = within(screen.getByRole("dialog", { name: "Nueva cita" }));
    await user.type(draft.getByLabelText("Paciente *"), "Nicolás");
    await user.click(draft.getByRole("option", { name: /Nicolás Rojas/ }));
    await user.click(draft.getByRole("button", { name: "Mostrar horas disponibles" }));
    await user.click(draft.getByRole("button", { name: "15:00" }));
    await user.click(draft.getByRole("button", { name: "Agregar tratamiento" }));
    const profile = within(screen.getByRole("dialog", { name: "Ficha del Paciente" }));
    await user.selectOptions(profile.getByLabelText("Tratamiento"), "demo-1");
    const price = profile.getByLabelText("Precio total pactado (COP)");
    expect(price).toHaveValue("1.800.000");
    await user.clear(price);
    await user.paste("2.000.000");
    expect(price).toHaveValue("2.000.000");
    const sessions = profile.getByLabelText("Sesiones previstas");
    await user.clear(sessions);
    await user.type(sessions, "3");
    const start = (profile.getByLabelText("Fecha de inicio") as HTMLInputElement).value;
    expect(profile.getByLabelText("Fin previsto")).toHaveValue(start.replace("2026-11", "2027-01"));
    await user.click(profile.getByRole("button", { name: "Guardar plan" }));
    const restored = within(await screen.findByRole("dialog", { name: "Nueva cita" }));
    expect(restored.getByRole("textbox", { name: "Hora de inicio" })).toHaveValue("15:00");
    expect(restored.getByLabelText("Tratamiento")).toHaveValue("Control de ortodoncia");
    await user.click(restored.getByRole("button", { name: "Guardar cita" }));
    expect(await screen.findByText("Cita programada para Nicolás Rojas")).toBeInTheDocument();
  });

  it("ofrece solo horas válidas y bloquea los domingos en el calendario", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Nueva cita" }));
    await user.type(dialog.getByLabelText("Paciente *"), "Nicolás");
    await user.click(dialog.getByRole("option", { name: /Nicolás Rojas/ }));
    await user.click(dialog.getByRole("button", { name: /^Fecha:/ }));
    await user.click(dialog.getByRole("button", { name: "Mostrar horas disponibles" }));
    expect(dialog.queryByRole("group", { name: "Calendario de citas" })).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "08:30" })).toBeDisabled();
    expect(dialog.queryByRole("button", { name: "01:00" })).not.toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "16:00" }));
    await user.click(dialog.getByRole("button", { name: /^Fecha:/ }));
    expect(dialog.getByRole("button", { name: /domingo, 29 de noviembre de 2026, cerrado/i })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(dialog.queryByRole("group", { name: "Calendario de citas" })).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /^Fecha:/ })).toHaveFocus();
    await user.click(dialog.getByRole("button", { name: /^Fecha:/ }));
    await user.click(dialog.getByRole("button", { name: /sábado, 28 de noviembre de 2026/i }));
    await user.click(dialog.getByRole("button", { name: "Mostrar horas disponibles" }));
    expect(dialog.getByRole("button", { name: "13:00" })).toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "13:05" })).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Guardar cita" })).toBeDisabled();
  });

  it("acepta solo horas y medias horas disponibles, incluso al escribir", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />);
    await user.click(screen.getByRole("button", { name: "Nueva cita" }));
    const dialog = within(screen.getByRole("dialog", { name: "Nueva cita" }));
    const time = dialog.getByRole("textbox", { name: "Hora de inicio" });
    await user.clear(time);
    await user.type(time, "01:05");
    expect(time).toHaveAttribute("aria-invalid", "true");
    expect(dialog.getByRole("button", { name: "Guardar cita" })).toBeDisabled();
    await user.clear(time);
    await user.type(time, "15:07");
    expect(time).toHaveAttribute("aria-invalid", "true");
    await user.clear(time);
    await user.type(time, "15:30");
    expect(time).not.toHaveAttribute("aria-invalid");
    expect(dialog.getByRole("button", { name: "Guardar cita" })).toBeEnabled();
    await user.click(dialog.getByRole("button", { name: "Mostrar horas disponibles" }));
    expect(dialog.getByRole("button", { name: "15:30" })).toHaveAttribute("aria-pressed", "true");
    expect(dialog.queryByRole("button", { name: "15:15" })).not.toBeInTheDocument();
    await user.click(dialog.getByRole("heading", { name: "Nueva cita" }));
    expect(dialog.queryByRole("group", { name: "Horas disponibles" })).not.toBeInTheDocument();
  });

  it("muestra citas simultáneas en columnas distintas al seleccionar todos", async () => {
    const user = userEvent.setup();
    renderApp(<Agenda />, { initial: { appointments: [
      { id: "a", patientId: null, patient: "Paciente Carlos", treatment: "", doctorId: "carlos", date: "2026-11-25", startHour: 9, startMin: 0, durationMin: 60, status: "confirmed" },
      { id: "b", patientId: null, patient: "Paciente Liliana", treatment: "", doctorId: "liliana", date: "2026-11-25", startHour: 9, startMin: 0, durationMin: 60, status: "confirmed" },
    ] } });
    expect(screen.queryByRole("button", { name: /Paciente Liliana/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Todos los profesionales" }));
    const carlos = screen.getByRole("button", { name: /Paciente Carlos.*09:00.*Dr. Carlos/ });
    const liliana = screen.getByRole("button", { name: /Paciente Liliana.*09:00.*Dra. Liliana/ });
    expect(carlos.parentElement).not.toBe(liliana.parentElement);
    expect(carlos.style.top).toBe(liliana.style.top);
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
    await user.click(within(dialog).getByRole("button", { name: "Mostrar horas disponibles" }));
    await user.click(within(dialog).getByRole("button", { name: "16:00" }));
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
  it("agrupa en móvil por profesional e incluye citas fuera de la cuadrícula de media hora", async () => {
    setMobileViewport(true);
    const user = userEvent.setup();
    renderApp(<Agenda />, { initial: { appointments: [
      { id: "a", patientId: null, patient: "Paciente Carlos", treatment: "", doctorId: "carlos", date: "2026-11-25", startHour: 9, startMin: 5, durationMin: 60, status: "confirmed" },
      { id: "b", patientId: null, patient: "Paciente Liliana", treatment: "", doctorId: "liliana", date: "2026-11-25", startHour: 9, startMin: 5, durationMin: 60, status: "confirmed" },
    ] } });
    await user.selectOptions(screen.getByLabelText("Doctor"), "all");
    expect(within(screen.getByRole("region", { name: "Dr. Carlos" })).getByRole("button", { name: /Paciente Carlos.*09:05/ })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Dra. Liliana" })).getByRole("button", { name: /Paciente Liliana.*09:05/ })).toBeInTheDocument();
  });

});
