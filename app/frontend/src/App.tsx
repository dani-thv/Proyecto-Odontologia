import Treatments from "@/screens/Treatments";
import { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAccount } from "@/state/AccountContext";
import { useClinic } from "@/state/ClinicContext";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useClinicClock } from "@/hooks/useClinicClock";
import { nextClinicReminders } from "@/utils/schedule";
import { formatLongDate } from "@/utils/dates";
import ConnectionScreen from "@/components/ConnectionScreen";
import Sidebar from "@/layout/Sidebar";
import Topbar from "@/layout/Topbar";
import BottomTabBar from "@/layout/BottomTabBar";
import ClinicFooter from "@/layout/ClinicFooter";
import { NAV } from "@/layout/nav";
import { ProfileArt } from "@/layout/SectionArt";
import { useToast } from "@/components/Toast";
import { messageOf } from "@/api/http";
import Dashboard from "@/screens/Dashboard";
import Agenda from "@/screens/agenda";
import Patients from "@/screens/Patients";
import Payments from "@/screens/Payments";
import Login from "@/screens/Login";
import Profile from "@/screens/Profile";

const CLINIC = "García & Osorio";

export default function App() {
  const { today } = useClinicClock();
  const { account, loading, logout, startDemo } = useAccount();
  const { appointments, reminders, status, demoMode, continueInDemoMode, returnToServer } = useClinic();
  const toast = useToast();
  const isMobile = useIsMobile();
  const { pathname } = useLocation();

  const mainRef = useRef<HTMLElement>(null);

  const section = NAV.find((n) => pathname === n.path || pathname.startsWith(`${n.path}/`));
  const isProfile = pathname === "/perfil";
  const title = isProfile ? "Mi perfil" : section?.label ?? "Agenda";

  const openDemo = import.meta.env.VITE_API_URL ? undefined : () => {
    continueInDemoMode();
    startDemo();
  };

  const closeSession = async () => {
    try {
      await logout();
      if (demoMode) returnToServer();
    } catch (error) {
      toast(messageOf(error), "error");
    }
  };

  useEffect(() => {
    document.title = `${title} · ${CLINIC}`;
    mainRef.current?.scrollTo({ top: 0 });
  }, [title, pathname]);

  if (loading) {
    return <div className="grid h-dvh w-full place-items-center text-sm text-slate-600" role="status">Comprobando sesión…</div>;
  }

  if (!account) {
    return <Login onDemo={status === "error" ? openDemo : undefined} />;
  }

  if (status !== "ready" && !isProfile) return <ConnectionScreen onDemo={openDemo} />;

  return (
    <div id="app-root" className="flex h-dvh w-full overflow-hidden">
      {!isMobile && <Sidebar account={account} onLogout={closeSession} />}

      <div className="main-area">
        <Topbar
          title={title}
          headerArt={isProfile ? ProfileArt : section?.HeaderArt}
          showHeaderArtOnMobile={isProfile}
          date={formatLongDate(today)}
          account={account}
          onLogout={closeSession}
          isMobile={isMobile}
          pendingReminders={nextClinicReminders(appointments, reminders, today).filter(({ reminder }) => reminder.status === "pending").length}
          demoMode={demoMode}
        />

        <main className="page-content" ref={mainRef}>
          <div className={pathname === "/agenda" ? "clinic-page clinic-page-agenda" : "clinic-page"}>
            <Routes>
              <Route path="/" element={<Navigate to="/agenda" replace />} />
              <Route path="/inicio" element={<Dashboard />} />
              <Route path="/agenda" element={<Agenda />} />
              <Route path="/pacientes" element={<Patients />} />
              <Route path="/tratamientos" element={<Treatments />} />
              <Route path="/pagos" element={<Payments />} />
              <Route path="/perfil" element={<Profile key={account.id} account={account} demoMode={demoMode} />} />
              <Route path="*" element={<Navigate to="/agenda" replace />} />
            </Routes>
          </div>
          <ClinicFooter />
        </main>
      </div>

      {isMobile && <BottomTabBar />}
    </div>
  );
}
