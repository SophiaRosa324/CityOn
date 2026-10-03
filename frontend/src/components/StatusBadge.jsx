// Aceita tanto "Em Análise" (com acento) quanto "Em Analise" (sem acento)
const MAP = {
  'Pendente':      { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' },
  'Urgente':       { bg: 'bg-red-100',    text: 'text-red-800',    dot: 'bg-red-500'    },
  'Em Analise':    { bg: 'bg-blue-100',   text: 'text-blue-800',   dot: 'bg-blue-500'   },
  'Em Análise':    { bg: 'bg-blue-100',   text: 'text-blue-800',   dot: 'bg-blue-500'   },
  'Resolvido':     { bg: 'bg-green-100',  text: 'text-green-800',  dot: 'bg-green-500'  },
};

export default function StatusBadge({ nome }) {
  const s = MAP[nome] ?? { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ring-black/5 ${s.bg} ${s.text}`} aria-label={`Status: ${nome || 'Não informado'}`}>
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {nome || 'Não informado'}
    </span>
  );
}
