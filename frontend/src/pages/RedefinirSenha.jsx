import { useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';

function avaliarSenha(senha) {
  if (!senha) return { nivel: 0, texto: '', cor: '' };
  let p = 0;
  if (senha.length >= 8)           p++;
  if (senha.length >= 12)          p++;
  if (/[A-Z]/.test(senha))        p++;
  if (/[0-9]/.test(senha))        p++;
  if (/[^A-Za-z0-9]/.test(senha)) p++;
  if (p <= 2) return { nivel: 1, texto: 'Fraca',      cor: 'bg-red-500'    };
  if (p <= 3) return { nivel: 2, texto: 'Media',      cor: 'bg-yellow-500' };
  if (p <= 4) return { nivel: 3, texto: 'Forte',      cor: 'bg-blue-500'   };
  return       { nivel: 4, texto: 'Muito forte', cor: 'bg-emerald-500'  };
}

export default function RedefinirSenha() {
  const [params] = useSearchParams();
  const nav      = useNavigate();
  const token    = params.get('token');

  const [form,     setForm]     = useState({ nova_senha: '', confirmar: '' });
  const [loading,  setLoading]  = useState(false);
  const [erro,     setErro]     = useState('');
  const [sucesso,  setSucesso]  = useState(false);
  const [mostrar,  setMostrar]  = useState(false);

  const forca = avaliarSenha(form.nova_senha);

  const submit = async (e) => {
    e.preventDefault();
    setErro('');

    if (form.nova_senha.length < 8)
      return setErro('Senha deve ter pelo menos 8 caracteres.');
    if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(form.nova_senha))
      return setErro('A senha deve conter letras e numeros.');
    if (form.nova_senha !== form.confirmar)
      return setErro('As senhas nao coincidem.');

    setLoading(true);
    try {
      await api.post('/auth/redefinir-senha', { token, nova_senha: form.nova_senha });
      setSucesso(true);
      setTimeout(() => nav('/login'), 3000);
    } catch (err) {
      setErro(err.response?.data?.erro ?? 'Erro ao redefinir senha.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div role="alert" className="w-full max-w-md">
          <div className="card text-center">
            <i className="fa-solid fa-circle-xmark text-red-500 text-4xl block mb-4" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">Link invalido</h2>
            <p className="text-gray-600 text-sm mb-6">
              Este link de recuperacao e invalido ou expirou.
            </p>
            <Link to="/esqueci-senha" className="btn-primary w-full block text-center">
              Solicitar novo link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (sucesso) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div role="status" className="w-full max-w-md">
          <div className="card text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-circle-check text-emerald-600 text-xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Senha redefinida!</h2>
            <p className="text-gray-600 text-sm mb-6">
              Sua senha foi alterada com sucesso. Redirecionando para o login...
            </p>
            <Link to="/login" className="btn-primary w-full block text-center">
              Ir para o login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="card">

          <div className="text-center mb-6">
            <i className="fa-solid fa-key text-brand text-3xl" />
            <h1 className="text-2xl font-bold text-gray-900 mt-2">Nova senha</h1>
            <p className="text-sm text-gray-500 mt-1">
              Escolha uma senha forte para sua conta.
            </p>
          </div>

          {erro && (
            <div role="alert" aria-live="assertive" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">
              {erro}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="new-password">Nova senha</label>
              <div className="relative">
                <input
                  className="input pr-10"
                  type={mostrar ? 'text' : 'password'}
                  id="new-password"
                  value={form.nova_senha}
                  onChange={e => setForm(p => ({ ...p, nova_senha: e.target.value }))}
                  required
                  autoComplete="new-password"
                  placeholder="Min. 8 caracteres com letras e numeros"
                  aria-describedby="new-password-help"
                />
                <button
                  type="button"
                  onClick={() => setMostrar(p => !p)}
                  aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrar}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm"
                >
                  {mostrar ? <i className="fa-solid fa-eye-slash" /> : <i className="fa-solid fa-eye" />}
                </button>
              </div>

              <p id="new-password-help" className="text-xs text-slate-500 mt-1">Use pelo menos 8 caracteres, incluindo letras e números.</p>
              {form.nova_senha && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1,2,3,4].map(n => (
                      <div
                        key={n}
                        className={`h-1.5 flex-1 rounded-full transition-all ${
                          forca.nivel >= n ? forca.cor : 'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p id="password-strength" aria-live="polite" className={`text-xs font-medium ${
                    forca.nivel === 1 ? 'text-red-600' :
                    forca.nivel === 2 ? 'text-yellow-600' :
                    forca.nivel === 3 ? 'text-blue-600' : 'text-emerald-600'
                  }`}>
                    Senha {forca.texto}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="label" htmlFor="confirm-new-password">Confirmar nova senha</label>
              <input
                className="input"
                type={mostrar ? 'text' : 'password'}
                id="confirm-new-password"
                value={form.confirmar}
                onChange={e => setForm(p => ({ ...p, confirmar: e.target.value }))}
                required
                autoComplete="new-password"
                placeholder="Repita a nova senha"
                aria-invalid={Boolean(form.confirmar && form.nova_senha !== form.confirmar)}
                aria-describedby={form.confirmar && form.nova_senha !== form.confirmar ? 'confirm-new-password-error' : undefined}
              />
              {form.confirmar && form.nova_senha !== form.confirmar && (
                <p id="confirm-new-password-error" role="alert" className="text-xs text-red-600 mt-1 flex items-center gap-1"><i aria-hidden="true" className="fa-solid fa-circle-xmark" /> As senhas não coincidem</p>
              )}
              {form.confirmar && form.nova_senha === form.confirmar && (
                <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><i className="fa-solid fa-circle-check" /> Senhas coincidem</p>
              )}
            </div>

            <button
              className="btn-primary w-full py-2.5"
              disabled={loading || (form.confirmar && form.nova_senha !== form.confirmar)}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                  </svg>
                  Salvando...
                </span>
              ) : 'Redefinir senha'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
