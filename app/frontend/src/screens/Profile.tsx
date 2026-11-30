import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ApiError, messageOf } from "@/api/http";
import AccountAvatar from "@/components/AccountAvatar";
import Field from "@/components/Field";
import PersonAvatar from "@/components/PersonAvatar";
import ToothPasswordInput from "@/components/ToothPasswordInput";
import { useToast } from "@/components/Toast";
import { IdCardIcon, LockIcon, PencilIcon, UserIcon } from "@/components/icons";
import { useAccount } from "@/state/AccountContext";
import type { UserAccount } from "@/types";
import { formatCedula } from "@/utils/format";

const PHOTO_SIZE = 256;
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const PERSONAL_INPUT = "input min-h-11 rounded-lg! border-slate-300 pl-10!";
const PASSWORD_INPUT = "min-h-11 rounded-lg! border-slate-300";

async function preparePhoto(file: File): Promise<Blob> {
  if (file.size > MAX_FILE_BYTES) throw new Error("Elige una imagen de hasta 12 MB.");
  if (file.type && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Elige una foto JPG, PNG o WebP.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PHOTO_SIZE;
    const context = canvas.getContext("2d");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!context || !side) throw new Error("La foto no se pudo abrir.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!photo) throw new Error("La foto no se pudo preparar.");
    return photo;
  } catch {
    throw new Error("La foto no se pudo abrir. Elige otra imagen.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Profile({ account, demoMode }: { account: UserAccount; demoMode: boolean }) {
  const { updateProfile, changePassword, changePhoto } = useAccount();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState(account.username);
  const [name, setName] = useState(account.name);
  const [cedula, setCedula] = useState(() => formatCedula(account.cedula));
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState<"profile" | "password" | "photo" | null>(null);
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const disabled = demoMode || busy !== null;

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    const cleanUsername = username.trim();
    const cleanName = name.trim();
    const digits = cedula.replace(/\D/g, "");
    if (!/^[a-z0-9_.-]{3,40}$/i.test(cleanUsername)) {
      setProfileError("Escribe un usuario de 3 a 40 caracteres. Puedes usar letras, números, puntos y guiones.");
      return;
    }
    if (cleanName.length < 2) {
      setProfileError("Escribe tu nombre completo.");
      return;
    }
    if (digits && (digits.length < 6 || digits.length > 20)) {
      setProfileError("La cédula debe tener entre 6 y 20 dígitos.");
      return;
    }
    setProfileError("");
    setBusy("profile");
    try {
      await updateProfile({ username: cleanUsername, name: cleanName, cedula: digits });
      setUsername(cleanUsername);
      setName(cleanName);
      setCedula(formatCedula(digits));
      toast("Perfil actualizado");
    } catch (error) {
      setProfileError(error instanceof ApiError && error.errors
        ? Object.values(error.errors)[0] ?? error.message
        : messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    if (!currentPassword.trim() || newPassword.trim().length < 12) {
      setPasswordError("Escribe tu contraseña actual y una nueva de al menos 12 caracteres.");
      return;
    }
    if (newPassword !== confirmation) {
      setPasswordError("Las contraseñas nuevas deben coincidir.");
      return;
    }
    setPasswordError("");
    setBusy("password");
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      toast("Contraseña actualizada");
    } catch (error) {
      setPasswordError(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const savePhoto = async (file: File | null) => {
    if (disabled) return;
    setPhotoError("");
    setBusy("photo");
    try {
      await changePhoto(file ? await preparePhoto(file) : null);
      toast(file ? "Foto de perfil actualizada" : "Foto de perfil retirada");
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const selectPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void savePhoto(file);
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <section className="profile-reveal relative isolate mb-4 flex flex-wrap items-center gap-x-6 gap-y-5 overflow-hidden rounded-[20px] border-l-4 border-accent bg-clinic-deep px-4 py-5 text-white sm:px-7 sm:py-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 -z-10 size-64 rounded-full border-[24px] border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-28 -z-10 size-48 rounded-full border-[22px] border-accent/25" />
        <div className="relative shrink-0 rounded-full bg-white/20 p-1.5">
          <AccountAvatar account={account} size={80} />
          {account.photo && (
            <span aria-hidden="true" className="absolute -bottom-1 -left-1 rounded-full bg-white p-0.5">
              <PersonAvatar patientId={account.id} size={26} />
            </span>
          )}
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={selectPhoto} />
          <button
            type="button"
            aria-label={account.photo ? "Cambiar foto de perfil" : "Agregar foto de perfil"}
            title={account.photo ? "Cambiar foto de perfil" : "Agregar foto de perfil"}
            className="absolute -bottom-2 -right-2 grid size-11 cursor-pointer place-items-center rounded-full border-[3px] border-clinic-deep bg-[#ffbd76] text-clinic-deep shadow-sm motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-95 disabled:cursor-default disabled:opacity-50"
            disabled={disabled}
            onClick={() => fileInput.current?.click()}
          >
            <PencilIcon size={17} />
          </button>
        </div>
        <div className="min-w-0 flex-1 basis-36">
          <h2 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{account.name}</h2>
          <p className="mt-1 text-sm font-semibold text-[#c5e8f9]">{account.roleLabel}</p>
          {busy === "photo" ? (
            <p role="status" className="mt-1.5 text-xs text-white">Guardando foto…</p>
          ) : account.photo && !demoMode && (
            <button type="button" disabled={disabled} onClick={() => void savePhoto(null)} className="mt-1.5 min-h-8 cursor-pointer text-xs font-semibold text-[#c5e8f9] underline underline-offset-4 disabled:opacity-50">
              Quitar foto
            </button>
          )}
        </div>
      </section>
      {photoError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{photoError}</p>}
      {demoMode && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Inicia sesión con el servidor para editar tu cuenta.</p>}
      <div className="grid gap-4 min-[1100px]:grid-cols-2">
        <form className="profile-reveal profile-panel card card-shadow flex min-w-0 flex-col gap-4 bg-white p-4 sm:p-6" onSubmit={saveProfile} noValidate>
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><IdCardIcon size={21} /></span>
            <h2 className="text-lg font-bold text-navy">Datos personales</h2>
          </div>
          {profileError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{profileError}</p>}
          <Field label="Nombre de usuario" prefix={<span className="ml-1 text-sm font-bold text-brand">@</span>}>
            <input className={PERSONAL_INPUT} value={username} autoComplete="username" maxLength={40} disabled={disabled} onChange={(e) => setUsername(e.target.value)} />
          </Field>
          <Field label="Nombre completo" prefix={<UserIcon className="ml-1 text-brand" size={17} />}>
            <input className={PERSONAL_INPUT} value={name} autoComplete="name" maxLength={120} disabled={disabled} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Cédula" prefix={<IdCardIcon className="ml-1 text-brand" size={17} />}>
            <input className={PERSONAL_INPUT} value={cedula} inputMode="numeric" maxLength={30} disabled={disabled} onChange={(e) => setCedula(e.target.value.replace(/[^\d.]/g, ""))} />
          </Field>
          <button className="btn-orange mt-auto min-h-11 justify-center self-stretch disabled:opacity-50 sm:self-start" type="submit" disabled={disabled}>{busy === "profile" ? "Guardando…" : "Guardar perfil"}</button>
        </form>

        <form className="profile-reveal profile-panel card card-shadow flex min-w-0 flex-col gap-4 bg-white p-4 sm:p-6" onSubmit={savePassword} noValidate>
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-800"><LockIcon size={21} /></span>
            <h2 className="text-lg font-bold text-navy">Cambiar contraseña</h2>
          </div>
          {passwordError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{passwordError}</p>}
          <Field label="Contraseña actual">
            <ToothPasswordInput className={PASSWORD_INPUT} name="currentPassword" autoComplete="current-password" maxLength={128} value={currentPassword} disabled={disabled} onValueChange={setCurrentPassword} />
          </Field>
          <Field label="Nueva contraseña" hint="Usa al menos 12 caracteres.">
            <ToothPasswordInput className={PASSWORD_INPUT} name="newPassword" autoComplete="new-password" maxLength={128} value={newPassword} disabled={disabled} onValueChange={setNewPassword} />
          </Field>
          <Field label="Confirmar nueva contraseña">
            <ToothPasswordInput className={PASSWORD_INPUT} name="confirmPassword" autoComplete="new-password" maxLength={128} value={confirmation} disabled={disabled} onValueChange={setConfirmation} />
          </Field>
          <button className="btn-orange mt-auto min-h-11 justify-center self-stretch disabled:opacity-50 sm:self-start" type="submit" disabled={disabled}>{busy === "password" ? "Guardando…" : "Cambiar contraseña"}</button>
        </form>
      </div>
    </div>
  );
}
