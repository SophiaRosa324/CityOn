import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

export default function EsqueciSenha() {
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro,    setErro]    = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErro('');
    setLoading(true);
    try {
      await api.post('/auth/esqueci-senha', { email });
      setEnviado(true);
    } catch (err) {
      setErro(err.response?.data?.erro ?? 'Erro ao processar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (enviado) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div role="status" className="w-full max-w-md">
          <div className="card text-center">
            <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-envelope-open-text text-brand text-xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Verifique seu e-mail</h2>
            <p className="text-slate-600 text-sm mb-2">
              Se o e-mail <strong>{email}</strong> estiver cadastrado, voce recebera as instrucoes de recuperacao.
            </p>
            <p className="text-slate-400 text-xs mb-6">
              O link expira em 1 hora. Verifique tambem a pasta de spam.
            </p>
            <Link to="/login" className="btn-primary w-full block text-center">
              Voltar para o login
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
            <div className="icon-badge mx-auto mb-3">
              <i className="fa-solid fa-lock" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Esqueceu a senha?</h1>
            <p className="text-sm text-gray-500 mt-1">
              Informe seu e-mail e enviaremos um link para criar uma nova senha.
            </p>
          </div>

          {erro && (
            <div role="alert" aria-live="assertive" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">
              {erro}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="recovery-email">E-mail cadastrado</label>
              <input
                className="input"
                type="email"
                id="recovery-email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="seu@email.com"
                aria-describedby="recovery-email-help"
              />
              <p id="recovery-email-help" className="mt-1 text-xs text-slate-500">Informe o e-mail usado para criar sua conta.</p>
            </div>
            <button className="btn-primary w-full py-2.5" disabled={loading}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="fa-solid fa-circle-notch fa-spin" />
                  Enviando...
                </span>
              ) : 'Enviar link de recuperacao'}
            </button>
          </form>

          <p className="text-sm text-center text-gray-500 mt-5">
            Lembrou a senha?{' '}
            <Link to="/login" className="link-brand">
              Voltar ao login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
