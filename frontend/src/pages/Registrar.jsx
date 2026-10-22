import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import MapaLocalizacao from '../components/MapaLocalizacao';

const normalizarNome = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .toLocaleLowerCase('pt-BR');

export default function Registrar() {
  const nav = useNavigate();
  const tituloRef = useRef(null);
  const categoriaRef = useRef(null);
  const erroRef = useRef(null);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const [categorias, setCategorias] = useState([]);
  const [bairros, setBairros] = useState([]);
  const [bairroIdentificado, setBairroIdentificado] = useState('');
  const [form, setForm] = useState({
    titulo: '', descricao: '', endereco: '',
    categoria_id: '', bairro_id: '',
    latitude: '', longitude: '',
  });
  const [files,    setFiles]    = useState([]);
  const [previews, setPreviews] = useState([]);
  const [erro,     setErro]     = useState('');
  const [loading,  setLoading]  = useState(false);
  const [cameraAberta, setCameraAberta] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/ocorrencias/categorias').catch(() => api.get('/admin/categorias')),
      api.get('/ocorrencias/bairros').catch(() => api.get('/admin/bairros')),
    ]).then(([catRes, bairroRes]) => {
      setCategorias(catRes.data ?? []);
      setBairros(bairroRes.data ?? []);
    }).catch(() => {
      setCategorias([]);
      setBairros([]);
    });
  }, []);

  useEffect(() => {
    if (!cameraAberta) return;
    if (videoRef.current && cameraStreamRef.current) videoRef.current.srcObject = cameraStreamRef.current;
    return () => {
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    };
  }, [cameraAberta]);

  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleLocalizacao = (lat, lng) => {
    setForm(p => ({
      ...p,
      latitude:  lat ? String(lat) : '',
      longitude: lng ? String(lng) : '',
    }));
  };

  const preencherEnderecoDoMapa = useCallback(({ endereco, bairro }) => {
    const bairroNormalizado = normalizarNome(bairro);
    const bairroEncontrado = bairros.find(item =>
      normalizarNome(item.nome) === bairroNormalizado
    );
    setBairroIdentificado(bairroEncontrado?.nome || bairro || '');
    setForm(atual => ({
      ...atual,
      endereco: endereco || '',
      bairro_id: bairroEncontrado ? String(bairroEncontrado.id) : atual.bairro_id,
    }));
  }, [bairros]);

  const handleFiles = (e) => {
    const selecionadas = Array.from(e.target.files || []);
    if (!selecionadas.length) return;

    setFiles(atuais => {
      const novas = selecionadas.slice(0, Math.max(0, 5 - atuais.length));
      setPreviews(previas => [...previas, ...novas.map(f => URL.createObjectURL(f))]);
      return [...atuais, ...novas];
    });
    // Permite selecionar/tirar novamente a mesma foto depois de removê-la.
    e.target.value = '';
  };

  const abrirCamera = async () => {
    setErro('');
    if (!navigator.mediaDevices?.getUserMedia) {
      return informarErro('Este navegador não permite abrir a câmera nesta página. Use “Selecionar imagens” para escolher uma foto.');
    }
    try {
      cameraStreamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      setCameraAberta(true);
    } catch (error) {
      const mensagem = error.name === 'NotAllowedError'
        ? 'Permita o acesso à câmera nas configurações do navegador e tente novamente.'
        : error.name === 'NotFoundError'
          ? 'Nenhuma câmera foi encontrada neste aparelho.'
          : 'Não foi possível abrir a câmera. Verifique a permissão do navegador ou escolha uma foto da galeria.';
      informarErro(mensagem);
    }
  };

  const fecharCamera = () => setCameraAberta(false);

  const tirarFoto = () => {
    if (files.length >= 5) {
      fecharCamera();
      return informarErro('Você pode adicionar no máximo cinco fotos.');
    }
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      return informarErro('A câmera ainda está iniciando. Tente novamente em alguns segundos.');
    }
    const canvas = document.createElement('canvas');
    const escala = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * escala);
    canvas.height = Math.round(video.videoHeight * escala);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) return informarErro('Não foi possível processar a foto. Tente novamente.');
      const foto = new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' });
      setFiles(atuais => [...atuais, foto]);
      setPreviews(previas => [...previas, URL.createObjectURL(foto)]);
      fecharCamera();
    }, 'image/jpeg', 0.88);
  };

  const informarErro = (mensagem, campo) => {
    setErro(mensagem);
    requestAnimationFrame(() => {
      (campo || erroRef.current)?.focus();
    });
  };

  const removerFoto = (idx) => {
    setFiles(f => f.filter((_, i) => i !== idx));
    setPreviews(p => p.filter((_, i) => i !== idx));
  };

  const submit = async (e) => {
    e.preventDefault();
    setErro('');
    if (!form.titulo.trim())
      return informarErro('O título é obrigatório.', tituloRef.current);
    if (!form.categoria_id)
      return informarErro('Selecione uma categoria para a ocorrência.', categoriaRef.current);
    if (form.titulo.trim().length < 5)
      return informarErro('O título deve ter pelo menos 5 caracteres.', tituloRef.current);

    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
      files.forEach(f => fd.append('imagens', f));
      await api.post('/ocorrencias', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      nav('/perfil');
    } catch (e) {
      informarErro(e.response?.data?.erro ?? 'Erro ao enviar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const Spinner = () => (
    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
    </svg>
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Reportar problema</h1>
      <p className="text-sm text-slate-500 mb-8">
        Preencha os dados para registrar uma ocorrência urbana.
      </p>

      {erro && (
        <div ref={erroRef} id="report-error" role="alert" aria-live="assertive" tabIndex="-1" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-6">
          {erro}
        </div>
      )}

      <form onSubmit={submit} className="space-y-6">

        {/* Foto */}
        <div className="card">
          <h2 className="font-semibold text-slate-800 mb-3">Foto do problema</h2>
          <label htmlFor="report-photos" className="report-photo-label flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-brand transition-colors bg-slate-50">
            <i aria-hidden="true" className="fa-solid fa-folder-open text-3xl text-slate-400 mb-2" />
            <span className="text-sm text-slate-600 font-medium">Clique para selecionar imagens</span>
            <span className="text-xs text-slate-400 mt-1">JPEG, PNG ou WebP · máximo 5 MB por foto · até 5 fotos</span>
            <input id="report-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFiles} className="sr-only" aria-describedby="report-photos-help" />
          </label>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={abrirCamera} className="btn-outline inline-flex items-center gap-2">
              <i aria-hidden="true" className="fa-solid fa-camera" />
              Tirar foto agora
            </button>
            <label htmlFor="report-camera" className="btn-outline inline-flex items-center gap-2 cursor-pointer">
              <i aria-hidden="true" className="fa-solid fa-image" />
              Escolher da galeria
              <input id="report-camera" type="file" accept="image/*" onChange={handleFiles} className="sr-only" aria-describedby="report-photos-help" />
            </label>
          </div>
          {cameraAberta && (
            <div className="mt-4 space-y-3">
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-96 rounded-xl bg-black object-contain" aria-label="Pré-visualização da câmera" />
              <div className="flex justify-center gap-2">
                <button type="button" onClick={tirarFoto} className="btn-primary inline-flex items-center gap-2">
                  <i aria-hidden="true" className="fa-solid fa-camera" />
                  Capturar foto
                </button>
                <button type="button" onClick={fecharCamera} className="btn-outline">Cancelar</button>
              </div>
            </div>
          )}
          <p id="report-photos-help" className="sr-only">Selecione até cinco imagens JPEG, PNG ou WebP. Cada foto pode ter no máximo 5 MB.</p>
          {previews.length > 0 && (
            <div className="mt-3 flex gap-2 flex-wrap">
              {previews.map((src, i) => (
                <div key={i} className="relative group">
                  <img src={src} alt={`Arquivo selecionado: ${files[i]?.name || `arquivo ${i + 1}`}`} className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                  <button type="button" onClick={() => removerFoto(i)}
                    className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white text-xs shadow-md hover:bg-red-600 transition-colors"
                    aria-label={`Remover imagem ${i + 1}`}>
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detalhes */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-slate-800">Detalhes</h2>
          <div>
            <label className="label" htmlFor="report-title">Título *</label>
            <input ref={tituloRef} id="report-title" className="input" name="titulo" value={form.titulo} onChange={handle}
              required minLength={5} maxLength={200}
              placeholder="Ex: Buraco na Rua XV de Novembro" aria-describedby={erro ? 'report-title-help report-error' : 'report-title-help'} />
            <p id="report-title-help" className="text-xs text-slate-500 mt-1">Informe ao menos cinco caracteres. {form.titulo.length} de 200 caracteres.</p>
          </div>
          <div>
            <div>
              <label className="label" htmlFor="report-category">Categoria *</label>
              <select ref={categoriaRef} id="report-category" className="input" name="categoria_id" value={form.categoria_id} onChange={handle} required aria-describedby={erro ? 'report-error' : undefined}>
                <option value="">Selecione...</option>
                {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="report-description">Descrição</label>
            <textarea id="report-description" className="input resize-none" name="descricao" rows={3}
              value={form.descricao} onChange={handle} maxLength={2000}
              placeholder="Descreva o problema com mais detalhes..." />
          </div>
          <div>
            <label className="label" htmlFor="report-address">Endereço da ocorrência</label>
            <input id="report-address" className="input bg-slate-50" readOnly value={form.endereco}
              placeholder="O endereço será identificado ao marcar o ponto no mapa." />
            <p id="report-address-help" className="mt-1 text-xs text-slate-500">O endereço é preenchido automaticamente pelo mapa e não pode ser editado.</p>
          </div>
          <div>
            <label className="label" htmlFor="report-neighborhood">Bairro identificado</label>
            <select id="report-neighborhood" className="input" name="bairro_id" value={form.bairro_id} onChange={handle}>
              <option value="">Não informado</option>
              {bairros.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Selecione o bairro cadastrado. O mapa pode preencher esta opção automaticamente quando houver correspondência.
              {bairroIdentificado && !form.bairro_id ? ` Bairro identificado no mapa: ${bairroIdentificado}.` : ''}
            </p>
          </div>
        </div>

        {/* Localizacao */}
        <div className="card">
          <h2 className="font-semibold text-slate-800 mb-4">Localização no mapa</h2>
          <MapaLocalizacao
            onChange={handleLocalizacao}
            onEnderecoEncontrado={preencherEnderecoDoMapa}
            altura="380px"
          />
        </div>

        <button type="submit" className="btn-primary w-full py-3 text-base" disabled={loading} aria-busy={loading}>
          {loading ? <span className="flex items-center justify-center gap-2"><Spinner /> Enviando...</span> : 'Registrar ocorrencia'}
        </button>
      </form>
    </div>
  );
}
