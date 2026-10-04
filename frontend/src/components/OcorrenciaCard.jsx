import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';

export default function OcorrenciaCard({ o }) {
  const img = o.imagens?.[0]?.url;
  return (
    <Link to={`/ocorrencia/${o.id}`} className="card hover:shadow-md transition-shadow block" aria-label={`Ocorrência: ${o.titulo}. Status: ${o.status?.nome || 'Não informado'}`}>
      {img && (
        <img src={img} alt={`Ocorrência ${o.titulo}${o.categoria?.nome ? `, categoria ${o.categoria.nome}` : ''}${o.bairro?.nome ? `, bairro ${o.bairro.nome}` : ''}${o.endereco ? `, endereço ${o.endereco}` : ''}`} className="w-full h-40 object-cover rounded-lg mb-3" />
      )}
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900 text-sm line-clamp-2">{o.titulo}</h3>
        <StatusBadge nome={o.status?.nome} />
      </div>
      <p className="text-xs text-slate-500 mt-1">
        {o.categoria?.nome}
        {o.bairro && <> · {o.bairro.nome}</>}
      </p>
      <p className="text-xs text-slate-400 mt-1">
        {new Date(o.criado_em).toLocaleDateString('pt-BR')}
      </p>
    </Link>
  );
}
