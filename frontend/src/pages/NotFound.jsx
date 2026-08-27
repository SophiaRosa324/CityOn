import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mb-5">
        <i className="fa-solid fa-map-location-dot text-brand text-3xl" />
      </div>
      <h1 className="text-4xl font-extrabold text-slate-900 mb-2">404</h1>
      <p className="text-slate-500 mb-8 max-w-xs">
        Essa página não existe ou foi removida.
      </p>
      <Link to="/" className="btn-primary px-8 py-3">Voltar ao início</Link>
    </div>
  );
}
