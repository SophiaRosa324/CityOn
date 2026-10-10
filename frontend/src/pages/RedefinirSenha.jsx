import { Link, useSearchParams } from 'react-router-dom';

export default function RedefinirSenha() {
  const [params] = useSearchParams();
  const sucesso = params.get('senhaRedefinida') === '1';

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="card text-center">
          <div className={`w-16 h-16 ${sucesso ? 'bg-emerald-50' : 'bg-blue-50'} rounded-full flex items-center justify-center mx-auto mb-4`}>
            <i className={`fa-solid ${sucesso ? 'fa-circle-check text-emerald-600' : 'fa-key text-brand'} text-xl`} />
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">
            {sucesso ? 'Senha redefinida!' : 'Redefinir senha'}
          </h1>
          <p className="text-gray-600 text-sm mb-6">
            {sucesso
              ? 'Sua senha foi alterada. Use a nova senha para entrar.'
              : 'Solicite um link de redefinicao para alterar sua senha com seguranca.'}
          </p>
          <Link
            to={sucesso ? '/login' : '/esqueci-senha'}
            className="btn-primary w-full block text-center"
          >
            {sucesso ? 'Ir para o login' : 'Solicitar link de redefinicao'}
          </Link>
        </div>
      </div>
    </div>
  );
}
