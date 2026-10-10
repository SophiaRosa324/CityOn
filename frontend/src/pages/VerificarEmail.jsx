import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { applyActionCode, onAuthStateChanged, reload, sendEmailVerification, signInWithEmailAndPassword } from 'firebase/auth';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { firebaseAuth, firebaseConfigurado, urlContinuacaoVerificacao } from '../services/firebase';

function mensagemDeErroFirebase(error) {
  if (error.code === 'auth/expired-action-code') return 'Este link expirou. Entre e solicite um novo link de confirmacao.';
  if (error.code === 'auth/invalid-action-code') return 'Este link e invalido ou ja foi utilizado. Entre para atualizar o estado da conta.';
  if (error.code === 'auth/user-disabled') return 'Esta conta foi desativada.';
  if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') return 'E-mail ou senha incorretos.';
  if (error.code === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  if (error.code === 'auth/network-request-failed') return 'Falha de conexao. Verifique sua internet e tente novamente.';
  return error.message || 'Nao foi possivel confirmar o e-mail.';
}

export default function VerificarEmail() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { login } = useAuth();
  const emailLink = params.get('email')?.trim().toLowerCase() || '';
  const actionCode = params.get('oobCode');
  const [authReady, setAuthReady] = useState(false);
  const [usuarioFirebase, setUsuarioFirebase] = useState(null);
  const [estado, setEstado] = useState('verificando');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ email: emailLink, senha: '' });
  const [loading, setLoading] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [reenvioOk, setReenvioOk] = useState(false);

  useEffect(() => {
    if (!firebaseAuth) {
      setEstado('erro');
      setMsg('A confirmacao de e-mail nao esta configurada no Firebase.');
      return undefined;
    }

    return onAuthStateChanged(firebaseAuth, (user) => {
      setUsuarioFirebase(user);
      setAuthReady(true);
    });
  }, []);

  const concluirCadastro = async (user) => {
    await reload(user);
    if (!user.emailVerified) {
      setUsuarioFirebase(user);
      setEstado('nao-verificado');
      setMsg('O Firebase ainda nao confirmou este endereco. Abra o link recebido ou solicite um novo.');
      return;
    }

    const idToken = await user.getIdToken(true);
    const { data } = await api.post('/auth/registro', {
      idToken,
      nome: user.displayName || user.email.split('@')[0],
    });
    login(data.token, data.usuario);
    nav(['admin', 'super_admin'].includes(data.usuario.papel) ? '/admin' : '/', { replace: true });
  };

  useEffect(() => {
    if (!firebaseAuth || !authReady) return undefined;
    let cancelled = false;

    const verificar = async () => {
      setEstado('verificando');
      let erroAcao = null;
      if (actionCode) {
        try {
          await applyActionCode(firebaseAuth, actionCode);
        } catch (error) {
          erroAcao = error;
        }
      }

      const user = firebaseAuth.currentUser || usuarioFirebase;
      if (user && (!emailLink || user.email?.toLowerCase() === emailLink)) {
        try {
          await concluirCadastro(user);
        } catch (error) {
          if (!cancelled) {
            setEstado('erro');
            setMsg(error.response?.data?.erro || mensagemDeErroFirebase(error));
          }
        }
        return;
      }

      if (cancelled) return;
      setEstado('entrar');
      if (erroAcao) setMsg(mensagemDeErroFirebase(erroAcao));
      else if (user && emailLink) setMsg('A conta aberta neste navegador e diferente do endereco confirmado. Entre com a conta correta.');
      else if (actionCode) setMsg('Link processado. Entre com o endereco confirmado para concluir o cadastro.');
      else setMsg('Entre com o e-mail e a senha da conta para confirmar a verificacao com o Firebase.');
    };

    verificar();
    return () => { cancelled = true; };
  }, [authReady, usuarioFirebase, emailLink, actionCode]);

  const entrarEConcluir = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      if (!firebaseAuth) throw new Error('Firebase ainda nao foi configurado.');
      const { user } = await signInWithEmailAndPassword(firebaseAuth, form.email.trim(), form.senha);
      await reload(user);
      if (emailLink && user.email?.toLowerCase() !== emailLink) {
        setUsuarioFirebase(user);
        setEstado('entrar');
        setMsg('Entre usando o mesmo endereco de e-mail que recebeu o link de confirmacao.');
        return;
      }
      await concluirCadastro(user);
    } catch (error) {
      setEstado('erro');
      setMsg(error.response?.data?.erro || mensagemDeErroFirebase(error));
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        setEstado('entrar');
      }
    } finally {
      setLoading(false);
    }
  };

  const reenviarVerificacao = async () => {
    setReenvioOk(false);
    setMsg('');
    setReenviando(true);
    try {
      if (!usuarioFirebase) throw new Error('Entre com sua conta para solicitar um novo link.');
      await sendEmailVerification(usuarioFirebase, {
        url: urlContinuacaoVerificacao(usuarioFirebase.email),
      });
      setReenvioOk(true);
    } catch (error) {
      setMsg(mensagemDeErroFirebase(error));
    } finally {
      setReenviando(false);
    }
  };

  if (estado === 'verificando') {
    return (
      <div role="status" aria-live="polite" className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <i aria-hidden="true" className="fa-solid fa-circle-notch fa-spin text-brand text-4xl mb-4" />
          <p className="text-slate-600">Confirmando o estado do e-mail no Firebase...</p>
        </div>
      </div>
    );
  }

  if (estado === 'entrar' || estado === 'nao-verificado') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="card w-full max-w-md">
          <h1 className="text-xl font-bold text-slate-900 mb-2">Confirme seu e-mail</h1>
          <p className="text-slate-600 text-sm mb-5">
            {msg || 'Entre com a conta cujo endereco de e-mail foi confirmado para validar o estado atualizado no Firebase.'}
          </p>
          {reenvioOk && <p role="status" className="text-sm text-emerald-700 mb-4">Novo link enviado. Verifique sua caixa de entrada.</p>}
          <form onSubmit={entrarEConcluir} className="space-y-4">
            <div>
              <label className="label" htmlFor="verify-email">E-mail</label>
              <input
                className="input"
                id="verify-email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="verify-password">Senha</label>
              <input
                className="input"
                id="verify-password"
                type="password"
                autoComplete="current-password"
                required
                value={form.senha}
                onChange={(event) => setForm((current) => ({ ...current, senha: event.target.value }))}
              />
            </div>
            {estado === 'nao-verificado' && usuarioFirebase && (
              <button
                type="button"
                onClick={reenviarVerificacao}
                disabled={reenviando}
                className="text-sm text-brand underline disabled:opacity-60"
              >
                {reenviando ? 'Enviando...' : 'Reenviar link de verificacao'}
              </button>
            )}
            {estado === 'erro' && <p role="alert" className="text-sm text-red-700">{msg}</p>}
            <button className="btn-primary w-full" disabled={loading || !firebaseConfigurado}>
              {loading ? 'Confirmando...' : 'Entrar e confirmar'}
            </button>
          </form>
          <p className="text-sm text-center text-slate-500 mt-5">
            <Link to="/login" className="text-brand hover:underline">Voltar ao login</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div role="alert" className="w-full max-w-md">
        <div className="card text-center">
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="fa-solid fa-circle-xmark text-red-600 text-xl" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Nao foi possivel confirmar o e-mail</h2>
          <p className="text-gray-600 text-sm mb-6">{msg}</p>
          <Link to="/login" className="btn-primary w-full block text-center">Ir para o login</Link>
        </div>
      </div>
    </div>
  );
}
