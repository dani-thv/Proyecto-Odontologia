import { useState, type FormEvent } from "react";
import { useAccount } from "@/state/AccountContext";
import { messageOf } from "@/api/http";
import ClinicLogo from "@/components/ClinicLogo";
import { ChevronRightIcon } from "@/components/icons";
import ToothPasswordInput from "@/components/ToothPasswordInput";
import ClinicFooter from "@/layout/ClinicFooter";

export default function Login({ onDemo }: { onDemo?: () => void }) {
  const { login } = useAccount();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (signingIn) return;
    if (!username.trim() || !password) {
      setError("Ingresa usuario y contraseña.");
      return;
    }
    setError(null);
    setSigningIn(true);
    try {
      await login(username, password);
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="login-layout">
      <div className="login-panel">
        <div className="login-brand">
          <ClinicLogo className="login-graphic" />
          <ClinicLogo className="login-logo" />
          <h1>García <span><b>&amp;</b> Osorio</span></h1>
          <p>Odontología especializada</p>
        </div>
        <div className="login-form">
          <h2>Iniciar sesión</h2>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Usuario
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                className="input w-full border-slate-300 bg-slate-50/50 py-2.5 text-sm font-medium focus:bg-white"
                placeholder="Nombre de usuario"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                }}
                autoComplete="username"
                maxLength={80}
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Contraseña
              </label>
              <ToothPasswordInput
                id="login-password"
                name="password"
                className="w-full border-slate-300 bg-slate-50/50 py-2.5 text-sm focus:bg-white"
                value={password}
                onValueChange={(value) => {
                  setPassword(value);
                  setError(null);
                }}
                autoComplete="current-password"
                maxLength={128}
              />
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={signingIn}
            >
              {signingIn ? "Iniciando sesión…" : "Iniciar sesión"}
              <ChevronRightIcon size={19} />
            </button>
          </form>
          {onDemo && (
            <button type="button" className="btn-ghost mt-3 justify-center" disabled={signingIn} onClick={onDemo}>
              Continuar en modo demostración
            </button>
          )}
        </div>
      </div>
      <ClinicFooter />
    </main>
  );
}
