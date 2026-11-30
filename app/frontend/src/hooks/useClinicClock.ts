import { useEffect, useState } from "react";

const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function clinicTime(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]));
  return { today: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour),
    time: `${parts.hour}:${parts.minute}` };
}

export function useClinicClock() {
  const [now, setNow] = useState(() => clinicTime());
  useEffect(() => {
    const refresh = () => {
      const next = clinicTime();
      setNow((previous) => previous.today === next.today && previous.time === next.time ? previous : next);
    };
    const timer = window.setInterval(refresh, 1_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
