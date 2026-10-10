import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { firebaseAuth, firebaseConfigurado, urlContinuacaoVerificacao } from '../services/firebase';
import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'firebase/auth';

// Verifica forca da senha
function avaliarSenha(senha) {
  if (!senha) return { nivel: 0, texto: '', cor: '' };
  let pontos = 0;
  if (senha.length >= 8)                pontos++;
  if (senha.length >= 12)               pontos++;
  if (/[A-Z]/.test(senha))             pontos++;
  if (/[0-9]/.test(senha))             pontos++;
  if (/[^A-Za-z0-9]/.test(senha))     pontos++;

  if (pontos <= 2) return { nivel: 1, texto: 'Fraca',  cor: 'bg-red-500'    };
  if (pontos <= 3) return { nivel: 2, texto: 'Media',  cor: 'bg-amber-500' };
  if (pontos <= 4) return { nivel: 3, texto: 'Forte',  cor: 'bg-blue-500'   };
  return            { nivel: 4, texto: 'Muito forte', cor: 'bg-emerald-500'  };
}

export default function Cadastro() {
  const nav = useNavigate();
  const { login } = useAuth();
  const [form,     setForm]     = useState({ nome: '', email: '', senha: '', confirmar: '' });
  const [erro,     setErro]     = useState('');
  const [loading,  setLoading]  = useState(false);
  const [sucesso,  setSucesso]  = useState('');
  const [reenvioOk, setReenvioOk] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  const forca  = avaliarSenha(form.senha);

  const validar = () => {
    if (!form.nome.trim() || form.nome.trim().length < 2)
      return 'Nome deve ter pelo menos 2 caracteres.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      return 'E-mail invalido.';
    if (form.senha.length < 8)
      return 'Senha deve ter pelo menos 8 caracteres.';
    if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(form.senha))
      return 'A senha deve conter letras e numeros.';
    if (form.senha !== form.confirmar)
      return 'As senhas nao coincidem.';
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    setErro('');
    const erroValidacao = validar();
    if (erroValidacao) return setErro(erroValidacao);

    setLoading(true);
    let contaCriada = false;
    try {
      if (!firebaseAuth) throw new Error('Firebase ainda nao foi configurado.');
      const credencial = await createUserWithEmailAndPassword(
        firebaseAuth,
        form.email.trim(),
        form.senha,
      );
      await updateProfile(credencial.user, { displayName: form.nome.trim() });
      setSucesso(credencial.user.email);
      contaCriada = true;
      await sendEmailVerification(credencial.user, {
        url: urlContinuacaoVerificacao(credencial.user.email),
      });
    } catch (err) {
      const mensagens = {
        'auth/email-already-in-use': 'Este e-mail ja possui uma conta. Entre ou recupere sua senha.',
        'auth/account-exists-with-different-credential': 'Este e-mail ja esta associado a outro metodo de login. Tente entrar com Google.',
        'auth/invalid-email': 'Informe um endereco de e-mail valido.',
        'auth/weak-password': 'A senha nao atende aos requisitos do Firebase.',
        'auth/operation-not-allowed': 'O cadastro por e-mail e senha nao esta habilitado no Firebase.',
        'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
        'auth/network-request-failed': 'Falha de conexao. Verifique sua internet e tente novamente.',
      };
      if (contaCriada) {
        setErro(mensagens[err.code] || 'A conta foi criada, mas nao foi possivel enviar o link. Tente reenviar.');
      } else {
        setErro(mensagens[err.code] || err.message || 'Erro ao cadastrar. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const reenviarVerificacao = async () => {
    setErro('');
    setReenvioOk(false);
    setReenviando(true);
    try {
      if (!firebaseAuth?.currentUser) {
        throw new Error('Entre com esta conta para solicitar um novo link de confirmacao.');
      }
      await sendEmailVerification(firebaseAuth.currentUser, {
        url: urlContinuacaoVerificacao(firebaseAuth.currentUser.email),
      });
      setReenvioOk(true);
    } catch (err) {
      const mensagens = {
        'auth/too-many-requests': 'Muitas tentativas. Aguarde antes de solicitar outro link.',
        'auth/network-request-failed': 'Falha de conexao. Verifique sua internet e tente novamente.',
      };
      setErro(mensagens[err.code] || err.message || 'Nao foi possivel reenviar o link.');
    } finally {
      setReenviando(false);
    }
  };

  const loginComGoogle = async (idToken) => {
    const { data } = await api.post('/auth/google', { idToken });
    login(data.token, data.usuario);
    nav(['admin', 'super_admin'].includes(data.usuario.papel) ? '/admin' : '/');
  };

  // Tela de sucesso apos cadastro
  if (sucesso) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div role="status" className="w-full max-w-md">
          <div className="card text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-envelope-open-text text-brand text-xl" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Verifique seu e-mail!</h2>
            <p className="text-slate-600 text-sm mb-1">
              {erro ? 'Solicite um link de confirmação para' : 'Enviamos um link de confirmação para'}
            </p>
            <p className="font-semibold text-brand mb-4">{sucesso}</p>
            <p className="text-slate-500 text-sm mb-6">
              Clique no link do e-mail para ativar sua conta.
              Verifique também a pasta de spam.
            </p>
            {erro && <p role="alert" className="text-sm text-red-700 mb-4">{erro}</p>}
            {reenvioOk && (
              <p role="status" className="text-sm text-emerald-700 mb-4">
                Novo link enviado. Verifique sua caixa de entrada.
              </p>
            )}
            <div className="bg-slate-50 rounded-xl p-4 text-left text-sm text-slate-600 mb-6">
              <p className="font-medium text-slate-800 mb-2">Próximo passo:</p>
              <ol className="space-y-1 list-decimal list-inside">
                <li>Abra o e-mail recebido</li>
                <li>Clique em "Verificar meu e-mail"</li>
                <li>Faça login com suas credenciais</li>
              </ol>
            </div>
            <Link to="/login" className="btn-primary w-full block text-center">
              Ir para o login
            </Link>
            <button
              type="button"
              onClick={reenviarVerificacao}
              disabled={reenviando}
              className="w-full text-sm text-brand font-medium hover:underline disabled:opacity-60"
            >
              {reenviando ? 'Enviando link...' : 'Reenviar link de confirmação'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] grid lg:grid-cols-2 bg-white dark:bg-slate-950">
      <aside className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-[#244a9a] via-[#2e5bbe] to-[#5b82d6] dark:from-[#1d3f85] dark:via-[#2e5bbe] dark:to-[#6b91e0] p-12 text-white items-center order-2">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/10" /><div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-blue-300/15" />
        <div className="relative max-w-md"><div className="flex items-center gap-3 text-2xl font-bold"><img src="/logo.png" alt="" className="h-10 w-10 rounded-lg object-contain" /><img src="/logoCityOn.png" alt="CityOn" className="h-24 w-24 rounded-lg object-contain" /></div>
        <h1 className="mt-12 text-3xl xl:text-4xl font-display font-bold leading-tight">Uma cidade melhor se constrói em conjunto.</h1><p className="mt-5 text-lg leading-8 text-blue-100">Crie sua conta, reporte ocorrências e acompanhe mudanças reais no seu bairro.</p><i className="fa-solid fa-building-circle-check mt-12 block text-7xl text-white/80 animate-float" /></div>
      </aside>
      <div className="flex items-center justify-center px-4 py-10 sm:px-8"><div className="w-full max-w-md animate-fade-up"><div className="card border-slate-200 dark:border-slate-700 p-6 sm:p-8">

          <div className="text-center mb-6">
            <i className="fa-solid fa-city text-brand text-3xl lg:hidden" />
            <h1 className="text-3xl font-bold text-slate-900 mt-2">Faça parte da mudança</h1>
            <p className="text-sm text-slate-500">Junte-se a comunidade CityOn</p>
          </div>

          {erro && (
            <div id="register-error" role="alert" aria-live="assertive" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">
              {erro}
            </div>
          )}

          {!firebaseConfigurado && (
            <div role="alert" className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-xl mb-4">
              O Firebase Authentication ainda nao foi configurado. O cadastro por e-mail esta indisponivel.
            </div>
          )}

          {firebaseConfigurado && (
            <>
              <GoogleAuthButton onAuthenticated={loginComGoogle} />
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200 dark:before:bg-slate-700 dark:after:bg-slate-700">ou cadastre-se com e-mail</div>
            </>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="register-name">Nome completo</label>
              <div className="relative"><i className="fa-solid fa-user absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" /><input
                className="input pl-11"
                name="nome"
                id="register-name"
                value={form.nome}
                onChange={handle}
                required
                autoComplete="name"
                placeholder="Seu nome"
              /></div>
            </div>

            <div>
              <label className="label" htmlFor="register-email">E-mail</label>
              <div className="relative"><i className="fa-solid fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" /><input
                className="input pl-11"
                type="email"
                name="email"
                id="register-email"
                value={form.email}
                onChange={handle}
                required
                autoComplete="email"
                placeholder="seu@email.com"
              /></div>
            </div>

            <div>
              <label className="label" htmlFor="register-password">Senha</label>
              <div className="relative">
                <input
                  className="input pl-11 pr-10"
                  type={mostrarSenha ? 'text' : 'password'}
                  name="senha"
                  id="register-password"
                  value={form.senha}
                  onChange={handle}
                  required
                  autoComplete="new-password"
                  placeholder="Min. 8 caracteres com letras e números"
                  aria-describedby="password-hint"
                /><i className="fa-solid fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(p => !p)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrarSenha}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm"
                >
                  {mostrarSenha ? <i aria-hidden="true" className="fa-solid fa-eye-slash" /> : <i aria-hidden="true" className="fa-solid fa-eye" />}
                </button>
              </div>
              <p id="password-hint" className="text-xs text-slate-500 mt-1">Use pelo menos 8 caracteres, incluindo letras e números.</p>

              {/* Barra de forca da senha */}
              {form.senha && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1,2,3,4].map(n => (
                      <div
                        key={n}
                        className={`h-1.5 flex-1 rounded-full transition-all ${
                          forca.nivel >= n ? forca.cor : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p id="password-strength" className={`text-xs font-medium ${
                    forca.nivel === 1 ? 'text-red-600' :
                    forca.nivel === 2 ? 'text-amber-600' :
                    forca.nivel === 3 ? 'text-blue-600' : 'text-emerald-600'
                  }`}>
                    Senha {forca.texto}
                  </p>
                </div>
              )}
            </div>

            <div>
            <label className="label" htmlFor="register-confirm-password">Confirmar senha</label>
            <div className="relative">
              <i className="fa-solid fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
              <input
                className="input pl-11"
                type={mostrarSenha ? 'text' : 'password'}
                name="confirmar"
                id="register-confirm-password"
                value={form.confirmar}
                onChange={handle}
                required
                autoComplete="new-password"
                placeholder="Repita a senha"
                aria-describedby={form.confirmar && form.senha !== form.confirmar ? 'confirm-password-error' : undefined}
                aria-invalid={Boolean(form.confirmar && form.senha !== form.confirmar)}
              />
            </div>
              {form.confirmar && form.senha !== form.confirmar && (
                <p id="confirm-password-error" role="alert" className="text-xs text-red-600 mt-1 flex items-center gap-1"><i aria-hidden="true" className="fa-solid fa-circle-xmark" /> As senhas não coincidem</p>
              )}
              {form.confirmar && form.senha === form.confirmar && ( 
                <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><i className="fa-solid fa-circle-check" /> Senhas coincidem</p>
              )}
            </div>

            <button
              className="btn-primary w-full py-2.5"
              disabled={!firebaseConfigurado || loading || (form.confirmar && form.senha !== form.confirmar)}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                <i className="fa-solid fa-circle-notch fa-spin" />  
                  Criando conta...
                </span>
              ) : 'Criar conta'}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-4">
            Ao criar uma conta, você concorda com os termos de uso da plataforma.
          </p>

          <p className="text-sm text-center text-slate-500 mt-3">
            Já tem conta?{' '}
            <Link to="/login" className="text-brand font-medium hover:underline">
              Entrar
            </Link>
          </p>
        </div></div></div>
      </div>
  );
}
