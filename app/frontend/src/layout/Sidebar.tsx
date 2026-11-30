import { NavLink } from "react-router-dom";
import type { UserAccount } from "@/types";
import { ChevronRightIcon, ClockIcon, LogOutIcon } from "@/components/icons";
import ClinicLogo from "@/components/ClinicLogo";
import AccountAvatar from "@/components/AccountAvatar";
import { formatTime } from "@/utils/format";
import { OPEN_HOUR, SATURDAY_CLOSE_HOUR, WEEKDAY_CLOSE_HOUR } from "@/utils/schedule";
import { NAV } from "./nav";

interface Props {
  account: UserAccount;
  onLogout: () => void;
}

export default function Sidebar({ account, onLogout }: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <ClinicLogo className="size-14" />
        <p className="sidebar-clinic-name">García <span>&amp;</span> Osorio</p>
        <p className="sidebar-clinic-sub">Odontología especializada</p>
      </div>

      <nav className="sidebar-nav" aria-label="Navegación principal">
        {NAV.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <section aria-label="Horario de atención" className="mx-3 mb-3 shrink-0 rounded-xl border border-brand/15 bg-brand-soft/70 px-3 py-3 text-navy">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold">
          <ClockIcon size={14} className="text-brand" /> Horario de atención
        </p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-[11px] text-slate-600 tabular-nums">
          <dt>Lun–vie</dt>
          <dd>{formatTime(OPEN_HOUR, 0)}–{formatTime(WEEKDAY_CLOSE_HOUR, 0)}</dd>
          <dt>Sábados</dt>
          <dd>{formatTime(OPEN_HOUR, 0)}–{formatTime(SATURDAY_CLOSE_HOUR, 0)}</dd>
        </dl>
      </section>

      <div className="shrink-0 border-t border-slate-200 p-3">
        <NavLink to="/perfil" aria-label="Mi perfil" className="mb-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-navy hover:bg-brand-soft aria-[current=page]:bg-brand-soft">
          <AccountAvatar account={account} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-navy">{account.name}</div>
            <div className="truncate text-[10.5px] text-slate-600">{account.roleLabel}</div>
          </div>
          <ChevronRightIcon size={14} className="shrink-0 text-brand" />
        </NavLink>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          aria-label="Cerrar sesión"
        >
          <LogOutIcon size={14} />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}
