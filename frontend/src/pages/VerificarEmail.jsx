import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function VerificarEmail() {
  const [params]  = useSearchParams();
  const { login } = useAuth();
  const token     = params.get('token');

  const [estado, setEstado] = useState('verificando'); // verificando | ok | erro
  const [msg,    setMsg]    = useState('');

  useEffect(() => {
    if (!token) {
      setEstado('erro');
      setMsg('Link inválido. Solicite um novo e-mail de verificação.');
      return;
    }

    api.post('/auth/verificar-email', { token })
      .then(({ data }) => {
        login(data.token, data.usuario);
        setEstado('ok');
      })
      .catch((err) => {
        setEstado('erro');
        setMsg(err.response?.data?.erro ?? 'Não foi possivel verificar o e-mail.');
      });
  }, [token]);

  if (estado === 'verificando') {
    return (
      <div role="status" aria-live="polite" className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center">
          <i aria-hidden="true" className="fa-solid fa-circle-notch fa-spin text-brand text-4xl mb-4" />
          <p className="text-slate-600">Verificando seu e-mail...</p>
        </div>
      </div>
    );
  }

  if (estado === 'ok') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div role="status" className="w-full max-w-md">
          <div className="card text-center">
            <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-circle-check text-emerald-600 text-xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              E-mail verificado!
            </h2>
            <p className="text-gray-600 text-sm mb-6">
              Sua conta está ativa. Você já está logado e pode comecar a usar o CityOn.
            </p>
            <Link to="/" className="btn-primary w-full block text-center">
              Ir para o início
            </Link>
          </div>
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
          <h2 className="text-xl font-bold text-gray-900 mb-2">Link inválido</h2>
          <p className="text-gray-600 text-sm mb-6">{msg}</p>
          <div className="space-y-3">
            <Link to="/login" className="btn-primary w-full block text-center">
              Ir para o login
            </Link>
            <Link
              to="/login"
              className="block text-sm text-brand hover:underline"
            >
              Reenviar e-mail de verificação
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
