import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { firebaseAuth, firebaseConfigurado, urlContinuacaoVerificacao } from '../services/firebase';
import { reload, sendEmailVerification, signInWithEmailAndPassword } from 'firebase/auth';

export default function Login() {
  const nav      = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const from     = location.state?.from?.pathname ?? '/';

  const [form,    setForm]    = useState({ email: '', senha: '' });
  const [erro,    setErro]    = useState('');
  const [loading, setLoading] = useState(false);
  const [usuarioNaoVerificado, setUsuarioNaoVerificado] = useState(null);
  const [reenvioOk, setReenvioOk] = useState(false);
  const [erroReenvio, setErroReenvio] = useState('');
  const [reenviando, setReenviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErro('');
    setUsuarioNaoVerificado(null);
    setLoading(true);
    try {
      if (!firebaseAuth) throw new Error('O Firebase Authentication nao esta configurado.');
      const credencial = await signInWithEmailAndPassword(firebaseAuth, form.email.trim(), form.senha);
      await reload(credencial.user);

      if (!credencial.user.emailVerified) {
        setUsuarioNaoVerificado(credencial.user);
        setErro('');
        return;
      }

      const idToken = await credencial.user.getIdToken(true);
      let resposta;
      try {
        resposta = await api.post('/auth/login', { idToken });
      } catch (err) {
        if (err.response?.data?.codigo !== 'CADASTRO_PENDENTE') throw err;
        resposta = await api.post('/auth/registro', {
          idToken,
          nome: credencial.user.displayName || form.email.split('@')[0],
        });
      }
      const { data } = resposta;
      login(data.token, data.usuario);
      nav(['admin', 'super_admin'].includes(data.usuario.papel) ? '/admin' : from, { replace: true });
    } catch (err) {
      const resposta = err.response?.data;
      const mensagens = {
        'auth/invalid-credential': 'E-mail ou senha incorretos.',
        'auth/user-not-found': 'E-mail ou senha incorretos.',
        'auth/wrong-password': 'E-mail ou senha incorretos.',
        'auth/invalid-email': 'Informe um endereco de e-mail valido.',
        'auth/user-disabled': 'Esta conta foi desativada.',
        'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
        'auth/network-request-failed': 'Falha de conexao. Verifique sua internet e tente novamente.',
        'auth/operation-not-allowed': 'O login por e-mail e senha nao esta habilitado no Firebase.',
      };
      setErro(resposta?.erro || mensagens[err.code] || err.message || 'Erro ao entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const reenviarVerificacao = async () => {
    setErroReenvio('');
    setReenvioOk(false);
    setReenviando(true);
    try {
      if (!usuarioNaoVerificado) return;
      await sendEmailVerification(usuarioNaoVerificado, {
        url: urlContinuacaoVerificacao(usuarioNaoVerificado.email),
      });
      setReenvioOk(true);
    } catch (err) {
      const mensagens = {
        'auth/too-many-requests': 'Muitas tentativas. Aguarde antes de solicitar outro link.',
        'auth/network-request-failed': 'Falha de conexao. Verifique sua internet e tente novamente.',
      };
      setErroReenvio(mensagens[err.code] || err.message || 'Nao foi possivel reenviar o link.');
    } finally {
      setReenviando(false);
    }
  };

  const loginComGoogle = async (idToken) => {
    const { data } = await api.post('/auth/google', { idToken });
    login(data.token, data.usuario);
    nav(['admin', 'super_admin'].includes(data.usuario.papel) ? '/admin' : from, { replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-64px)] grid lg:grid-cols-2 bg-slate-100 dark:bg-[#0b1730]">
      <aside className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-[#244a9a] via-[#2e5bbe] to-[#5b82d6] dark:from-[#1d3f85] dark:via-[#2e5bbe] dark:to-[#6b91e0] p-12 text-white items-center">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10" /><div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-blue-300/15" />
        <div className="relative max-w-md"><div className="flex items-center gap-3 text-2xl font-bold"><img src="/logo.png" alt="" className="h-10 w-10 rounded-lg object-contain" /><img src="/logoCityOn.png" alt="CityOn" className="h-24 w-24 rounded-lg object-contain" /></div>
        <h1 className="mt-12 text-3xl xl:text-4xl font-display font-bold leading-tight">Sua cidade começa com a sua voz.</h1><p className="mt-5 text-lg leading-8 text-blue-100">Acompanhe melhorias e ajude a transformar os espaços que fazem parte da sua rotina.</p><i className="fa-solid fa-map-location-dot mt-12 block text-7xl text-white/80 animate-float" /></div>
      </aside>
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-md animate-fade-up">
      <div className="card border-slate-200 dark:border-slate-700 p-6 sm:p-8">

          {/* Logo */}
          <div className="text-center mb-6">
            <i className="fa-solid fa-city text-brand text-3xl lg:hidden" />
            <h1 className="text-3xl font-bold text-slate-900 mt-2">Que bom ver você</h1>
            <p className="text-sm text-slate-500">Acesse sua conta CityOn</p>
          </div>

          {/* Erro generico */}
          {erro && (
            <div id="login-error" role="alert" aria-live="assertive" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">
              {erro}
            </div>
          )}

          {!firebaseConfigurado && (
            <div role="alert" className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-xl mb-4">
              O Firebase Authentication ainda nao foi configurado. O login por e-mail esta indisponivel.
            </div>
          )}

          {/* E-mail nao verificado */}
          {usuarioNaoVerificado && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4" role="status" aria-live="polite">
              <p className="text-sm font-semibold text-amber-800 mb-1 flex items-center gap-2">
                <i className="fa-solid fa-envelope-circle-exclamation" /> E-mail não verificado
              </p>
              <p className="text-sm text-amber-700 mb-3">
                Confirme {usuarioNaoVerificado.email} para ativar sua conta. Verifique sua caixa de entrada.
              </p>
              {reenvioOk ? (
                <p className="text-sm text-emerald-700 font-medium flex items-center gap-2">
                  <i className="fa-solid fa-circle-check" /> Novo e-mail enviado! Verifique sua caixa de entrada.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={reenviarVerificacao}
                  disabled={reenviando}
                  className="text-sm font-medium text-amber-800 underline hover:no-underline"
                >
                  {reenviando ? 'Enviando link...' : 'Reenviar e-mail de verificação'}
                </button>
              )}
              {erroReenvio && <p className="mt-2 text-sm text-red-700" role="alert">{erroReenvio}</p>}
            </div>
          )}

          {firebaseConfigurado && (
            <>
              <GoogleAuthButton onAuthenticated={loginComGoogle} />
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200 dark:before:bg-slate-700 dark:after:bg-slate-700">ou entre com e-mail</div>
            </>
          )}

          <form onSubmit={submit} className="space-y-4" aria-busy={loading}>
            <div>
              <label className="label" htmlFor="login-email">E-mail</label>
              <div className="relative"><i className="fa-solid fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" /><input
                className="input pl-11"
                type="email"
                id="login-email"
                name="email"
                value={form.email}
                onChange={handle}
                required
                autoComplete="email"
                placeholder="seu@email.com"
              /></div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="label mb-0" htmlFor="login-password">Senha</label>
                <Link
                  to="/esqueci-senha"
                  className="text-xs text-brand hover:underline"
                >
                  Esqueceu a senha?
                </Link>
              </div>
              <div className="relative"><i className="fa-solid fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" /><input
                className="input pl-11 pr-12"
                type={mostrarSenha ? 'text' : 'password'}
                id="login-password"
                name="senha"
                value={form.senha}
                onChange={handle}
                required
                autoComplete="current-password"
                placeholder="••••••••"
              /><button type="button" onClick={() => setMostrarSenha(p => !p)} aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={mostrarSenha} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-brand text-lg"><i aria-hidden="true" className={`fa-solid ${mostrarSenha ? 'fa-eye-slash' : 'fa-eye'}`} /></button></div>
            </div>
            <button className="btn-primary w-full py-2.5" disabled={!firebaseConfigurado || loading}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                  </svg>
                  Entrando...
                </span>
              ) : 'Entrar'}
            </button>
          </form>

          <p className="text-sm text-center text-slate-500 mt-5">
            Não tem conta?{' '}
            <Link to="/cadastro" className="text-brand font-medium hover:underline">
              Criar conta grátis
            </Link>
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
