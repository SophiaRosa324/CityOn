import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { firebaseAuth } from '../services/firebase';

export default function Perfil() {
  const { user, isAdmin, login } = useAuth();
  const papelLabel = user?.papel === 'super_admin' ? 'Admin do Sistema' : user?.papel === 'admin' ? 'Administrador' : 'Cidadão';
  const [perfil,      setPerfil]      = useState(null);
  const [ocorrencias, setOcorrencias] = useState([]);
  const [favoritos,   setFavoritos]   = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [aba,         setAba]         = useState('ocorrencias'); // ocorrencias | favoritos

  // edição de perfil
  const [editando,    setEditando]    = useState(false);
  const [formPerfil,  setFormPerfil]  = useState({ nome: '', senha_atual: '', nova_senha: '', confirmar: '' });
  const [salvando,    setSalvando]    = useState(false);
  const [msg,         setMsg]         = useState('');
  const [erroForm,    setErroForm]    = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/auth/perfil'),
      api.get('/ocorrencias/minhas'),
      api.get('/ocorrencias/favoritos').catch(() => ({ data: [] })),
    ]).then(([p, o, f]) => {
      setPerfil(p.data);
      setOcorrencias(o.data ?? []);
      setFavoritos(f.data ?? []);
      setFormPerfil(prev => ({ ...prev, nome: p.data.usuario?.nome || '' }));
    }).finally(() => setLoading(false));
  }, []);

  const salvarPerfil = async () => {
    setErroForm('');
    setMsg('');
    if (formPerfil.nova_senha && formPerfil.nova_senha !== formPerfil.confirmar)
      return setErroForm('As senhas não coincidem.');
    if (formPerfil.nova_senha && formPerfil.nova_senha.length < 8)
      return setErroForm('Nova senha deve ter pelo menos 8 caracteres.');
    if (formPerfil.nova_senha && !/(?=.*[a-zA-Z])(?=.*\d)/.test(formPerfil.nova_senha))
      return setErroForm('A nova senha deve conter letras e numeros.');

    setSalvando(true);
    try {
      const firebaseUser = firebaseAuth?.currentUser;
      let idToken;
      if (formPerfil.nova_senha && firebaseUser) {
        const usaEmailSenha = firebaseUser.providerData.some(({ providerId }) => providerId === 'password');
        if (!usaEmailSenha || !firebaseUser.email) {
          throw new Error('Esta conta nao possui senha de e-mail. Continue usando o provedor de login configurado.');
        }
        await reauthenticateWithCredential(
          firebaseUser,
          EmailAuthProvider.credential(firebaseUser.email, formPerfil.senha_atual),
        );
        idToken = await firebaseUser.getIdToken(true);
      }

      await api.patch('/auth/perfil', {
        nome:        formPerfil.nome.trim(),
        senha_atual: idToken ? undefined : formPerfil.senha_atual || undefined,
        nova_senha:  formPerfil.nova_senha  || undefined,
        idToken,
      });

      // Atualiza nome no contexto
      const novoUser = { ...user, nome: formPerfil.nome.trim() };
      const token = localStorage.getItem('ca_token');
      login(token, novoUser);

      setMsg('Perfil atualizado com sucesso!');
      setEditando(false);
      setFormPerfil(prev => ({ ...prev, senha_atual: '', nova_senha: '', confirmar: '' }));
      // Refaz busca do perfil
      api.get('/auth/perfil').then(r => setPerfil(r.data));
    } catch (e) {
      const mensagens = {
        'auth/invalid-credential': 'A senha atual esta incorreta.',
        'auth/wrong-password': 'A senha atual esta incorreta.',
        'auth/requires-recent-login': 'Entre novamente para alterar sua senha.',
        'auth/weak-password': 'A nova senha nao atende aos requisitos do Firebase.',
        'auth/network-request-failed': 'Falha de conexao. Verifique sua internet e tente novamente.',
      };
      setErroForm(e.response?.data?.erro || mensagens[e.code] || e.message || 'Erro ao salvar.');
    } finally {
      setSalvando(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-400 dark:text-slate-500">Carregando…</div>
  );

  const resolvidos    = ocorrencias.filter(o => o.status_id === 4).length;
  const pendentes     = ocorrencias.filter(o => o.status_id === 1).length;
  const taxaResolucao = ocorrencias.length > 0
    ? Math.round((resolvidos / ocorrencias.length) * 100) : 0;
  const u = perfil?.usuario ?? user;

  const listaAtiva = aba === 'favoritos' ? favoritos : ocorrencias;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">

      {/* ── Card de identidade ─────────────────────────────── */}
      <div className="card flex flex-wrap items-center gap-4 sm:gap-5 mb-8">
        <div className="w-16 h-16 rounded-full bg-brand text-white flex items-center justify-center text-2xl font-bold uppercase flex-shrink-0">
          {u?.nome?.[0]}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold leading-snug text-slate-900 dark:text-white break-words">{u?.nome}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 break-all">{u?.email}</p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-1">
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              isAdmin
                ? 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-500/30'
                : 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30'
            }`}>
              {isAdmin ? <><i className="fa-solid fa-shield-halved mr-1.5" />{papelLabel}</> : <><i className="fa-solid fa-user mr-1.5" />Cidadão</>}
            </span>
            {perfil?.usuario?.ultimo_acesso && (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Último acesso: {new Date(perfil.usuario.ultimo_acesso).toLocaleDateString('pt-BR')}
              </span>
            )}
          </div>
        </div>
        <button onClick={() => { setEditando(!editando); setErroForm(''); setMsg(''); }}
          className="btn-outline text-sm py-1.5 shrink-0 w-full sm:w-auto">
          {editando ? 'Cancelar' : <><i className="fa-solid fa-pen mr-1.5" />Editar perfil</>}
        </button>
      </div>

      {/* ── Formulário de edição ────────────────────────────── */}
      {editando && (
        <div className="card mb-8 space-y-4">
          <h2 className="font-semibold text-slate-900 dark:text-white">Editar perfil</h2>

          {erroForm && <div id="profile-error" role="alert" aria-live="assertive" className="bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300 text-sm px-3 py-2 rounded-lg">{erroForm}</div>}
          {msg      && <div role="status" aria-live="polite" className="bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300 text-sm px-3 py-2 rounded-lg">{msg}</div>}

          <div>
            <label className="label" htmlFor="profile-name">Nome</label>
            <input id="profile-name" className="input" value={formPerfil.nome} autoComplete="name" aria-describedby={erroForm ? 'profile-error' : undefined}
              onChange={e => setFormPerfil(p => ({ ...p, nome: e.target.value }))} />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium pt-2 border-t border-slate-100 dark:border-slate-700">
            Alterar senha (deixe em branco para manter a atual)
          </p>

          <div>
            <label className="label" htmlFor="profile-current-password">Senha atual</label>
            <input id="profile-current-password" className="input" type="password" autoComplete="current-password"
              value={formPerfil.senha_atual}
              onChange={e => setFormPerfil(p => ({ ...p, senha_atual: e.target.value }))} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="profile-new-password">Nova senha</label>
              <input id="profile-new-password" className="input" type="password" autoComplete="new-password"
                value={formPerfil.nova_senha}
                onChange={e => setFormPerfil(p => ({ ...p, nova_senha: e.target.value }))} />
            </div>
            <div>
              <label className="label" htmlFor="profile-confirm-password">Confirmar nova senha</label>
              <input id="profile-confirm-password" className="input" type="password" autoComplete="new-password" aria-describedby={erroForm ? 'profile-error' : undefined}
                value={formPerfil.confirmar}
                onChange={e => setFormPerfil(p => ({ ...p, confirmar: e.target.value }))} />
            </div>
          </div>

          <button type="button" onClick={salvarPerfil} disabled={salvando} className="btn-primary w-full">
            {salvando ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </div>
      )}

      {msg && !editando && (
        <div role="status" aria-live="polite" className="bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300 text-sm px-4 py-3 rounded-lg mb-6">{msg}</div>
      )}

      {/* ── Stats pessoais ──────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Reportados"     value={ocorrencias.length} icon={<i className="fa-solid fa-clipboard-list" />} color="blue" />
        <StatCard label="Resolvidos"     value={resolvidos}         icon={<i className="fa-solid fa-circle-check" />} color="emerald" />
        <StatCard label="Pendentes"      value={pendentes}          icon={<i className="fa-solid fa-hourglass-half" />} color="yellow" />
        <StatCard label="Taxa resolução" value={`${taxaResolucao}%`} icon={<i className="fa-solid fa-trophy" />} color="slate" />
      </div>

      {/* ── Abas ocorrências / favoritos ────────────────────── */}
      <div className="card overflow-hidden p-0">
        <div role="group" aria-label="Conteúdo do perfil" className="flex border-b border-slate-100 dark:border-slate-700">
          {[
            { key: 'ocorrencias', label: <><i className="fa-solid fa-clipboard-list mr-1.5" />Minhas ocorrências ({ocorrencias.length})</> },
            { key: 'favoritos',   label: <><i className="fa-solid fa-star mr-1.5" />Favoritos ({favoritos.length})</> },
          ].map(t => (
            <button key={t.key} onClick={() => setAba(t.key)}
              type="button"
              aria-pressed={aba === t.key}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                aba === t.key
                  ? 'text-brand border-b-2 border-brand bg-blue-50 dark:bg-blue-500/10'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {listaAtiva.length === 0 ? (
          <div className="text-center py-14 text-slate-400 dark:text-slate-500">
            <i className={`fa-solid ${aba === 'favoritos' ? 'fa-star text-amber-300' : 'fa-inbox text-slate-300 dark:text-slate-600'} text-4xl mb-3 block`} />
            <p className="mb-4">
              {aba === 'favoritos'
                ? 'Você ainda não favoritou nenhuma ocorrência.'
                : 'Você ainda não registrou nenhuma ocorrência.'}
            </p>
            {aba === 'ocorrencias' && (
              <Link to="/registrar" className="btn-primary inline-block">Reportar agora</Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {listaAtiva.filter(Boolean).map(o => (
              <Link key={o.id} to={`/ocorrencia/${o.id}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                {o.imagens?.[0] ? (
                  <img src={o.imagens[0].url} alt={`Ocorrência ${o.titulo}${o.categoria?.nome ? `, categoria ${o.categoria.nome}` : ''}${o.bairro?.nome ? `, bairro ${o.bairro.nome}` : ''}${o.endereco ? `, endereço ${o.endereco}` : ''}`}
                    className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-2xl flex-shrink-0">
                    {o.categoria?.icone}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">{o.titulo}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {o.categoria?.nome}
                    {o.bairro && <> · {o.bairro.nome}</>}
                    {' · '}{new Date(o.criado_em).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <StatusBadge nome={o.status?.nome} />
              </Link>
            ))}
          </div>
        )}

        {aba === 'ocorrencias' && ocorrencias.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-700 text-right">
            <Link to="/registrar" className="btn-primary text-sm py-1.5">+ Reportar nova</Link>
          </div>
        )}
      </div>
    </div>
  );
}
