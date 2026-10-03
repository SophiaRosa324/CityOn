import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { firebaseAuth, firebaseConfigurado, googleProvider } from '../services/firebase';

function mensagemDeErro(error) {
  if (error.response?.status === 503) return 'O login com Google ainda está sendo configurado no servidor.';
  if (error.code === 'auth/popup-closed-by-user') return 'O login com Google foi cancelado.';
  if (error.code === 'auth/popup-blocked') return 'O navegador bloqueou a janela de login. Libere pop-ups e tente novamente.';
  if (error.code === 'auth/account-exists-with-different-credential') return 'Este e-mail já está associado a outra forma de login.';
  return 'Não foi possível entrar com Google. Tente novamente.';
}

export default function GoogleAuthButton({ onAuthenticated, className = '' }) {
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const entrarComGoogle = async () => {
    if (!firebaseAuth || !googleProvider) return;

    setErro('');
    setLoading(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const resultado = await signInWithPopup(firebaseAuth, googleProvider);
      const idToken = await resultado.user.getIdToken();
      await onAuthenticated(idToken);
    } catch (error) {
      setErro(mensagemDeErro(error));
    } finally {
      setLoading(false);
    }
  };

  if (!firebaseConfigurado) return null;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={entrarComGoogle}
        disabled={loading}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2"><i className="fa-solid fa-circle-notch fa-spin" /> Conectando...</span>
        ) : (
          <span className="flex items-center justify-center gap-3"><i className="fa-brands fa-google text-base text-red-500" /> Continuar com Google</span>
        )}
      </button>
      {erro && <p className="mt-2 text-center text-xs text-red-700" role="alert" aria-live="assertive">{erro}</p>}
    </div>
  );
}
