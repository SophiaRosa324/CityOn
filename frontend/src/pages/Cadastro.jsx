import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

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
  const [form,     setForm]     = useState({ nome: '', email: '', senha: '', confirmar: '' });
  const [erro,     setErro]     = useState('');
  const [loading,  setLoading]  = useState(false);
  const [sucesso,  setSucesso]  = useState('');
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
    try {
      const { data } = await api.post('/auth/registro', {
        nome:  form.nome,
        email: form.email,
        senha: form.senha,
      });
      setSucesso(data.email);
    } catch (err) {
      setErro(err.response?.data?.erro ?? 'Erro ao cadastrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  // Tela de sucesso apos cadastro
  if (sucesso) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="card text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-envelope-open-text text-brand text-xl" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Verifique seu e-mail!</h2>
            <p className="text-slate-600 text-sm mb-1">
              Enviamos um link de confirmação para
            </p>
            <p className="font-semibold text-brand mb-4">{sucesso}</p>
            <p className="text-slate-500 text-sm mb-6">
              Clique no link do e-mail para ativar sua conta.
              Verifique também a pasta de spam.
            </p>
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
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="card">

          <div className="text-center mb-6">
            <i className="fa-solid fa-city text-brand text-3xl" />
            <h1 className="text-2xl font-bold text-slate-900 mt-2">Criar conta</h1>
            <p className="text-sm text-slate-500">Junte-se a comunidade CidadeAtiva</p>
          </div>

          {erro && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">
              {erro}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Nome completo</label>
              <input
                className="input"
                name="nome"
                value={form.nome}
                onChange={handle}
                required
                autoComplete="name"
                placeholder="Seu nome"
              />
            </div>

            <div>
              <label className="label">E-mail</label>
              <input
                className="input"
                type="email"
                name="email"
                value={form.email}
                onChange={handle}
                required
                autoComplete="email"
                placeholder="seu@email.com"
              />
            </div>

            <div>
              <label className="label">Senha</label>
              <div className="relative">
                <input
                  className="input pr-10"
                  type={mostrarSenha ? 'text' : 'password'}
                  name="senha"
                  value={form.senha}
                  onChange={handle}
                  required
                  autoComplete="new-password"
                  placeholder="Min. 8 caracteres com letras e números"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm"
                >
                  {mostrarSenha ? <i className="fa-solid fa-eye-slash" /> : <i className="fa-solid fa-eye" />}
                </button>
              </div>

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
                  <p className={`text-xs font-medium ${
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
              <label className="label">Confirmar senha</label>
              <input
                className="input"
                type={mostrarSenha ? 'text' : 'password'}
                name="confirmar"
                value={form.confirmar}
                onChange={handle}
                required
                autoComplete="new-password"
                placeholder="Repita a senha"
              />
              {form.confirmar && form.senha !== form.confirmar && (
                <p className="text-xs text-red-600 mt-1 flex items-center gap-1"><i className="fa-solid fa-circle-xmark" /> As senhas não coincidem</p>
              )}
              {form.confirmar && form.senha === form.confirmar && ( 
                <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><i className="fa-solid fa-circle-check" /> Senhas coincidem</p>
              )}
            </div>

            <button
              className="btn-primary w-full py-2.5"
              disabled={loading || (form.confirmar && form.senha !== form.confirmar)}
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
        </div>
      </div>
    </div>
  );
}
