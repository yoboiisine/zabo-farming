interface StatusCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  active?: boolean;
}

export default function StatusCard({ label, value, icon, active }: StatusCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`p-1.5 rounded-lg ${active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
          {icon}
        </div>
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</span>
      </div>
      <p className={`text-sm font-semibold ${active ? 'text-slate-800' : 'text-slate-600'}`}>
        {value}
      </p>
    </div>
  );
}
