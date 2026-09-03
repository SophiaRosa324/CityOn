export default function StatCard({ label, value, color = 'blue', icon }) {
  const colors = {
    blue:   'bg-blue-50   text-blue-700',
    yellow: 'bg-amber-50 text-amber-700',
    red:    'bg-red-50    text-red-700',
    green:  'bg-emerald-50  text-emerald-700',
    gray:   'bg-slate-100   text-slate-600',
  };
  return (
    <div className="card flex items-center gap-4 hover:-translate-y-1">
      {icon && (
        <span className={`text-2xl w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colors[color]}`}>
          {icon}
        </span>
      )}
      <div>
        <p className="text-2xl font-bold text-slate-900 tracking-tight">{value ?? '—'}</p>
        <p className="text-sm text-slate-500">{label}</p>
      </div>
    </div>
  );
}
