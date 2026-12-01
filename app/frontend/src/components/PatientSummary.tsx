import type { Patient } from "@/types";
import { doctorById } from "@/constants/doctors";
import { formatShortDate } from "@/utils/dates";
import PersonAvatar from "./PersonAvatar";

export default function PatientSummary({ patient, nextDate }: { patient: Patient; nextDate?: string | null }) {
  return <>
    <div className="mb-1.5 flex items-center gap-3.5">
      <PersonAvatar patientId={patient.id} size={48} />
      <div>
        <h3 className="text-base font-extrabold text-slate-800">{patient.name}</h3>
        <p className="text-[12.5px] text-slate-500">C.C. {patient.cedula}</p>
      </div>
    </div>

    <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
      <div>
        <dt className="text-[11px] font-bold uppercase text-slate-400">Doctor asignado</dt>
        <dd className="mt-0.5 text-[13px] font-semibold text-slate-800">{doctorById(patient.doctorId).name}</dd>
      </div>
      <div>
        <dt className="text-[11px] font-bold uppercase text-slate-400">Teléfono</dt>
        <dd className="mt-0.5 text-[13px] font-semibold text-brand">{patient.phone}</dd>
      </div>
      <div>
        <dt className="text-[11px] font-bold uppercase text-slate-400">Última visita</dt>
        <dd className="mt-0.5 text-[13px] text-slate-700">{patient.lastVisit ? formatShortDate(patient.lastVisit) : "—"}</dd>
      </div>
      <div>
        <dt className="text-[11px] font-bold uppercase text-slate-400">Próxima cita</dt>
        <dd className={`mt-0.5 text-[13px] font-bold ${nextDate ? "text-brand" : "text-slate-400"}`}>
          {nextDate ? formatShortDate(nextDate) : "Sin cita agendada"}
        </dd>
      </div>
    </dl>
  </>;
}
