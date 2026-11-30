export default function ClinicLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="49" fill="#fff" />
      <circle cx="50" cy="50" r="46" fill="#006DAE" />
      <path fill="#F47700" d="M50 4a46 46 0 0 1 27 83L65 75 30 70 29 58 48 46Z" />
      <path fill="#fff" d="M49 4c16 0 27 11 27 25S65 55 49 55c-5 0-10-1-14 1-4 2-6 5-5 8 0 5 7 7 17 7l13-1c14 0 21 5 20 15l-8 6c1-9-4-11-13-11H43c-16 0-23-5-23-14 0-7 5-13 14-15-8-5-13-13-13-22C21 15 32 4 49 4Z" />
      <ellipse cx="49" cy="29" rx="14" ry="20" fill="#24A8D1" />
    </svg>
  );
}
