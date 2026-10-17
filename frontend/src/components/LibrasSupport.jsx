import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/api';

const ORIENTACOES = [
  {
    rota: /^\/registrar\/?$/,
    texto: 'Para reportar um problema, informe o título, escolha uma categoria e marque a localização no mapa. A descrição e as fotos são opcionais. Não inclua dados pessoais desnecessários.',
  },
  {
    rota: /^\/ocorrencia\/[^/]+\/?$/,
    texto: 'Nesta tela você consulta as informações e o andamento de uma ocorrência. As ações disponíveis permitem apoiar, favoritar ou voltar ao mapa. Esta orientação é geral e não inclui dados do relato.',
  },
  {
    rota: /^\/mapa\/?$/,
    texto: 'No mapa, filtre as ocorrências por situação. Selecione um marcador ou um item da lista para consultar os detalhes. Você também pode voltar à lista de ocorrências.',
  },
  {
    rota: /^\/dashboard\/?$/,
    texto: 'Nesta tela você consulta o total de ocorrências, quantas estão pendentes, quantas são urgentes e quantas foram resolvidas.',
  },
  {
    rota: /^\/(login|cadastro|esqueci-senha|redefinir-senha|verificar-email)\/?$/,
    texto: 'Preencha os campos indicados nesta tela para acessar sua conta ou concluir o cadastro. Se precisar de ajuda, use os controles de navegação da página.',
  },
];

const ORIENTACAO_GERAL = 'O CityOn permite reportar problemas urbanos e acompanhar ocorrências. Acesse o mapa para consultar relatos ou use a opção Reportar problema para registrar um novo relato.';
const LIMITE_TENTATIVAS = 30;
const INTERVALO_POLLING_MS = 2000;

function obterGlosa(dados) {
  const glosa = typeof dados === 'string' ? dados : dados?.glosa ?? dados?.gloss;
  if (typeof glosa !== 'string' || !glosa.trim()) {
    throw new Error('A resposta da tradução não tem o formato esperado.');
  }
  return glosa.trim();
}

function obterIdVideo(dados) {
  const id = typeof dados === 'string' ? dados : dados?.id;
  if (
    (typeof id !== 'string' && (typeof id !== 'number' || !Number.isFinite(id))) ||
    !/^[a-zA-Z0-9._~-]{1,200}$/.test(String(id).trim()) ||
    String(id).trim() === '.' ||
    String(id).trim() === '..'
  ) {
    throw new Error('A solicitação de vídeo não retornou um identificador válido.');
  }
  return String(id).trim();
}

function obterArquivoPronto(dados) {
  if (typeof dados?.fileName === 'string' && dados.fileName.trim()) return true;
  if (typeof dados?.filename === 'string' && dados.filename.trim()) return true;

  const estado = typeof dados?.status === 'string' ? dados.status.toLowerCase() : '';
  if (/(error|failed|falha|erro)/.test(estado)) {
    throw new Error('Não foi possível gerar o vídeo em Libras.');
  }
  return false;
}

function mensagemErro(erro) {
  if (erro.response?.status === 429) {
    return 'O serviço de Libras atingiu o limite de requisições. Tente novamente mais tarde.';
  }
  return erro.response?.data?.erro || erro.message || 'Não foi possível carregar o recurso de Libras.';
}

