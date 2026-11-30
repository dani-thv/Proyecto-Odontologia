export function InstrumentIcon({ size = 20, strokeWidth = 1.7 }: { size?: number; strokeWidth?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
    <path d="m9 13-6 6a1.4 1.4 0 0 0 2 2l6-6"/><circle cx="14.5" cy="9.5" r="6"/>
    <path d="M12 8a3 3 0 0 1 2.5-1.5"/>
  </svg>;
}

const colors = [
  ["#dceffa", "#086594"], ["#fff1db", "#a95616"], ["#e4f6ee", "#217652"], ["#efe7fa", "#7349a3"],
];

export default function TreatmentArt({ id = "1" }: { id?: string }) {
  const index = Array.from(id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % colors.length, 0);
  const [backgroundColor, color] = colors[index]!;
  return <span aria-hidden="true" className="inline-grid size-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor, color }}>
    {index === 0 ? <InstrumentIcon size={24} /> : <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {index === 1 && <><path d="m8 12 4 4-5 5a2.8 2.8 0 0 1-4-4Z"/><path d="m10 14 8-8 2 1 1-3-3-1-1 2-9 8"/><path d="m6 17 1 1"/></>}
      {index === 2 && <><path d="M5 6h6v14H5zM8 3v3M3 20h10M8 20v2M11 9h7l3-2"/><path d="M5 10h3m-3 4h3"/></>}
      {index === 3 && <><path d="M4 20 15 9m-9 1v4m-2-2h4m9 2v6m-3-3h6"/><path d="m14 5 3-3 4 4-3 3z"/></>}
    </svg>}
  </span>;
}

export function TreatmentsHeaderArt() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 44 44" className="size-10 shrink-0">
      <path d="M5 18C7 8 17 4 27 7s14 11 11 20-12 14-22 11S3 28 5 18Z" fill="#DFF4F8" />
      <path d="M9 26 24 11l4 4-15 15-5 1Z" fill="#FFBD75" stroke="#985127" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m21 14 4 4M11 25l3 3" stroke="#985127" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="29" cy="14" r="7" fill="#B6E7F3" stroke="#226B87" strokeWidth="1.5" />
      <path d="M26 13a3 3 0 0 1 3-2" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M27 29c1.5 2 4.5 2 6 0" fill="none" stroke="#226B87" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="27" cy="25" r="1" fill="#226B87" /><circle cx="33" cy="25" r="1" fill="#226B87" />
      <path d="M36 5v6m-3-3h6" stroke="#EF8B39" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
