import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider }  from './contexts/AuthContext';
import Navbar            from './components/Navbar';
import ProtectedRoute    from './components/ProtectedRoute';

import Home              from './pages/Home';
import Login             from './pages/Login';
import Cadastro          from './pages/Cadastro';
import VerificarEmail    from './pages/VerificarEmail';
import EsqueciSenha      from './pages/EsqueciSenha';
import RedefinirSenha    from './pages/RedefinirSenha';
import Registrar         from './pages/Registrar';
import Mapa              from './pages/Mapa';
import Dashboard         from './pages/Dashboard';
import Admin             from './pages/Admin';
import Perfil            from './pages/Perfil';
import OcorrenciaDetalhe from './pages/OcorrenciaDetalhe';
import NotFound          from './pages/NotFound';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
          <Navbar />
          <main className="flex-1">
            <Routes>
              {/* Publicas */}
              <Route path="/"                  element={<Home />} />
              <Route path="/login"             element={<Login />} />
              <Route path="/cadastro"          element={<Cadastro />} />
              <Route path="/verificar-email"   element={<VerificarEmail />} />
              <Route path="/esqueci-senha"     element={<EsqueciSenha />} />
              <Route path="/redefinir-senha"   element={<RedefinirSenha />} />
              <Route path="/mapa"              element={<Mapa />} />
              <Route path="/dashboard"         element={<Dashboard />} />
              <Route path="/ocorrencia/:id"    element={<OcorrenciaDetalhe />} />

              {/* Requer login */}
              <Route path="/registrar" element={
                <ProtectedRoute><Registrar /></ProtectedRoute>
              } />
              <Route path="/perfil" element={
                <ProtectedRoute><Perfil /></ProtectedRoute>
              } />

              {/* Requer admin */}
              <Route path="/admin" element={
                <ProtectedRoute adminOnly><Admin /></ProtectedRoute>
              } />

              {/* 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <footer className="bg-gray-900 text-gray-400 text-center py-4 text-xs dark:bg-slate-950 dark:text-slate-400">
            © {new Date().getFullYear()} CidadeAtiva — Monitoramento colaborativo urbano
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
