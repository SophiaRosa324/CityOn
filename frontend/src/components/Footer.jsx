import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Footer() {
  const { isAdmin } = useAuth();

  return <footer className="bg-slate-950 text-slate-300">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 grid gap-6 md:grid-cols-[1.4fr_1fr_1fr]"><div>
      <div className="flex items-center gap-2 text-white font-bold text-xl">
        <img src="/logoCityOn.png" alt="CityOn" className="h-24 w-24 rounded-lg object-contain" /></div>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Monitoramento urbano colaborativo para uma cidade mais atenta, transparente e participativa.</p></div><div><h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-white">Navegue</h2>
        <nav aria-label="Navegação do rodapé" className="mt-2 flex flex-col gap-1.5 text-sm"><Link to="/mapa" className="hover:text-white">Mapa de ocorrências</Link><Link to="/transparencia" className="hover:text-white">Indicadores da cidade</Link>{isAdmin && <Link to="/dashboard" className="hover:text-white">Dashboard administrativo</Link>}<Link to="/cadastro" className="hover:text-white">Criar conta</Link></nav></div><div><h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-white">Contato</h2>
        <div className="mt-2 space-y-1.5 text-sm text-slate-400"><p><i aria-hidden="true" className="fa-solid fa-envelope w-6 text-blue-300" />cityon.br@gmail.com</p><p><i aria-hidden="true" className="fa-solid fa-location-dot w-6 text-blue-300" />Sorocaba SP, Brasil</p><div className="flex gap-4 pt-1 text-xl"><a href="https://www.instagram.com/cityon.br" aria-label="Instagram" className="hover:text-white"><i aria-hidden="true" className="fa-brands fa-instagram" /></a><a href="#" aria-label="GitHub" className="hover:text-white"><i aria-hidden="true" className="fa-brands fa-github" /></a></div></div></div></div><div className="border-t border-slate-800"><div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 text-xs text-slate-500">© {new Date().getFullYear()} CityOn. Todos os direitos reservados.</div></div></footer>;
}
