interface StatusCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  active?: boolean;
}

export default function StatusCard({ label, value, icon, active }: StatusCardProps) {
  return (
    <div className="tile p-3.5">
      {/* A phone tile is ~130px wide, too narrow for this icon and label on one
          row ("Last updated" wrapped to two lines and stretched the row), so
          they stack until the four-across layout starts at 640px. */}
      <div className="mb-2 flex flex-col items-start gap-1.5 sm:mb-2.5 sm:flex-row sm:items-center sm:gap-2.5">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100/80 text-slate-400'
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0 text-[11px] font-medium text-slate-500">{label}</span>
      </div>
      <p className={`text-sm font-semibold leading-tight tabular-nums ${active ? 'text-slate-800' : 'text-slate-600'}`}>
        {value}
      </p>
    </div>
  );
}
