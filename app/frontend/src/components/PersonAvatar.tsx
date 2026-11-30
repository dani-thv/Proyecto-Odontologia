const MASCOTS = [
  {
    bg: "#DFF1FF", body: "#F4FCFF", ink: "#28659A",
    outline: "M12 5c2.4 0 3.2 1.5 5 1.5S19.6 5 22 5c4 0 6 3 5 7.7l-2 10.6c-.8 4.7-4 5.3-5.3 1.1l-.7-2.1c-.7-2-3.3-2-4 0l-.7 2.1C13 28.6 9.8 28 9 23.3L7 12.7C6 8 8 5 12 5Z",
  },
  {
    bg: "#FFE9D9", body: "#FFC28B", ink: "#913A29",
    outline: "M6 12 7 5l6 4a13 13 0 0 1 8 0l6-4 1 7c3.9 4.5 2 11-2 13-4 2-14 2-18 0-4-2-5.9-8.5-2-13Z",
  },
  {
    bg: "#DFF5EA", body: "#92DAB8", ink: "#1C6954",
    outline: "M9 8c2-4 5-4 8-2 3-2 6-2 8 2 4 1 6 4 5 9-.5 6-5 10-13 10S4.5 23 4 17c-1-5 1-8 5-9Z",
  },
  {
    bg: "#EFE8FF", body: "#DAC7F8", ink: "#684690",
    outline: "M17 4c6 0 11 5 11 11v9c0 2.5-2 3-3.7 1.2l-.9-1c-.9-1-2.2-1-3.1 0l-1.1 1.3c-1.1 1.3-3.3 1.3-4.4 0l-1.1-1.3c-.9-1-2.2-1-3.1 0l-.9 1C8 27 6 26.5 6 24v-9C6 9 11 4 17 4Z",
  },
  {
    bg: "#FCE5EB", body: "#F5ABC3", ink: "#8E3D60",
    outline: "M9 8C8 4 12 3 14 7a15 15 0 0 1 6 0c2-4 6-3 5 1 4 2 6 5 5 10s-5 8-13 8-12-3-13-8 1-8 5-10Z",
  },
  {
    bg: "#FFF3CB", body: "#F5D879", ink: "#77501D",
    outline: "M17 4c2 0 3.4 4.7 5.3 5.7 2 1 6.5.5 7.2 2.7.7 2.1-3 4.6-3.5 6.6-.6 2 .9 6.6-1 7.8-1.9 1.2-5.8-2.2-8-2.2s-6.1 3.4-8 2.2c-1.9-1.2-.4-5.8-1-7.8-.5-2-4.2-4.5-3.5-6.6.7-2.2 5.2-1.7 7.2-2.7C13.6 8.7 15 4 17 4Z",
  },
] as const;

export default function PersonAvatar({ patientId, size = 34 }: { patientId: string; size?: number }) {
  // Use the ID so the same patient keeps their mascot across screens and reloads.
  let hash = 0;
  for (const character of patientId) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
  }
  const mascot = MASCOTS[(hash >>> 0) % MASCOTS.length]!;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 34 34"
      className="shrink-0"
    >
      <circle cx="17" cy="17" r="17" fill={mascot.bg} />
      <path d={mascot.outline} fill={mascot.body} stroke={mascot.ink} strokeWidth="1.25" strokeLinejoin="round" />
      <circle cx="12.6" cy="13.8" r="1.35" fill={mascot.ink} />
      <circle cx="21.4" cy="13.8" r="1.35" fill={mascot.ink} />
      <path d="M12.4 17.6h9.2a4.6 4.6 0 0 1-9.2 0Z" fill={mascot.ink} stroke={mascot.ink} strokeLinejoin="round" />
      <path d="M14 17.6h6v1.5a.9.9 0 0 1-.9.9h-4.2a.9.9 0 0 1-.9-.9z" fill="white" />
    </svg>
  );
}
