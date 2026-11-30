import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "@/test/render";
import Patients from "./Patients";

describe("Patients", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lista los pacientes y los cuenta por saldo (derivado de los pagos)", () => {
    renderApp(<Patients />);
    expect(screen.getByRole("button", { name: /Total: 10/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Con saldo pendiente: 2/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Al día: 8/ })).toBeInTheDocument();
  });

  it("filtra por búsqueda de nombre o cédula", async () => {
    const user = userEvent.setup();
    renderApp(<Patients />);
    await user.type(screen.getByRole("searchbox"), "lucía");
    expect(screen.getByText("Lucía Prado")).toBeInTheDocument();
    expect(screen.queryByText("Mateo Sierra")).not.toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "1.000.000.002");
    expect(screen.getByText("Mateo Sierra")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("No se encontraron pacientes")).toBeInTheDocument();
  });

  it("filtra por saldo pendiente", async () => {
    const user = userEvent.setup();
    renderApp(<Patients />);
    await user.click(screen.getByRole("button", { name: /Con saldo pendiente/ }));
    expect(screen.getByText("Lucía Prado")).toBeInTheDocument();
    expect(screen.queryByText("Mateo Sierra")).not.toBeInTheDocument();
  });

  it("abre la ficha con el estado de cuenta y la próxima cita", async () => {
    const user = userEvent.setup();
    renderApp(<Patients />);
    await user.click(screen.getByRole("button", { name: "Ver ficha de Lucía Prado" }));
    const dialog = screen.getByRole("dialog", { name: "Ficha del Paciente" });
    expect(within(dialog).getByText(/Saldo pendiente: \$ 1\.450\.000/)).toBeInTheDocument();
    expect(within(dialog).getByText("25/11/2026")).toBeInTheDocument();
  });

  it("registra un paciente nuevo y valida cédula duplicada", async () => {
    const user = userEvent.setup();
    renderApp(<Patients />);
    await user.click(screen.getByRole("button", { name: /Nuevo paciente/ }));
    let dialog = screen.getByRole("dialog", { name: "Nuevo paciente" });

    await user.click(within(dialog).getByRole("button", { name: "Guardar paciente" }));
    expect(within(dialog).getAllByRole("alert")).toHaveLength(3);

    await user.type(within(dialog).getByLabelText("Nombre completo *"), "Ana Pérez");
    await user.type(within(dialog).getByLabelText("Cédula *"), "1000000001"); // ya existe (Lucía)
    await user.type(within(dialog).getByLabelText("Teléfono *"), "3001234567");
    await user.click(within(dialog).getByRole("button", { name: "Guardar paciente" }));
    expect(within(dialog).getByText("Ya existe un paciente con esta cédula.")).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText("Cédula *"));
    await user.type(within(dialog).getByLabelText("Cédula *"), "52123456");
    await user.click(within(dialog).getByRole("button", { name: "Guardar paciente" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText(/52\.123\.456/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Total: 11/ })).toBeInTheDocument();
    dialog = null as never;
  });
});
