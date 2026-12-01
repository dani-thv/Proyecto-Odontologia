import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "@/test/render";
import { createDemoData } from "@/data/currentDemo";
import Payments from "./Payments";

const metric = (label: string) => screen.getByText(label).nextElementSibling!;

describe("Payments", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("muestra el resumen de la primera cuenta (Lucía)", () => {
    renderApp(<Payments />);
    expect(metric("Costo total")).toHaveTextContent("$ 1.800.000");
    expect(metric("Abonado")).toHaveTextContent("$ 350.000");
    expect(metric("Pendiente")).toHaveTextContent("$ 1.450.000");
    expect(screen.getByRole("progressbar", { name: "Progreso de pago" })).toHaveAttribute("aria-valuenow", "19");
  });

  it("registra un abono y actualiza saldo, historial y progreso", async () => {
    const user = userEvent.setup();
    renderApp(<Payments />);
    await user.click(screen.getByRole("button", { name: /Registrar abono/ }));
    const dialog = screen.getByRole("dialog", { name: "Registrar abono" });
    await user.type(within(dialog).getByLabelText("Valor del abono (COP) *"), "150000");
    await user.click(within(dialog).getByRole("button", { name: "Registrar abono" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(metric("Abonado")).toHaveTextContent("$ 500.000");
    expect(metric("Pendiente")).toHaveTextContent("$ 1.300.000");
    expect(screen.getByText("2 transacciones registradas")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "28");
  });

  it("no permite abonar más que el saldo", async () => {
    const user = userEvent.setup();
    renderApp(<Payments />);
    await user.click(screen.getByRole("button", { name: /Registrar abono/ }));
    const dialog = screen.getByRole("dialog", { name: "Registrar abono" });
    await user.type(within(dialog).getByLabelText("Valor del abono (COP) *"), "9999999");
    await user.click(within(dialog).getByRole("button", { name: "Registrar abono" }));
    expect(within(dialog).getByText(/no puede superar el saldo pendiente/)).toBeInTheDocument();
    expect(metric("Abonado")).toHaveTextContent("$ 350.000");
  });

  it("calcula el cierre de caja del día y la diferencia de efectivo", async () => {
    const user = userEvent.setup();
    renderApp(<Payments />);
    expect(screen.getByRole("heading", { name: "Cierre de caja diario" })).toBeInTheDocument();

    const dateInput = screen.getByLabelText("Fecha del cierre de caja");
    fireEvent.change(dateInput, { target: { value: "2026-11-25" } });

    expect(screen.getByText("Debería haber").nextElementSibling).toHaveTextContent("$ 430.000");
    expect(screen.queryByText("Diferencia")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Hay en caja"), "400000");
    expect(screen.getByLabelText("Hay en caja")).toHaveValue("400.000");
    const diff = screen.getByText("Diferencia").parentElement!;
    expect(diff).toHaveTextContent("-$ 30.000");

    await user.clear(screen.getByLabelText("Hay en caja"));
    await user.type(screen.getByLabelText("Hay en caja"), "430000");
    expect(screen.getByText("Caja cuadrada").parentElement).toHaveTextContent("$ 0");
  });

  it("cambia de paciente con el selector", async () => {
    const user = userEvent.setup();
    renderApp(<Payments />);
    const picker = screen.getByRole("combobox", { name: "Seleccionar paciente" });
    await user.click(picker);
    await user.type(picker, "Elena");
    await user.click(screen.getByRole("option", { name: /Elena Marín/ }));
    expect(metric("Pendiente")).toHaveTextContent("$ 400.000");
  });
  it("consolida la cuenta y dirige el abono al plan que se elige", async () => {
    const user = userEvent.setup();
    const demo = createDemoData("2026-11-25");
    const original = demo.plans[0]!;
    renderApp(<Payments />, { initial: { plans: [
      ...demo.plans,
      { ...original, id: "second", concept: "Extracción", totalCost: 700000, payments: [] },
    ] } });
    await user.type(screen.getByRole("combobox", { name: "Seleccionar paciente" }), "Lucía");
    expect(screen.getAllByRole("option", { name: /Lucía Prado/ })).toHaveLength(1);
    await user.click(screen.getByRole("option", { name: /Lucía Prado/ }));
    expect(metric("Pendiente")).toHaveTextContent("$ 2.150.000");
    await user.click(screen.getByRole("button", { name: "Registrar abono" }));
    const choose = within(screen.getByRole("dialog", { name: "Elegir tratamiento para el abono" }));
    await user.click(choose.getByRole("button", { name: /Extracción/ }));
    const payment = within(screen.getByRole("dialog", { name: "Registrar abono" }));
    expect(payment.getByText(/Extracción.*700.000/)).toBeInTheDocument();
    await user.type(payment.getByLabelText("Valor del abono (COP) *"), "100000");
    await user.click(payment.getByRole("button", { name: "Registrar abono" }));
    const plans = within(screen.getByRole("region", { name: "Tratamientos de la cuenta" }));
    expect(plans.getByRole("heading", { name: "Extracción" }).closest("article")).toHaveTextContent("$ 600.000");
    expect(plans.getByRole("heading", { name: "Control de ortodoncia" }).closest("article")).toHaveTextContent("$ 1.450.000");
    await user.selectOptions(screen.getByLabelText("Filtrar historial por tratamiento"), "second");
    expect(screen.getByText("1 transacción registrada")).toBeInTheDocument();
    expect(screen.getByText("Cuota inicial – Extracción")).toBeInTheDocument();
  });

});
