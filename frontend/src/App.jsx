import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider }  from './contexts/AuthContext';
import Navbar            from './components/Navbar';
import ProtectedRoute    from './components/ProtectedRoute';
import Footer            from './components/Footer';
import AccessibilityPanel from './components/AccessibilityPanel';

import Home              from './pages/Home';
import Login             from './pages/Login';
import Cadastro          from './pages/Cadastro';
import VerificarEmail    from './pages/VerificarEmail';
import EsqueciSenha      from './pages/EsqueciSenha';
import RedefinirSenha    from './pages/RedefinirSenha';
import Perfil            from './pages/Perfil';
import NotFound          from './pages/NotFound';

// Páginas com mapas, gráficos ou exportações são baixadas apenas quando acessadas.
const Registrar = lazy(() => import('./pages/Registrar'));
const Mapa = lazy(() => import('./pages/Mapa'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const PublicDashboard = lazy(() => import('./pages/PublicDashboard'));
const Admin = lazy(() => import('./pages/Admin'));
const OcorrenciaDetalhe = lazy(() => import('./pages/OcorrenciaDetalhe'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
          <a className="skip-link" href="#main-content">Pular para o conteúdo principal</a>
          <header>
            <Navbar />
          </header>
          <AccessibilityPanel />
          <main id="main-content" className="flex-1" tabIndex="-1">
            <Suspense fallback={<div role="status" aria-live="polite" className="mx-auto max-w-7xl px-4 py-12 text-center text-slate-600">Carregando página…</div>}>
              <Routes>
                {/* Publicas */}
                <Route path="/"                  element={<Home />} />
                <Route path="/login"             element={<Login />} />
                <Route path="/cadastro"          element={<Cadastro />} />
                <Route path="/verificar-email"   element={<VerificarEmail />} />
                <Route path="/esqueci-senha"     element={<EsqueciSenha />} />
                <Route path="/redefinir-senha"   element={<RedefinirSenha />} />
                <Route path="/mapa"              element={<Mapa />} />
                <Route path="/dashboard"         element={
                  <ProtectedRoute adminOnly><Dashboard /></ProtectedRoute>
                } />
                <Route path="/transparencia"     element={<PublicDashboard />} />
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
            </Suspense>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