export default function LibrasSupport() {
  const { pathname } = useLocation();
  const orientacao = ORIENTACOES.find(item => item.rota.test(pathname))?.texto || ORIENTACAO_GERAL;
  const [fase, setFase] = useState('idle');
  const [glosa, setGlosa] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [erro, setErro] = useState('');
  const cacheRef = useRef(new Map());
  const urlsRef = useRef(new Set());
  const controllerRef = useRef(null);

  useEffect(() => {
    controllerRef.current?.abort();
    setFase('idle');
    setGlosa('');
    setVideoUrl('');
    setErro('');
  }, [orientacao]);

  useEffect(() => () => {
    controllerRef.current?.abort();
    urlsRef.current.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const gerarTraducao = async (signal) => {
    const traducao = await api.get('/libras/translate', {
      params: { text: orientacao },
      signal,
      timeout: 15000,
    });
    const resultadoGlosa = obterGlosa(traducao.data);

    const solicitacao = await api.post('/libras/video', { gloss: resultadoGlosa }, {
      signal,
      timeout: 15000,
    });
    const id = obterIdVideo(solicitacao.data);

    for (let tentativa = 0; tentativa < LIMITE_TENTATIVAS; tentativa += 1) {
      if (signal.aborted) throw new Error('A solicitação de Libras foi cancelada.');
      setFase('polling');
      const estado = await api.get(`/libras/video/status/${encodeURIComponent(id)}`, {
        signal,
        timeout: 15000,
      });
      if (obterArquivoPronto(estado.data)) {
        setFase('downloading');
        const arquivo = await api.get(`/libras/video/${encodeURIComponent(id)}`, {
          responseType: 'blob',
          signal,
          timeout: 30000,
        });
        if (!(arquivo.data instanceof Blob) || !arquivo.data.size) {
          throw new Error('O serviço de Libras retornou um vídeo vazio.');
        }
        if (
          arquivo.data.type &&
          !arquivo.data.type.startsWith('video/') &&
          arquivo.data.type !== 'application/octet-stream'
        ) {
          throw new Error('O serviço de Libras retornou um arquivo incompatível com vídeo.');
        }
        const url = URL.createObjectURL(arquivo.data);
        urlsRef.current.add(url);
        return { glosa: resultadoGlosa, videoUrl: url };
      }
      if (tentativa < LIMITE_TENTATIVAS - 1) {
        await new Promise(resolve => setTimeout(resolve, INTERVALO_POLLING_MS));
      }
    }

    throw new Error('A geração do vídeo está demorando. O conteúdo em português continua disponível; tente novamente mais tarde.');
  };

  const traduzir = async () => {
    const cache = cacheRef.current.get(orientacao);
    if (cache) {
      setGlosa(cache.glosa);
      setVideoUrl(cache.videoUrl);
      setFase('ready');
      setErro('');
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setFase('translating');
    setErro('');

    try {
      const resultado = await gerarTraducao(controller.signal);
      cacheRef.current.set(orientacao, resultado);
      setGlosa(resultado.glosa);
      setVideoUrl(resultado.videoUrl);
      setFase('ready');
    } catch (erroTraducao) {
      if (controller.signal.aborted) return;
      setErro(mensagemErro(erroTraducao));
      setFase('error');
    }
  };

  const carregando = ['translating', 'polling', 'downloading'].includes(fase);
  const mensagens = {
    translating: 'Traduzindo a orientação para Libras…',
    polling: 'Preparando o vídeo em Libras…',
    downloading: 'Carregando o vídeo em Libras…',
    ready: 'Vídeo em Libras pronto. Use os controles para iniciar a reprodução.',
  };

  return (
    <section className="libras-support" aria-labelledby="libras-title">
      <h3 id="libras-title" className="mt-4 font-semibold">Acessibilidade em Libras</h3>
      <p className="mt-1 text-sm">
        Gere um vídeo com uma orientação geral desta tela. Nenhum texto do formulário ou dado da ocorrência é enviado.
      </p>
      <p className="mt-2 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
        <strong>Orientação em português:</strong> {orientacao}
      </p>
      <button type="button" className="btn-outline mt-3 w-full" onClick={traduzir} disabled={carregando}>
        {carregando ? 'Preparando Libras…' : fase === 'ready' ? 'Vídeo pronto' : 'Gerar vídeo em Libras'}
      </button>
      {carregando && (
        <p className="mt-2 text-sm" role="status" aria-live="polite">
          {mensagens[fase]}
        </p>
      )}
      {erro && (
        <p className="mt-2 text-sm text-red-700 dark:text-red-300" role="alert">
          {erro} O conteúdo em português permanece disponível nesta tela.
        </p>
      )}
      {fase === 'ready' && videoUrl && (
        <div className="mt-3">
          <p className="mb-2 text-sm" role="status" aria-live="polite">{mensagens.ready}</p>
          <video
            className="w-full rounded-lg bg-black"
            src={videoUrl}
            controls
            playsInline
            preload="metadata"
            aria-label="Orientação em vídeo na Língua Brasileira de Sinais"
          >
            Seu navegador não conseguiu reproduzir o vídeo. A orientação em português continua disponível acima.
          </video>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-medium">Ver glosa em Libras</summary>
            <p className="mt-1 break-words">{glosa}</p>
          </details>
        </div>
      )}
    </section>
  );
}
