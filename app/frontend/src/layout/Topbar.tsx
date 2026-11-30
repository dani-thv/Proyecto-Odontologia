import ClinicLogo from "@/components/ClinicLogo";
import AccountAvatar from "@/components/AccountAvatar";
import { Link, useNavigate } from "react-router-dom";
import type { UserAccount } from "@/types";
import { BellIcon, LogOutIcon } from "@/components/icons";
import { AgendaArt } from "./SectionArt";
import type { NavItem } from "./nav";

interface Props {
  title: string;
  headerArt?: NavItem["HeaderArt"];
  showHeaderArtOnMobile?: boolean;
  date: string;
  account: UserAccount;
  onLogout: () => void;
  isMobile: boolean;
  pendingReminders: number;
  /** Sin servidor: los datos son de ejemplo y no se guardan. */
  demoMode?: boolean;
}

export default function Topbar({
  title,
  headerArt: HeaderArt = AgendaArt,
  showHeaderArtOnMobile = false,
  date,
  account,
  onLogout,
  isMobile,
  pendingReminders,
  demoMode,
}: Props) {
  const navigate = useNavigate();

  return (
    <header className="topbar">
      <div className="topbar-left">
        {isMobile && !showHeaderArtOnMobile ? (
          <ClinicLogo className="size-8 shrink-0" />
        ) : (
          <HeaderArt />
        )}
        <div className="topbar-page-block">
          <h1 className="topbar-page">{title}</h1>
          <span className="topbar-date">{date}</span>
        </div>
      </div>

      <div className="topbar-right">
        {demoMode && (
          <span
            className="hidden rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 min-[560px]:inline"
            title="No hay conexión con el servidor: los cambios no se guardan"
          >
            Modo demostración
          </span>
        )}

        {isMobile && (
          <div className="flex items-center gap-2">
            <Link
              to="/perfil"
              aria-label="Mi perfil"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 max-[480px]:size-11 max-[480px]:justify-center max-[480px]:p-1"
              title={`Usuario: ${account.name} (${account.roleLabel})`}
            >
              <AccountAvatar account={account} size={28} />
              <div className="account-info text-left max-[480px]:hidden">
                <span className="account-name font-bold text-slate-800">{account.name}</span>
                <span className="account-role text-[10.5px] font-semibold text-brand">
                  {account.roleLabel}
                </span>
              </div>
            </Link>

            <button
              type="button"
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              onClick={onLogout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOutIcon size={14} />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className="topbar-bell border-0 bg-transparent"
          aria-label={
            pendingReminders > 0
              ? `Notificaciones: ${pendingReminders} recordatorios por confirmar`
              : "Notificaciones: sin pendientes"
          }
          onClick={() => navigate("/inicio", { state: { showReminders: true } })}
        >
          <BellIcon size={20} strokeWidth={1.8} />
          {pendingReminders > 0 && <div className="topbar-bell-dot" />}
        </button>
      </div>
    </header>
  );
}
