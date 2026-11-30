import { InstrumentIcon, TreatmentsHeaderArt } from "@/components/TreatmentArt";
import type { ComponentType } from "react";
import { CalendarIcon, CardIcon, HomeIcon, UsersIcon } from "@/components/icons";
import { AgendaArt, HomeArt, PatientsArt, PaymentsArt } from "./SectionArt";

export interface NavItem {
  path: string;
  label: string;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  HeaderArt: ComponentType;
}

export const NAV: NavItem[] = [
  { path: "/inicio", label: "Inicio", Icon: HomeIcon, HeaderArt: HomeArt },
  { path: "/agenda", label: "Agenda", Icon: CalendarIcon, HeaderArt: AgendaArt },
  { path: "/pacientes", label: "Pacientes", Icon: UsersIcon, HeaderArt: PatientsArt },
  { path: "/tratamientos", label: "Tratamientos", Icon: InstrumentIcon, HeaderArt: TreatmentsHeaderArt },
  { path: "/pagos", label: "Pagos", Icon: CardIcon, HeaderArt: PaymentsArt },
];
