export default function StatCard({ label, value, color = 'blue', icon, detail }) {
  const colors = {
    blue:   'bg-blue-50   text-blue-700',
    yellow: 'bg-amber-50 text-amber-700',
    red:    'bg-red-50    text-red-700',
    green:  'bg-emerald-50  text-emerald-700',
    gray:   'bg-slate-100   text-slate-600',
  };
  return (
    <article data-stat-card className="card flex items-center gap-4 hover:-translate-y-1">
      {icon && (
        <span aria-hidden="true" className={`text-2xl w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colors[color]}`}>
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <dl className="flex flex-col-reverse">
          <dt className="text-sm text-slate-600 dark:text-slate-300">{label}</dt>
          <dd className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value ?? 'Não disponível'}</dd>
        </dl>
        {detail && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>}
      </div>
    </article>
  );
}
