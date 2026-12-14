interface StatusCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  active?: boolean;
}

export default function StatusCard({ label, value, icon, active }: StatusCardProps) {
  return (
    <div className="tile p-3.5">
      <div className="mb-2.5 flex items-center gap-2.5">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100/80 text-slate-400'
          }`}
        >
          {icon}
        </span>
        <span className="text-[11px] font-medium text-slate-500">{label}</span>
      </div>
      <p className={`text-sm font-semibold leading-tight tabular-nums ${active ? 'text-slate-800' : 'text-slate-600'}`}>
        {value}
      </p>
    </div>
  );
}
