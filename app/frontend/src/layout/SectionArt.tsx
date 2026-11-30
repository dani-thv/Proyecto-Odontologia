import type { ReactNode } from "react";

function Illustration({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 44 44" className="size-10 shrink-0">
      {children}
    </svg>
  );
}

export function HomeArt() {
  return (
    <Illustration>
      <path d="M6 22C6 12 14 5 24 6s16 7 15 18-8 15-17 15S6 32 6 22Z" fill="#FFF1D4" />
      <path d="M11 21 22 12l10 9v12a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2Z" fill="#FFBF67" stroke="#9B4B24" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m8 22 11.7-10.8a3.2 3.2 0 0 1 4.4 0L35 21" fill="none" stroke="#BA5228" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M18 35v-7a4 4 0 0 1 8 0v7" fill="#FFF9EB" stroke="#9B4B24" strokeWidth="1.5" />
      <path d="M32 7v7m-3.5-3.5h7" stroke="#F18A18" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9" cy="11" r="1.5" fill="#ED9660" />
    </Illustration>
  );
}

export function AgendaArt() {
  return (
    <Illustration>
      <path d="M6 12C10 5 22 3 31 8s12 13 8 22-15 12-24 7S2 21 6 12Z" fill="#DBF2FE" />
      <g transform="rotate(-8 22 22)" stroke="#216485" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="10" y="10" width="25" height="25" rx="6" fill="#FCFEFF" />
        <path d="M10 20v-4a6 6 0 0 1 6-6h13a6 6 0 0 1 6 6v4Z" fill="#64C6ED" />
        <path d="M17 8v6m11-6v6" stroke="#F17C56" strokeWidth="2.6" />
        <path d="M19 28c1.8 2.8 5.2 2.8 7 0" fill="none" />
        <circle cx="18" cy="24" r="1" fill="#216485" stroke="none" />
        <circle cx="27" cy="24" r="1" fill="#216485" stroke="none" />
      </g>
      <path d="M37 7v6m-3-3h6" stroke="#F17C56" strokeWidth="1.6" strokeLinecap="round" />
    </Illustration>
  );
}

export function PatientsArt() {
  return (
    <Illustration>
      <path d="M5 16C7 7 17 4 27 6s15 11 13 20-13 15-23 12S3 25 5 16Z" fill="#EFE5FF" />
      <path d="M24 17c4-4 10-4 13 .5 2.4 3.5 1.6 9.5-2.2 12.3-3 2.1-7.5 2.4-11.3-.7-4-3.1-3.6-8.8.5-12.1Z" fill="#93E5CC" stroke="#267666" strokeWidth="1.5" />
      <path d="M32 25c.8 1 2 1 2.8 0" fill="none" stroke="#267666" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="34" cy="21" r="1.1" fill="#267666" />
      <path d="M10 12c3.1-1 4.6 1.1 7 1.1s3.9-2.1 7-1.1c3.4 1 3.8 4.7 2.7 8.8l-2.1 9.7c-.7 3.1-3.2 3.4-4.2.4l-1.5-3.6c-.6-1.5-3.2-1.5-3.8 0l-1.5 3.6c-1 3-3.5 2.7-4.2-.4l-2.1-9.7C6.2 16.7 6.6 13 10 12Z" fill="#D5ABFF" stroke="#68439D" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="13" cy="19" r="1.25" fill="#563380" />
      <circle cx="21" cy="19" r="1.25" fill="#563380" />
      <path d="M14 22.5h6c-.4 3.2-5.6 3.2-6 0Z" fill="white" stroke="#563380" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M32 6v6m-3-3h6" stroke="#B273E9" strokeWidth="1.6" strokeLinecap="round" />
    </Illustration>
  );
}

export function PaymentsArt() {
  return (
    <Illustration>
      <path d="M6 16c2-8 11-11 20-10s15 8 14 18-10 15-19 14S4 26 6 16Z" fill="#DDF7E7" />
      <path d="m11 20 18-5a4 4 0 0 1 5 3l1 5" fill="#62C8A9" stroke="#216C5A" strokeWidth="1.5" />
      <circle cx="21" cy="13" r="7" fill="#FFD469" stroke="#A76820" strokeWidth="1.5" />
      <path d="M23 10.7h-2.5a1.3 1.3 0 0 0 0 2.6h1a1.3 1.3 0 0 1 0 2.6H19m2-6.2v7.2" fill="none" stroke="#8F581D" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="8" y="19" width="28" height="16" rx="5" fill="#85D9BA" stroke="#216C5A" strokeWidth="1.5" />
      <path d="M32 23h4v8h-4a4 4 0 0 1 0-8Z" fill="#E3FBF0" stroke="#216C5A" strokeWidth="1.5" />
      <circle cx="32" cy="27" r="1" fill="#216C5A" />
      <circle cx="14" cy="25" r="1.1" fill="#216C5A" />
      <circle cx="22" cy="25" r="1.1" fill="#216C5A" />
      <path d="M15.5 28c1.3 2.3 3.7 2.3 5 0M35 7v6m-3-3h6" fill="none" stroke="#216C5A" strokeWidth="1.4" strokeLinecap="round" />
    </Illustration>
  );
}

export function ProfileArt() {
  return (
    <Illustration>
      <path d="M7 11C12 4 22 3 31 7s12 14 8 23-13 12-23 7S2 20 7 11Z" fill="#FFE9D8" />
      <rect x="10" y="9" width="24" height="27" rx="7" transform="rotate(-8 22 22)" fill="#E1F6FA" stroke="#22627C" strokeWidth="1.6" />
      <path d="M24.5 15.5c-1.6 0-2.4.9-3.7.9s-2.1-.9-3.7-.9c-2.2 0-3.2 1.9-2.5 4.6l1.3 5.5c.4 1.8 2.1 2 2.7.3l.9-2.1a1.5 1.5 0 0 1 2.6 0l.9 2.1c.6 1.7 2.3 1.5 2.7-.3l1.3-5.5c.7-2.7-.3-4.6-2.5-4.6Z" fill="white" stroke="#22627C" strokeWidth="1.35" />
      <path d="M18 19h.1m5.4 0h.1m-4.3 2.6c.8.9 2.1.9 2.9 0" fill="none" stroke="#22627C" strokeWidth="1.4" strokeLinecap="round" />
      <path d="m25 35 1.2-4.5 7.3-7.2a2.3 2.3 0 0 1 3.2 3.2L29.5 34Z" fill="#FFBC71" stroke="#9F502D" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m31.8 25 3.2 3.2M34 8v6m-3-3h6" stroke="#9F502D" strokeWidth="1.4" strokeLinecap="round" />
    </Illustration>
  );
}
