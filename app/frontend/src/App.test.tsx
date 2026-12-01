import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMobileViewport } from "@/test/setup";
import { renderApp } from "@/test/render";
import App from "./App";

describe("App", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-25T10:00:00-05:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("redirige / a la agenda y marca la navegación activa", () => {
    renderApp(<App />, { route: "/" });
    expect(screen.getByRole("heading", { level: 1, name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe("Agenda · García & Osorio");
  });

  it("abre en Agenda la cita concreta que se elige desde Inicio", async () => {
    const user = userEvent.setup();
    renderApp(<App />, { route: "/inicio" });
    await user.click(screen.getByRole("link", { name: "Ver cita de Mateo Sierra" }));
    const editor = within(await screen.findByRole("dialog", { name: "Editar cita" }));
    expect(editor.getByLabelText("Paciente *")).toHaveValue("Mateo Sierra");
    expect(editor.getByRole("textbox", { name: "Hora de inicio" })).toHaveValue("09:00");
    expect(screen.getByRole("tab", { name: /Dra. Liliana/ })).toHaveAttribute("aria-selected", "true");
  });

  it("incorpora una cita nueva pendiente al panel de la próxima jornada", async () => {
    const user = userEvent.setup();
    renderApp(<App />, { route: "/agenda" });
    await user.click(screen.getByRole("button", { name: "Nueva cita" }));
    const editor = within(screen.getByRole("dialog", { name: "Nueva cita" }));
    await user.type(editor.getByLabelText("Paciente *"), "Nicolás");
    await user.click(editor.getByRole("option", { name: /Nicolás Rojas/ }));
    await user.click(editor.getByRole("button", { name: /^Fecha:/ }));
    await user.click(editor.getByRole("button", { name: /jueves, 26 de noviembre/i }));
    await user.click(editor.getByRole("button", { name: "Mostrar horas disponibles" }));
    await user.click(editor.getByRole("button", { name: "15:00" }));
    await user.click(editor.getByRole("button", { name: "Guardar cita" }));
    await user.click(screen.getByRole("link", { name: "Inicio" }));
    const reminders = within(screen.getByRole("region", { name: "Recordatorios de la próxima jornada" }));
    await user.click(reminders.getByRole("button", { name: "Confirmar cita de Nicolás Rojas" }));
    expect(reminders.queryByRole("button", { name: "Confirmar cita de Nicolás Rojas" })).not.toBeInTheDocument();
    expect(reminders.getByText("1 pendientes")).toBeInTheDocument();
  });

  it("navega entre pantallas por URL y por el menú", async () => {
    const user = userEvent.setup();
    renderApp(<App />, { route: "/inicio" });
    expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Pacientes" }));
    expect(screen.getByRole("heading", { level: 1, name: "Pacientes" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Pagos" }));
    expect(screen.getByRole("heading", { level: 1, name: "Pagos" })).toBeInTheDocument();
    expect(document.title).toBe("Pagos · García & Osorio");
  });

  it("las citas creadas persisten al cambiar de pantalla", async () => {
    const user = userEvent.setup();
    renderApp(<App />, { route: "/agenda" });
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    await user.type(screen.getByLabelText("Paciente *"), "Nicolás");
    await user.click(screen.getByRole("option", { name: /Nicolás Rojas/ }));
    await user.click(screen.getByRole("button", { name: "Mostrar horas disponibles" }));
    await user.click(screen.getByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "Guardar cita" }));
    await user.click(screen.getByRole("link", { name: "Inicio" }));
    await user.click(screen.getByRole("link", { name: "Agenda" }));
    expect(screen.getAllByRole("button", { name: /Nicolás Rojas.*16:00/ }).length).toBeGreaterThan(0);
  });

  it("el botón Nueva cita del dashboard abre el formulario en la agenda", async () => {
    const user = userEvent.setup();
    renderApp(<App />, { route: "/inicio" });
    await user.click(screen.getByRole("button", { name: /Nueva cita/ }));
    expect(screen.getByRole("dialog", { name: "Nueva cita" })).toBeInTheDocument();
  });

  it("permite cerrar sesión y volver a la pantalla de login", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/auth/csrf")) {
        return new Response(JSON.stringify({ headerName: "X-CSRF-TOKEN", token: "test-token" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 204 });
    });
    try {
      renderApp(<App />, { route: "/agenda" });
      expect(screen.getByText("Merlin")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));
      expect(await screen.findByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("en móvil usa la barra inferior", () => {
    setMobileViewport(true);
    renderApp(<App />, { route: "/inicio" });
    expect(screen.getAllByRole("navigation", { name: "Navegación principal" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tratamientos" })).toBeInTheDocument();
  });
});
