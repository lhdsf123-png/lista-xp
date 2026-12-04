import { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const CHAVE_SESSAO_LOCAL = 'quest_tasks_v1_sessao_usuario';
const CHAVE_AUDIO_LOCAL = 'quest_tasks_v1_trilha_ativa';

const XP_POR_DIFICULDADE = {
  Facil: 25,
  Media: 50,
  Dificil: 100
};

const ESTILO_DIFICULDADE = {
  Facil: {
    rotulo: 'Fácil',
    corTexto: '#4ade80',
    corFundo: 'rgba(34, 197, 94, 0.14)',
    corBorda: 'rgba(74, 222, 128, 0.35)'
  },
  Media: {
    rotulo: 'Média',
    corTexto: '#fbbf24',
    corFundo: 'rgba(251, 191, 36, 0.14)',
    corBorda: 'rgba(251, 191, 36, 0.38)'
  },
  Dificil: {
    rotulo: 'Difícil',
    corTexto: '#f87171',
    corFundo: 'rgba(248, 113, 113, 0.15)',
    corBorda: 'rgba(248, 113, 113, 0.4)'
  }
};

const XP_POR_NIVEL = 150;

const MARCOS_STREAK_XP = {
  3: 40,
  7: 100,
  14: 250
};

const NOMES_MESES = {
  '01': 'Jan',
  '02': 'Fev',
  '03': 'Mar',
  '04': 'Abr',
  '05': 'Mai',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Ago',
  '09': 'Set',
  '10': 'Out',
  '11': 'Nov',
  '12': 'Dez'
};

// Progressão suave de acordes para trilha ambiente de fundo (Hz)
const ACORDES_TRILHA = [
  [220.0, 261.63, 329.63], // Am
  [174.61, 220.0, 261.63], // F
  [261.63, 329.63, 392.0], // C
  [196.0, 246.94, 293.66]  // G
];

function obterChaveDiaLocal(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function obterChaveOntemLocal(data = new Date()) {
  const ontem = new Date(data);
  ontem.setDate(ontem.getDate() - 1);
  return obterChaveDiaLocal(ontem);
}

function obterChaveSegundaFeira(data = new Date()) {
  const copia = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const diaDaSemana = copia.getDay();
  const diffParaSegunda = diaDaSemana === 0 ? -6 : 1 - diaDaSemana;
  copia.setDate(copia.getDate() + diffParaSegunda);
  return obterChaveDiaLocal(copia);
}

function obterChaveMesLocal(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

function obterChaveAnoLocal(data = new Date()) {
  return String(data.getFullYear());
}

function formatarHandle(texto, fallback = '') {
  const limpo = (texto || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '');
  if (!limpo) return fallback ? `@${fallback}` : '';
  return `@${limpo}`;
}

// SHA-256 em JS puro para funcionar igual em HTTP (Wi-Fi celular) e HTTPS (Vercel)
function sha256Fallback(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';

  const words = [];
  const asciiBitLength = ascii.length * 8;

  const hash = [];
  const k = [];
  let primeCounter = 0;

  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);

      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? 0 : '') + b.toString(16);
    }
  }
  return result;
}

async function gerarHashSenha(senha) {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    const texto = new TextEncoder().encode(senha);
    const digest = await window.crypto.subtle.digest('SHA-256', texto);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  const utf8 = unescape(encodeURIComponent(senha));
  return sha256Fallback(utf8);
}

function tocarSomConclusao() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const notas = [523.25, 783.99];
    const agora = ctx.currentTime;

    notas.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();

      osc.type = 'sine';
      const inicio = agora + idx * 0.065;
      const fim = inicio + 0.1;

      osc.frequency.setValueAtTime(freq, inicio);

      ganho.gain.setValueAtTime(0.001, inicio);
      ganho.gain.exponentialRampToValueAtTime(0.11, inicio + 0.015);
      ganho.gain.exponentialRampToValueAtTime(0.001, fim);

      osc.connect(ganho);
      ganho.connect(ctx.destination);

      osc.start(inicio);
      osc.stop(fim);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignora caso o áudio seja bloqueado pelo ambiente
  }
}

function tocarSomLevelUp() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const notas = [523.25, 659.25, 783.99, 1046.5];
    const agora = ctx.currentTime;

    notas.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, agora + idx * 0.085);

      const inicioNota = agora + idx * 0.085;
      const fimNota = inicioNota + 0.18;

      ganho.gain.setValueAtTime(0.001, inicioNota);
      ganho.gain.exponentialRampToValueAtTime(0.16, inicioNota + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.001, fimNota);

      osc.connect(ganho);
      ganho.connect(ctx.destination);

      osc.start(inicioNota);
      osc.stop(fimNota);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignora caso o áudio seja bloqueado pelo ambiente
  }
}

function ajustarHistoricoMensal(historicoAtual, mesChave, deltaXp, deltaTarefas = 0) {
  const base = historicoAtual && typeof historicoAtual === 'object' ? historicoAtual : {};
  const registroMes = base[mesChave] || { xp: 0, tarefas: 0 };

  return {
    ...base,
    [mesChave]: {
      xp: Math.max(0, (registroMes.xp ?? 0) + deltaXp),
      tarefas: Math.max(0, (registroMes.tarefas ?? 0) + deltaTarefas)
    }
  };
}

function listarMesesDoAno(historicoMensal, ano) {
  const meses = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  return meses.map((mm) => {
    const chave = `${ano}-${mm}`;
    const dados = historicoMensal?.[chave] || { xp: 0, tarefas: 0 };
    return {
      chave,
      mes: mm,
      rotulo: NOMES_MESES[mm],
      xp: dados.xp ?? 0,
      tarefas: dados.tarefas ?? 0
    };
  });
}

function calcularNovoStreak(
  perfilAtual,
  hoje = obterChaveDiaLocal(),
  ontem = obterChaveOntemLocal()
) {
  const streakAtual = Number(perfilAtual.streak_dias) || 0;
  const ultimaData = perfilAtual.ultima_data_streak || '';

  if (ultimaData === hoje) {
    return {
      streakDias: Math.max(1, streakAtual),
      ultimaDataStreak: hoje,
      incrementouHoje: false
    };
  }

  if (ultimaData === ontem) {
    return {
      streakDias: Math.max(1, streakAtual) + 1,
      ultimaDataStreak: hoje,
      incrementouHoje: true
    };
  }

  return {
    streakDias: 1,
    ultimaDataStreak: hoje,
    incrementouHoje: streakAtual === 0
  };
}

function calcularNivel(xp) {
  const xpSeguro = Math.max(0, Number(xp) || 0);
  const nivel = Math.floor(xpSeguro / XP_POR_NIVEL) + 1;
  const xpNoNivelAtual = xpSeguro % XP_POR_NIVEL;
  const progressoPercentual = Math.round((xpNoNivelAtual / XP_POR_NIVEL) * 100);
  const xpFaltante = XP_POR_NIVEL - xpNoNivelAtual;

  return {
    nivel,
    xpNoNivelAtual,
    progressoPercentual,
    xpFaltante
  };
}

function obterXpPorRanking(jogador, tipoRanking) {
  if (tipoRanking === 'dia') return jogador.xp_dia ?? 0;
  if (tipoRanking === 'semana') return jogador.xp_semana ?? 0;
  if (tipoRanking === 'mes') return jogador.xp_mes ?? 0;
  if (tipoRanking === 'ano') return jogador.xp_ano ?? 0;
  return jogador.xp ?? 0;
}

function normalizarPerfil(registro, diaAtual, semanaAtual, mesAtual, anoAtual) {
  const mudouDia = registro.dia_id && registro.dia_id !== diaAtual;
  const mudouSemana = registro.semana_id && registro.semana_id !== semanaAtual;
  const mudouMes = registro.mes_id && registro.mes_id !== mesAtual;
  const mudouAno = registro.ano_id && registro.ano_id !== anoAtual;

  const historicoBase =
    registro.historico_mensal && typeof registro.historico_mensal === 'object'
      ? registro.historico_mensal
      : {};

  const xpMesAtual = mudouMes ? 0 : (registro.xp_mes ?? 0);
  const tarefasMesAtual = mudouMes ? 0 : (registro.tarefas_mes ?? 0);

  return {
    ...registro,
    xp: registro.xp ?? 0,
    xp_dia: mudouDia ? 0 : (registro.xp_dia ?? 0),
    xp_semana: mudouSemana ? 0 : (registro.xp_semana ?? 0),
    xp_mes: xpMesAtual,
    xp_ano: mudouAno ? 0 : (registro.xp_ano ?? 0),
    tarefas_concluidas: registro.tarefas_concluidas ?? 0,
    tarefas_dia: mudouDia ? 0 : (registro.tarefas_dia ?? 0),
    tarefas_semana: mudouSemana ? 0 : (registro.tarefas_semana ?? 0),
    tarefas_mes: tarefasMesAtual,
    tarefas_ano: mudouAno ? 0 : (registro.tarefas_ano ?? 0),
    streak_dias: registro.streak_dias ?? 0,
    ultima_data_streak: registro.ultima_data_streak || '',
    marcos_streak_premiados: Array.isArray(registro.marcos_streak_premiados)
      ? registro.marcos_streak_premiados
      : [],
    historico_mensal: {
      ...historicoBase,
      [mesAtual]: historicoBase[mesAtual] || { xp: xpMesAtual, tarefas: tarefasMesAtual }
    },
    dia_id: diaAtual,
    semana_id: semanaAtual,
    mes_id: mesAtual,
    ano_id: anoAtual
  };
}

function ehTarefaConcluidaDeDiaAnterior(tarefa, diaAtual) {
  if (!tarefa || !tarefa.concluida) return false;
  if (tarefa.concluida_em_dia) {
    return tarefa.concluida_em_dia !== diaAtual;
  }
  const dataReferencia = tarefa.atualizada_em || tarefa.criada_em;
  if (!dataReferencia) return false;
  const diaTarefa = obterChaveDiaLocal(new Date(dataReferencia));
  return diaTarefa !== diaAtual;
}

export default function App() {
  const [usuarioLogadoId, setUsuarioLogadoId] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_SESSAO_LOCAL) || '';
    } catch {
      return '';
    }
  });
  const [carregandoSessao, setCarregandoSessao] = useState(Boolean(supabase));

  const [trilhaAtiva, setTrilhaAtiva] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_AUDIO_LOCAL) === '1';
    } catch {
      return false;
    }
  });

  const audioCtxRef = useRef(null);
  const intervaloTrilhaRef = useRef(null);
  const passoAcordeRef = useRef(0);
  const removendoIdRef = useRef(null);

  const [modoAuth, setModoAuth] = useState('login');
  const [nomeCadastro, setNomeCadastro] = useState('');
  const [handleAuth, setHandleAuth] = useState('');
  const [senhaAuth, setSenhaAuth] = useState('');
  const [erroAuth, setErroAuth] = useState('');
  const [enviandoAuth, setEnviandoAuth] = useState(false);

  const [abaAtiva, setAbaAtiva] = useState('tarefas');
  const [tipoRanking, setTipoRanking] = useState('dia');

  const anoCorrente = obterChaveAnoLocal();
  const [anoConsulta, setAnoConsulta] = useState(anoCorrente);
  const [mesSelecionadoConsulta, setMesSelecionadoConsulta] = useState(obterChaveMesLocal());

  const [perfil, setPerfil] = useState(null);
  const [tarefas, setTarefas] = useState([]);
  const [amigos, setAmigos] = useState([]);
  const [solicitacoesRecebidas, setSolicitacoesRecebidas] = useState([]);
  const [solicitacoesEnviadas, setSolicitacoesEnviadas] = useState([]);

  const [novoTitulo, setNovoTitulo] = useState('');
  const [novaDificuldade, setNovaDificuldade] = useState('Media');

  const [buscaAmigo, setBuscaAmigo] = useState('');
  const [handleBuscaConvite, setHandleBuscaConvite] = useState('');
  const [feedback, setFeedback] = useState('');
  const [jogadorSelecionado, setJogadorSelecionado] = useState(null);

  const mostrarAviso = (msg) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((atual) => (atual === msg ? '' : atual));
    }, 3600);
  };

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_AUDIO_LOCAL, trilhaAtiva ? '1' : '0');
    } catch {
      // Ignora erro de storage
    }

    const pararTrilha = () => {
      if (intervaloTrilhaRef.current) {
        clearInterval(intervaloTrilhaRef.current);
        intervaloTrilhaRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };

    if (!trilhaAtiva) {
      pararTrilha();
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const filtro = ctx.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.setValueAtTime(950, ctx.currentTime);
      filtro.connect(ctx.destination);

      audioCtxRef.current = ctx;

      const tocarAcordeSuave = () => {
        if (!audioCtxRef.current) return;
        const agora = audioCtxRef.current.currentTime;
        const acorde = ACORDES_TRILHA[passoAcordeRef.current % ACORDES_TRILHA.length];
        passoAcordeRef.current += 1;

        acorde.forEach((freq) => {
          const osc = audioCtxRef.current.createOscillator();
          const ganho = audioCtxRef.current.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, agora);

          ganho.gain.setValueAtTime(0.0008, agora);
          ganho.gain.exponentialRampToValueAtTime(0.032, agora + 0.55);
          ganho.gain.exponentialRampToValueAtTime(0.0008, agora + 2.35);

          osc.connect(ganho);
          ganho.connect(filtro);

          osc.start(agora);
          osc.stop(agora + 2.4);
        });
      };

      tocarAcordeSuave();
      intervaloTrilhaRef.current = setInterval(tocarAcordeSuave, 2200);
    } catch {
      pararTrilha();
    }

    return pararTrilha;
  }, [trilhaAtiva]);

  const carregarDadosUsuario = async (idUsuario) => {
    if (!supabase || !idUsuario) return;

    try {
      const diaAtual = obterChaveDiaLocal();
      const semanaAtual = obterChaveSegundaFeira();
      const mesAtual = obterChaveMesLocal();
      const anoAtual = obterChaveAnoLocal();

      const { data: registroPerfil, error: erroPerfil } = await supabase
        .from('perfis')
        .select('*')
        .eq('id', idUsuario)
        .maybeSingle();

      if (erroPerfil) throw erroPerfil;

      if (!registroPerfil) {
        localStorage.removeItem(CHAVE_SESSAO_LOCAL);
        setUsuarioLogadoId('');
        setPerfil(null);
        return;
      }

      const perfilNormalizado = normalizarPerfil(
        registroPerfil,
        diaAtual,
        semanaAtual,
        mesAtual,
        anoAtual
      );
      const precisouReset =
        registroPerfil.dia_id !== diaAtual ||
        registroPerfil.semana_id !== semanaAtual ||
        registroPerfil.mes_id !== mesAtual ||
        registroPerfil.ano_id !== anoAtual ||
        !registroPerfil.historico_mensal?.[mesAtual];

      if (precisouReset) {
        await supabase
          .from('perfis')
          .update({
            xp_dia: perfilNormalizado.xp_dia,
            xp_semana: perfilNormalizado.xp_semana,
            xp_mes: perfilNormalizado.xp_mes,
            xp_ano: perfilNormalizado.xp_ano,
            tarefas_dia: perfilNormalizado.tarefas_dia,
            tarefas_semana: perfilNormalizado.tarefas_semana,
            tarefas_mes: perfilNormalizado.tarefas_mes,
            tarefas_ano: perfilNormalizado.tarefas_ano,
            historico_mensal: perfilNormalizado.historico_mensal,
            dia_id: diaAtual,
            semana_id: semanaAtual,
            mes_id: mesAtual,
            ano_id: anoAtual,
            atualizado_em: new Date().toISOString()
          })
          .eq('id', idUsuario);
      }

      setPerfil(perfilNormalizado);

      const { data: listaTarefas, error: erroTarefas } = await supabase
        .from('tarefas')
        .select('*')
        .eq('usuario_id', idUsuario)
        .order('criada_em', { ascending: false });

      if (erroTarefas) throw erroTarefas;

      const todasTarefas = listaTarefas || [];
      const concluidasAntigas = todasTarefas.filter((t) =>
        ehTarefaConcluidaDeDiaAnterior(t, diaAtual)
      );
      const tarefasAtuais = todasTarefas.filter(
        (t) => !ehTarefaConcluidaDeDiaAnterior(t, diaAtual)
      );

      if (concluidasAntigas.length > 0) {
        const idsAntigos = concluidasAntigas.map((t) => t.id);
        await supabase
          .from('tarefas')
          .delete()
          .in('id', idsAntigos)
          .eq('usuario_id', idUsuario);
        mostrarAviso(
          `${concluidasAntigas.length} ${
            concluidasAntigas.length === 1
              ? 'missão concluída de ontem foi limpa'
              : 'missões concluídas de ontem foram limpas'
          }.`
        );
      }

      setTarefas(tarefasAtuais);

      const { data: relacoes, error: erroAmizades } = await supabase
        .from('amizades')
        .select('*')
        .or(`solicitante_id.eq.${idUsuario},receptor_id.eq.${idUsuario}`);

      if (erroAmizades) throw erroAmizades;

      const aceitasIds = new Set();
      const recebidas = [];
      const enviadas = [];
      const idsParaBuscar = new Set();

      (relacoes || []).forEach((rel) => {
        if (rel.status === 'aceita') {
          const outroId =
            rel.solicitante_id === idUsuario ? rel.receptor_id : rel.solicitante_id;
          aceitasIds.add(outroId);
          idsParaBuscar.add(outroId);
        } else if (rel.status === 'pendente') {
          if (rel.receptor_id === idUsuario) {
            recebidas.push(rel);
            idsParaBuscar.add(rel.solicitante_id);
          } else if (rel.solicitante_id === idUsuario) {
            enviadas.push(rel);
            idsParaBuscar.add(rel.receptor_id);
          }
        }
      });

      let perfisMap = new Map();
      if (idsParaBuscar.size > 0) {
        const { data: perfisRelacionados, error: erroPerfisRel } = await supabase
          .from('perfis')
          .select('*')
          .in('id', Array.from(idsParaBuscar));

        if (erroPerfisRel) throw erroPerfisRel;
        perfisMap = new Map((perfisRelacionados || []).map((p) => [p.id, p]));
      }

      const amigosReais = Array.from(aceitasIds)
        .map((idAmigo) => perfisMap.get(idAmigo))
        .filter(Boolean)
        .map((p) => normalizarPerfil(p, diaAtual, semanaAtual, mesAtual, anoAtual));

      setAmigos(amigosReais);

      setSolicitacoesRecebidas(
        recebidas
          .map((rel) => {
            const remetente = perfisMap.get(rel.solicitante_id);
            if (!remetente) return null;
            return {
              amizadeId: rel.id,
              perfil: remetente
            };
          })
          .filter(Boolean)
      );

      setSolicitacoesEnviadas(
        enviadas
          .map((rel) => {
            const destinatario = perfisMap.get(rel.receptor_id);
            if (!destinatario) return null;
            return {
              amizadeId: rel.id,
              perfil: destinatario
            };
          })
          .filter(Boolean)
      );
    } catch (err) {
      mostrarAviso(err.message || 'Erro ao carregar dados.');
    }
  };

  useEffect(() => {
    if (!supabase) {
      setCarregandoSessao(false);
      return;
    }

    if (usuarioLogadoId) {
      carregarDadosUsuario(usuarioLogadoId).finally(() => setCarregandoSessao(false));
    } else {
      setPerfil(null);
      setTarefas([]);
      setAmigos([]);
      setSolicitacoesRecebidas([]);
      setSolicitacoesEnviadas([]);
      setCarregandoSessao(false);
    }
  }, [usuarioLogadoId]);

  const handleAutenticar = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    setErroAuth('');
    setEnviandoAuth(true);

    try {
      const handleLimpo = formatarHandle(handleAuth, '');
      if (!handleLimpo || handleLimpo === '@') {
        throw new Error('Digite seu @usuario (ex: @henrique).');
      }

      if (!senhaAuth || senhaAuth.length < 4) {
        throw new Error('Digite uma senha com pelo menos 4 caracteres.');
      }

      const senhaHash = await gerarHashSenha(senhaAuth);

      if (modoAuth === 'cadastro') {
        const nomeLimpo = nomeCadastro.trim();
        if (!nomeLimpo) {
          throw new Error('Digite seu nome.');
        }

        const { data: existente, error: erroBusca } = await supabase
          .from('perfis')
          .select('id')
          .eq('handle', handleLimpo)
          .maybeSingle();

        if (erroBusca) throw erroBusca;

        if (existente) {
          throw new Error(`O usuário ${handleLimpo} já existe. Escolha outro ou faça login.`);
        }

        const diaAtual = obterChaveDiaLocal();
        const semanaAtual = obterChaveSegundaFeira();
        const mesAtual = obterChaveMesLocal();
        const anoAtual = obterChaveAnoLocal();

        const { data: criado, error: erroInsert } = await supabase
          .from('perfis')
          .insert({
            nome: nomeLimpo,
            handle: handleLimpo,
            senha_hash: senhaHash,
            xp: 0,
            xp_dia: 0,
            xp_semana: 0,
            xp_mes: 0,
            xp_ano: 0,
            tarefas_concluidas: 0,
            tarefas_dia: 0,
            tarefas_semana: 0,
            tarefas_mes: 0,
            tarefas_ano: 0,
            streak_dias: 0,
            ultima_data_streak: '',
            marcos_streak_premiados: [],
            historico_mensal: {
              [mesAtual]: { xp: 0, tarefas: 0 }
            },
            dia_id: diaAtual,
            semana_id: semanaAtual,
            mes_id: mesAtual,
            ano_id: anoAtual
          })
          .select('*')
          .single();

        if (erroInsert) throw erroInsert;

        localStorage.setItem(CHAVE_SESSAO_LOCAL, criado.id);
        setUsuarioLogadoId(criado.id);
        setNomeCadastro('');
        setHandleAuth('');
        setSenhaAuth('');
        mostrarAviso(`Conta ${handleLimpo} criada com sucesso!`);
      } else {
        const { data: conta, error: erroLogin } = await supabase
          .from('perfis')
          .select('*')
          .eq('handle', handleLimpo)
          .maybeSingle();

        if (erroLogin) throw erroLogin;

        if (!conta || conta.senha_hash !== senhaHash) {
          throw new Error('Usuário ou senha inválidos.');
        }

        localStorage.setItem(CHAVE_SESSAO_LOCAL, conta.id);
        setUsuarioLogadoId(conta.id);
        setHandleAuth('');
        setSenhaAuth('');
        mostrarAviso(`Bem-vindo de volta, ${conta.nome}!`);
      }
    } catch (err) {
      setErroAuth(err.message || 'Erro ao autenticar.');
    } finally {
      setEnviandoAuth(false);
    }
  };

  const sairDaConta = () => {
    localStorage.removeItem(CHAVE_SESSAO_LOCAL);
    setUsuarioLogadoId('');
    setJogadorSelecionado(null);
  };

  const adicionarTarefa = async (e) => {
    e.preventDefault();
    if (!supabase || !usuarioLogadoId || !perfil) return;

    const tituloLimpo = novoTitulo.trim();
    if (!tituloLimpo) return;

    const xpGanho = XP_POR_DIFICULDADE[novaDificuldade] || 50;

    const { data: inserida, error } = await supabase
      .from('tarefas')
      .insert({
        usuario_id: usuarioLogadoId,
        titulo: tituloLimpo,
        dificuldade: novaDificuldade,
        xp: xpGanho,
        concluida: false
      })
      .select('*')
      .single();

    if (error) {
      mostrarAviso(error.message || 'Erro ao adicionar missão.');
      return;
    }

    setTarefas((atual) => [inserida, ...atual]);
    setNovoTitulo('');
    mostrarAviso(`Nova missão adicionada (+${xpGanho} XP ao concluir).`);
  };

  const alternarConclusaoTarefa = async (tarefa) => {
    if (!supabase || !usuarioLogadoId || !perfil) return;

    const vaiConcluir = !tarefa.concluida;
    const deltaXp = vaiConcluir ? tarefa.xp : -tarefa.xp;
    const deltaConcluidas = vaiConcluir ? 1 : -1;

    const diaAtual = obterChaveDiaLocal();
    const semanaAtual = obterChaveSegundaFeira();
    const mesAtual = obterChaveMesLocal();
    const anoAtual = obterChaveAnoLocal();

    const perfilBase = normalizarPerfil(
      perfil,
      diaAtual,
      semanaAtual,
      mesAtual,
      anoAtual
    );

    let proximoStreak = perfilBase.streak_dias ?? 0;
    let proximaDataStreak = perfilBase.ultima_data_streak || '';
    let subiuStreak = false;
    let bonusMarcoXp = 0;
    let marcoAlcancado = null;

    const marcosJaPremiados = [...(perfilBase.marcos_streak_premiados || [])];

    if (vaiConcluir) {
      const resStreak = calcularNovoStreak(perfilBase, diaAtual);
      proximoStreak = resStreak.streakDias;
      proximaDataStreak = resStreak.ultimaDataStreak;
      subiuStreak = resStreak.incrementouHoje;

      const bonusDoMarco = MARCOS_STREAK_XP[proximoStreak];
      if (bonusDoMarco && !marcosJaPremiados.includes(proximoStreak)) {
        bonusMarcoXp = bonusDoMarco;
        marcoAlcancado = proximoStreak;
        marcosJaPremiados.push(proximoStreak);
      }
    }

    const variacaoTotalXp = deltaXp + bonusMarcoXp;
    const novoXp = Math.max(0, (perfilBase.xp ?? 0) + variacaoTotalXp);
    const novoXpDia = Math.max(0, (perfilBase.xp_dia ?? 0) + variacaoTotalXp);
    const novoXpSemana = Math.max(0, (perfilBase.xp_semana ?? 0) + variacaoTotalXp);
    const novoXpMes = Math.max(0, (perfilBase.xp_mes ?? 0) + variacaoTotalXp);
    const novoXpAno = Math.max(0, (perfilBase.xp_ano ?? 0) + variacaoTotalXp);

    const novasConcluidas = Math.max(0, (perfilBase.tarefas_concluidas ?? 0) + deltaConcluidas);
    const novasDia = Math.max(0, (perfilBase.tarefas_dia ?? 0) + deltaConcluidas);
    const novasSemana = Math.max(0, (perfilBase.tarefas_semana ?? 0) + deltaConcluidas);
    const novasMes = Math.max(0, (perfilBase.tarefas_mes ?? 0) + deltaConcluidas);
    const novasAno = Math.max(0, (perfilBase.tarefas_ano ?? 0) + deltaConcluidas);

    const historicoAtualizado = ajustarHistoricoMensal(
      perfilBase.historico_mensal,
      mesAtual,
      variacaoTotalXp,
      deltaConcluidas
    );

    const nivelAntes = calcularNivel(perfilBase.xp).nivel;
    const nivelDepois = calcularNivel(novoXp).nivel;

    const payloadTarefa = vaiConcluir
      ? { concluida: true, concluida_em_dia: diaAtual }
      : { concluida: false, concluida_em_dia: null };

    let { error: erroTarefa } = await supabase
      .from('tarefas')
      .update(payloadTarefa)
      .eq('id', tarefa.id)
      .eq('usuario_id', usuarioLogadoId);

    // Fallback caso a coluna concluida_em_dia ainda não exista na tabela tarefas
    if (erroTarefa && String(erroTarefa.message || '').includes('concluida_em_dia')) {
      const fallbackRes = await supabase
        .from('tarefas')
        .update({ concluida: vaiConcluir })
        .eq('id', tarefa.id)
        .eq('usuario_id', usuarioLogadoId);
      erroTarefa = fallbackRes.error;
    }

    if (erroTarefa) {
      mostrarAviso(erroTarefa.message || 'Erro ao atualizar missão.');
      return;
    }

    const { data: perfilSalvo, error: erroPerfil } = await supabase
      .from('perfis')
      .update({
        xp: novoXp,
        xp_dia: novoXpDia,
        xp_semana: novoXpSemana,
        xp_mes: novoXpMes,
        xp_ano: novoXpAno,
        tarefas_concluidas: novasConcluidas,
        tarefas_dia: novasDia,
        tarefas_semana: novasSemana,
        tarefas_mes: novasMes,
        tarefas_ano: novasAno,
        streak_dias: proximoStreak,
        ultima_data_streak: proximaDataStreak,
        marcos_streak_premiados: marcosJaPremiados,
        historico_mensal: historicoAtualizado,
        dia_id: diaAtual,
        semana_id: semanaAtual,
        mes_id: mesAtual,
        ano_id: anoAtual,
        atualizado_em: new Date().toISOString()
      })
      .eq('id', usuarioLogadoId)
      .select('*')
      .single();

    if (erroPerfil) {
      mostrarAviso(erroPerfil.message || 'Erro ao salvar XP.');
      return;
    }

    setTarefas((atual) =>
      atual.map((item) =>
        item.id === tarefa.id
          ? {
              ...item,
              concluida: vaiConcluir,
              concluida_em_dia: vaiConcluir ? diaAtual : null
            }
          : item
      )
    );
    setPerfil(normalizarPerfil(perfilSalvo, diaAtual, semanaAtual, mesAtual, anoAtual));

    if (vaiConcluir && marcoAlcancado) {
      if (nivelDepois > nivelAntes) {
        tocarSomLevelUp();
      } else {
        tocarSomConclusao();
      }
      mostrarAviso(
        `Marco de ${marcoAlcancado} dias de streak! +${tarefa.xp} XP e +${bonusMarcoXp} XP de bônus.`
      );
    } else if (vaiConcluir && nivelDepois > nivelAntes) {
      tocarSomLevelUp();
      mostrarAviso(`LEVEL UP! Você alcançou o Nível ${nivelDepois} (+${tarefa.xp} XP).`);
    } else if (vaiConcluir && subiuStreak) {
      tocarSomConclusao();
      mostrarAviso(
        `+${tarefa.xp} XP hoje! Streak em ${proximoStreak} ${proximoStreak === 1 ? 'dia' : 'dias'} seguidos.`
      );
    } else if (vaiConcluir) {
      tocarSomConclusao();
      mostrarAviso(`Missão concluída! +${tarefa.xp} XP adicionados à pontuação de hoje.`);
    } else {
      mostrarAviso(`Missão reaberta (${tarefa.xp} XP removidos).`);
    }
  };

  const removerTarefa = async (tarefa) => {
    if (!supabase || !usuarioLogadoId || !perfil || !tarefa?.id) return;
    if (removendoIdRef.current === tarefa.id) return;

    removendoIdRef.current = tarefa.id;

    try {
      const { error: erroDelete } = await supabase
        .from('tarefas')
        .delete()
        .eq('id', tarefa.id);

      if (erroDelete) {
        mostrarAviso(erroDelete.message || 'Não foi possível excluir a missão.');
        return;
      }

      setTarefas((atual) => atual.filter((item) => item.id !== tarefa.id));

      if (tarefa.concluida) {
        const diaAtual = obterChaveDiaLocal();
        const semanaAtual = obterChaveSegundaFeira();
        const mesAtual = obterChaveMesLocal();
        const anoAtual = obterChaveAnoLocal();
        const perfilBase = normalizarPerfil(
          perfil,
          diaAtual,
          semanaAtual,
          mesAtual,
          anoAtual
        );

        const { data: perfilSalvo } = await supabase
          .from('perfis')
          .update({
            xp: Math.max(0, (perfilBase.xp ?? 0) - tarefa.xp),
            xp_dia: Math.max(0, (perfilBase.xp_dia ?? 0) - tarefa.xp),
            xp_semana: Math.max(0, (perfilBase.xp_semana ?? 0) - tarefa.xp),
            xp_mes: Math.max(0, (perfilBase.xp_mes ?? 0) - tarefa.xp),
            xp_ano: Math.max(0, (perfilBase.xp_ano ?? 0) - tarefa.xp),
            tarefas_concluidas: Math.max(0, (perfilBase.tarefas_concluidas ?? 0) - 1),
            tarefas_dia: Math.max(0, (perfilBase.tarefas_dia ?? 0) - 1),
            tarefas_semana: Math.max(0, (perfilBase.tarefas_semana ?? 0) - 1),
            tarefas_mes: Math.max(0, (perfilBase.tarefas_mes ?? 0) - 1),
            tarefas_ano: Math.max(0, (perfilBase.tarefas_ano ?? 0) - 1),
            historico_mensal: ajustarHistoricoMensal(
              perfilBase.historico_mensal,
              mesAtual,
              -tarefa.xp,
              -1
            ),
            atualizado_em: new Date().toISOString()
          })
          .eq('id', usuarioLogadoId)
          .select('*')
          .single();

        if (perfilSalvo) {
          setPerfil(
            normalizarPerfil(perfilSalvo, diaAtual, semanaAtual, mesAtual, anoAtual)
          );
        }
      }

      mostrarAviso('Missão excluída.');
    } finally {
      if (removendoIdRef.current === tarefa.id) {
        removendoIdRef.current = null;
      }
    }
  };

  const enviarSolicitacaoPorHandle = async (e) => {
    e.preventDefault();
    if (!supabase || !usuarioLogadoId || !perfil) return;

    const handleBuscado = formatarHandle(handleBuscaConvite, '');
    if (!handleBuscado || handleBuscado === '@') {
      mostrarAviso('Digite o @usuario do seu amigo.');
      return;
    }

    if (handleBuscado === perfil.handle.toLowerCase()) {
      mostrarAviso('Você não pode adicionar a si mesmo.');
      return;
    }

    const { data: alvo, error: erroAlvo } = await supabase
      .from('perfis')
      .select('*')
      .eq('handle', handleBuscado)
      .maybeSingle();

    if (erroAlvo) {
      mostrarAviso(erroAlvo.message || 'Erro ao buscar jogador.');
      return;
    }

    if (!alvo) {
      mostrarAviso(`Nenhum jogador encontrado com ${handleBuscado}.`);
      return;
    }

    const jaAmigo = amigos.some((a) => a.id === alvo.id);
    if (jaAmigo) {
      mostrarAviso(`${alvo.nome} já faz parte da sua equipe.`);
      return;
    }

    const jaEnviada = solicitacoesEnviadas.some((s) => s.perfil.id === alvo.id);
    if (jaEnviada) {
      mostrarAviso(`Você já enviou convite para ${alvo.handle}.`);
      return;
    }

    const { data: criada, error: erroInsert } = await supabase
      .from('amizades')
      .insert({
        solicitante_id: usuarioLogadoId,
        receptor_id: alvo.id,
        status: 'pendente'
      })
      .select('*')
      .single();

    if (erroInsert) {
      mostrarAviso(erroInsert.message || 'Erro ao enviar convite.');
      return;
    }

    setSolicitacoesEnviadas((atual) => [
      { amizadeId: criada.id, perfil: alvo },
      ...atual
    ]);
    setHandleBuscaConvite('');
    mostrarAviso(`Convite enviado para ${alvo.nome} (${alvo.handle})!`);
  };

  const aceitarSolicitacao = async (item) => {
    if (!supabase || !usuarioLogadoId) return;

    const { error } = await supabase
      .from('amizades')
      .update({ status: 'aceita' })
      .eq('id', item.amizadeId)
      .eq('receptor_id', usuarioLogadoId);

    if (error) {
      mostrarAviso(error.message || 'Erro ao aceitar convite.');
      return;
    }

    const diaAtual = obterChaveDiaLocal();
    const semanaAtual = obterChaveSegundaFeira();
    const mesAtual = obterChaveMesLocal();
    const anoAtual = obterChaveAnoLocal();

    setSolicitacoesRecebidas((atual) =>
      atual.filter((s) => s.amizadeId !== item.amizadeId)
    );
    setAmigos((atual) => [
      ...atual,
      normalizarPerfil(item.perfil, diaAtual, semanaAtual, mesAtual, anoAtual)
    ]);
    mostrarAviso(`${item.perfil.nome} entrou para o seu ranking de amigos!`);
  };

  const removerRelacaoAmizade = async (amizadeId, nomeOuHandle, tipoLista) => {
    if (!supabase || !usuarioLogadoId) return;

    const { error } = await supabase.from('amizades').delete().eq('id', amizadeId);

    if (error) {
      mostrarAviso(error.message || 'Erro ao remover.');
      return;
    }

    if (tipoLista === 'recebida') {
      setSolicitacoesRecebidas((atual) => atual.filter((s) => s.amizadeId !== amizadeId));
    } else if (tipoLista === 'enviada') {
      setSolicitacoesEnviadas((atual) => atual.filter((s) => s.amizadeId !== amizadeId));
    }

    mostrarAviso(`Removido: ${nomeOuHandle}.`);
  };

  const fundoGamer = {
    minHeight: '100vh',
    width: '100%',
    boxSizing: 'border-box',
    background:
      'radial-gradient(circle at top right, rgba(139, 92, 246, 0.16), transparent 42%), radial-gradient(circle at bottom left, rgba(16, 185, 129, 0.12), transparent 45%), #090c14',
    color: '#f8fafc',
    padding: '1.5rem 1.25rem 3.5rem',
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
  };

  if (carregandoSessao) {
    return (
      <div
        style={{
          ...fundoGamer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: '#a5b4fc'
        }}
      >
        Carregando perfil do jogador...
      </div>
    );
  }

  if (!supabase) {
    return (
      <div
        style={{
          ...fundoGamer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <div
          style={{
            maxWidth: '520px',
            backgroundColor: '#111625',
            border: '1px solid rgba(129, 140, 248, 0.35)',
            borderRadius: '18px',
            padding: '1.6rem',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)'
          }}
        >
          <h2 style={{ marginTop: 0 }}>Configure o Supabase (.env)</h2>
          <p style={{ color: '#94a3b8', lineHeight: 1.55 }}>
            Crie o arquivo <strong>.env</strong> na raiz do projeto com{' '}
            <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> e reinicie o{' '}
            <code>npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  if (!usuarioLogadoId || !perfil) {
    return (
      <div
        style={{
          ...fundoGamer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '430px',
            backgroundColor: '#111625',
            border: '1px solid rgba(129, 140, 248, 0.3)',
            borderRadius: '20px',
            padding: '1.75rem',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)'
          }}
        >
          <div
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#34d399',
              marginBottom: '0.4rem'
            }}
          >
            QUEST TASKS · ARENA DE MISSÕES
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.45rem',
              backgroundColor: '#090c14',
              padding: '0.35rem',
              borderRadius: '12px',
              border: '1px solid #1e293b',
              marginBottom: '1.3rem'
            }}
          >
            <button
              type="button"
              onClick={() => {
                setModoAuth('login');
                setErroAuth('');
              }}
              style={{
                padding: '0.58rem',
                borderRadius: '9px',
                border: 'none',
                background:
                  modoAuth === 'login'
                    ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                    : 'transparent',
                color: modoAuth === 'login' ? '#ffffff' : '#94a3b8',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setModoAuth('cadastro');
                setErroAuth('');
              }}
              style={{
                padding: '0.58rem',
                borderRadius: '9px',
                border: 'none',
                background:
                  modoAuth === 'cadastro'
                    ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                    : 'transparent',
                color: modoAuth === 'cadastro' ? '#ffffff' : '#94a3b8',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Criar conta
            </button>
          </div>

          <h1 style={{ margin: '0 0 0.35rem', fontSize: '1.5rem', fontWeight: 800 }}>
            {modoAuth === 'login' ? 'Acessar Jogador' : 'Registrar Jogador'}
          </h1>
          <p style={{ margin: '0 0 1.15rem', color: '#94a3b8', fontSize: '0.88rem' }}>
            {modoAuth === 'login'
              ? 'Entre com seu @usuario e senha para jogar.'
              : 'Crie seu @usuario e senha para ganhar XP e competir com amigos.'}
          </p>

          {feedback && (
            <div
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                color: '#a7f3d0',
                padding: '0.7rem 0.9rem',
                borderRadius: '12px',
                marginBottom: '1rem',
                fontSize: '0.85rem',
                fontWeight: 600
              }}
            >
              {feedback}
            </div>
          )}

          {erroAuth && (
            <div
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid rgba(248, 113, 113, 0.5)',
                color: '#fecaca',
                padding: '0.7rem 0.9rem',
                borderRadius: '12px',
                marginBottom: '1rem',
                fontSize: '0.85rem',
                fontWeight: 600
              }}
            >
              {erroAuth}
            </div>
          )}

          <form
            onSubmit={handleAutenticar}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
          >
            {modoAuth === 'cadastro' && (
              <input
                type="text"
                required
                value={nomeCadastro}
                onChange={(e) => setNomeCadastro(e.target.value)}
                placeholder="Nome do jogador"
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '11px',
                  border: '1px solid #253047',
                  backgroundColor: '#090c14',
                  color: '#f8fafc'
                }}
              />
            )}

            <input
              type="text"
              required
              value={handleAuth}
              onChange={(e) => setHandleAuth(e.target.value)}
              placeholder="@usuario (ex: @henrique)"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '11px',
                border: '1px solid #253047',
                backgroundColor: '#090c14',
                color: '#f8fafc'
              }}
            />

            <input
              type="password"
              required
              minLength={4}
              value={senhaAuth}
              onChange={(e) => setSenhaAuth(e.target.value)}
              placeholder="Senha (mínimo 4 caracteres)"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '11px',
                border: '1px solid #253047',
                backgroundColor: '#090c14',
                color: '#f8fafc'
              }}
            />

            <button
              type="submit"
              disabled={enviandoAuth}
              style={{
                marginTop: '0.3rem',
                padding: '0.8rem 1rem',
                borderRadius: '11px',
                border: 'none',
                background: 'linear-gradient(135deg, #22c55e, #10b981)',
                color: '#042f1a',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: enviandoAuth ? 'wait' : 'pointer',
                boxShadow: '0 8px 24px rgba(16, 185, 129, 0.25)'
              }}
            >
              {enviandoAuth
                ? 'Conectando...'
                : modoAuth === 'login'
                  ? 'Entrar na Arena'
                  : 'Criar Conta'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const diaAtual = obterChaveDiaLocal();
  const semanaAtual = obterChaveSegundaFeira();
  const mesAtual = obterChaveMesLocal();
  const anoAtual = obterChaveAnoLocal();

  const infoPerfil = calcularNivel(perfil.xp);

  const rankingOrdenado = [perfil, ...amigos].sort(
    (a, b) => obterXpPorRanking(b, tipoRanking) - obterXpPorRanking(a, tipoRanking)
  );

  const amigosFiltrados = amigos.filter((a) => {
    if (!buscaAmigo.trim()) return true;
    const q = buscaAmigo.trim().toLowerCase();
    return a.nome.toLowerCase().includes(q) || a.handle.toLowerCase().includes(q);
  });

  const streakAtual = perfil.streak_dias ?? 0;
  const proximoMarco = [3, 7, 14].find((m) => streakAtual < m);

  const anosDisponiveis = Array.from(
    new Set([
      anoAtual,
      ...Object.keys(perfil.historico_mensal || {}).map((chave) => chave.slice(0, 4))
    ])
  )
    .filter(Boolean)
    .sort((a, b) => Number(b) - Number(a));

  const mesesDoAnoSelecionado = listarMesesDoAno(perfil.historico_mensal, anoConsulta);
  const dadosMesConsultado = perfil.historico_mensal?.[mesSelecionadoConsulta] || {
    xp: 0,
    tarefas: 0
  };

  const missoesPendentes = tarefas.filter((t) => !t.concluida).length;
  const missoesConcluidas = tarefas.filter((t) => t.concluida).length;

  return (
    <div style={fundoGamer}>
      <div style={{ maxWidth: '980px', margin: '0 auto' }}>
        <header
          style={{
            backgroundColor: '#111625',
            border: '1px solid rgba(129, 140, 248, 0.28)',
            borderRadius: '20px',
            padding: '1.45rem',
            marginBottom: '1.25rem',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1.25rem'
          }}
        >
          <div style={{ flex: '1 1 340px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.73rem',
                fontWeight: 800,
                color: '#a5b4fc',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                border: '1px solid rgba(99, 102, 241, 0.28)'
              }}
            >
              <span>HUD DO JOGADOR</span>
              <span>·</span>
              <span>Dia {diaAtual}</span>
              <span>·</span>
              <span>Sem {semanaAtual}</span>
              <span>·</span>
              <span>{mesAtual}</span>
            </div>

            <h1 style={{ margin: '0.45rem 0 0.35rem', fontSize: '1.7rem', fontWeight: 800 }}>
              {perfil.nome}{' '}
              <span style={{ fontSize: '0.95rem', color: '#94a3b8', fontWeight: 500 }}>
                {perfil.handle}
              </span>
            </h1>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                marginTop: '0.45rem',
                flexWrap: 'wrap'
              }}
            >
              <span
                style={{
                  background: 'linear-gradient(135deg, #4f46e5, #8b5cf6)',
                  color: '#ffffff',
                  fontWeight: 800,
                  padding: '0.28rem 0.78rem',
                  borderRadius: '999px',
                  fontSize: '0.84rem',
                  letterSpacing: '0.04em',
                  boxShadow: '0 0 18px rgba(139, 92, 246, 0.35)'
                }}
              >
                LVL {infoPerfil.nivel}
              </span>

              <span
                style={{
                  backgroundColor: 'rgba(34, 197, 94, 0.15)',
                  border: '1px solid rgba(74, 222, 128, 0.45)',
                  color: '#4ade80',
                  fontWeight: 800,
                  padding: '0.25rem 0.7rem',
                  borderRadius: '999px',
                  fontSize: '0.86rem'
                }}
              >
                HOJE: {perfil.xp_dia ?? 0} XP
              </span>

              <span
                style={{
                  backgroundColor: 'rgba(251, 191, 36, 0.14)',
                  border: '1px solid rgba(251, 191, 36, 0.4)',
                  color: '#fcd34d',
                  fontWeight: 800,
                  padding: '0.25rem 0.7rem',
                  borderRadius: '999px',
                  fontSize: '0.86rem'
                }}
              >
                {perfil.xp ?? 0} XP TOTAL
              </span>

              <span
                style={{
                  backgroundColor: 'rgba(249, 115, 22, 0.16)',
                  border: '1px solid rgba(249, 115, 22, 0.45)',
                  color: '#fdba74',
                  fontWeight: 800,
                  padding: '0.25rem 0.7rem',
                  borderRadius: '999px',
                  fontSize: '0.84rem'
                }}
              >
                STREAK {streakAtual} {streakAtual === 1 ? 'DIA' : 'DIAS'}
              </span>

              {proximoMarco && (
                <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                  Bônus {proximoMarco}d: +{MARCOS_STREAK_XP[proximoMarco]} XP
                </span>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '0.5rem',
                marginTop: '0.8rem'
              }}
            >
              <div
                style={{
                  backgroundColor: '#090c14',
                  border: '1px solid rgba(74, 222, 128, 0.35)',
                  borderRadius: '10px',
                  padding: '0.45rem 0.65rem',
                  fontSize: '0.8rem'
                }}
              >
                <div style={{ color: '#4ade80', fontSize: '0.7rem', fontWeight: 700 }}>HOJE</div>
                <strong style={{ color: '#f8fafc' }}>{perfil.xp_dia ?? 0} XP</strong>{' '}
                <span style={{ color: '#64748b' }}>({perfil.tarefas_dia ?? 0})</span>
              </div>

              <div
                style={{
                  backgroundColor: '#090c14',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '0.45rem 0.65rem',
                  fontSize: '0.8rem'
                }}
              >
                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700 }}>SEMANA</div>
                <strong style={{ color: '#f8fafc' }}>{perfil.xp_semana ?? 0} XP</strong>{' '}
                <span style={{ color: '#64748b' }}>({perfil.tarefas_semana ?? 0})</span>
              </div>

              <div
                style={{
                  backgroundColor: '#090c14',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '0.45rem 0.65rem',
                  fontSize: '0.8rem'
                }}
              >
                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700 }}>MÊS</div>
                <strong style={{ color: '#f8fafc' }}>{perfil.xp_mes ?? 0} XP</strong>{' '}
                <span style={{ color: '#64748b' }}>({perfil.tarefas_mes ?? 0})</span>
              </div>

              <div
                style={{
                  backgroundColor: '#090c14',
                  border: '1px solid #1e293b',
                  borderRadius: '10px',
                  padding: '0.45rem 0.65rem',
                  fontSize: '0.8rem'
                }}
              >
                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700 }}>ANO</div>
                <strong style={{ color: '#f8fafc' }}>{perfil.xp_ano ?? 0} XP</strong>{' '}
                <span style={{ color: '#64748b' }}>({perfil.tarefas_ano ?? 0})</span>
              </div>
            </div>

            <div style={{ marginTop: '0.85rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.76rem',
                  color: '#cbd5e1',
                  fontWeight: 700,
                  marginBottom: '0.32rem'
                }}
              >
                <span>BARRA DE XP · PRÓXIMO NÍVEL ({infoPerfil.nivel + 1})</span>
                <span style={{ color: '#a5b4fc' }}>
                  {infoPerfil.xpNoNivelAtual}/{XP_POR_NIVEL} XP ({infoPerfil.progressoPercentual}%)
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '12px',
                  backgroundColor: '#090c14',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  border: '1px solid #1e293b',
                  padding: '1px'
                }}
              >
                <div
                  style={{
                    width: `${infoPerfil.progressoPercentual}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: 'linear-gradient(90deg, #4f46e5, #8b5cf6, #22c55e)',
                    boxShadow: '0 0 14px rgba(139, 92, 246, 0.55)',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
            </div>
          </div>

          <nav
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              minWidth: '175px'
            }}
          >
            <button
              type="button"
              onClick={() => setAbaAtiva('tarefas')}
              style={{
                padding: '0.68rem 1rem',
                borderRadius: '12px',
                border:
                  abaAtiva === 'tarefas'
                    ? '1px solid rgba(165, 180, 252, 0.6)'
                    : '1px solid #1e293b',
                background:
                  abaAtiva === 'tarefas'
                    ? 'linear-gradient(135deg, #4f46e5, #7c3aed)'
                    : '#090c14',
                color: '#ffffff',
                fontWeight: 800,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              Missões ({missoesPendentes})
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva('ranking')}
              style={{
                padding: '0.68rem 1rem',
                borderRadius: '12px',
                border:
                  abaAtiva === 'ranking'
                    ? '1px solid rgba(251, 191, 36, 0.6)'
                    : '1px solid #1e293b',
                background:
                  abaAtiva === 'ranking'
                    ? 'linear-gradient(135deg, #d97706, #f59e0b)'
                    : '#090c14',
                color: abaAtiva === 'ranking' ? '#111827' : '#ffffff',
                fontWeight: 800,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              Ranking ({rankingOrdenado.length})
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva('amigos')}
              style={{
                padding: '0.68rem 1rem',
                borderRadius: '12px',
                border:
                  abaAtiva === 'amigos'
                    ? '1px solid rgba(52, 211, 153, 0.6)'
                    : '1px solid #1e293b',
                background:
                  abaAtiva === 'amigos'
                    ? 'linear-gradient(135deg, #059669, #10b981)'
                    : '#090c14',
                color: abaAtiva === 'amigos' ? '#042f1a' : '#ffffff',
                fontWeight: 800,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              Amigos ({solicitacoesRecebidas.length})
            </button>

            <button
              type="button"
              onClick={() => setTrilhaAtiva((atual) => !atual)}
              style={{
                padding: '0.58rem 1rem',
                borderRadius: '12px',
                border: trilhaAtiva
                  ? '1px solid rgba(52, 211, 153, 0.5)'
                  : '1px solid #253047',
                backgroundColor: trilhaAtiva
                  ? 'rgba(16, 185, 129, 0.14)'
                  : '#090c14',
                color: trilhaAtiva ? '#6ee7b7' : '#cbd5e1',
                fontWeight: 700,
                fontSize: '0.84rem',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              {trilhaAtiva ? 'Trilha: Ligada' : 'Trilha: Mudo'}
            </button>

            <button
              type="button"
              onClick={sairDaConta}
              style={{
                padding: '0.58rem 1rem',
                borderRadius: '12px',
                border: '1px solid rgba(248, 113, 113, 0.3)',
                backgroundColor: 'rgba(185, 28, 28, 0.14)',
                color: '#fca5a5',
                fontWeight: 700,
                fontSize: '0.85rem',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              Sair da Conta
            </button>
          </nav>
        </header>

        {feedback && (
          <div
            style={{
              backgroundColor: 'rgba(79, 70, 229, 0.2)',
              border: '1px solid rgba(129, 140, 248, 0.6)',
              color: '#e0e7ff',
              padding: '0.78rem 1.05rem',
              borderRadius: '13px',
              marginBottom: '1.15rem',
              fontSize: '0.9rem',
              fontWeight: 700,
              boxShadow: '0 8px 24px rgba(79, 70, 229, 0.18)'
            }}
          >
            {feedback}
          </div>
        )}

        {abaAtiva === 'tarefas' && (
          <section
            style={{
              backgroundColor: '#111625',
              border: '1px solid rgba(129, 140, 248, 0.22)',
              borderRadius: '20px',
              padding: '1.45rem',
              boxShadow: '0 18px 45px rgba(0, 0, 0, 0.38)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                marginBottom: '0.95rem'
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                Quadro de Missões
              </h2>
              <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>
                Ativas: <strong style={{ color: '#f8fafc' }}>{missoesPendentes}</strong> ·
                Concluídas hoje:{' '}
                <strong style={{ color: '#4ade80' }}>{missoesConcluidas}</strong> (limpam ao virar o
                dia)
              </span>
            </div>

            <form
              onSubmit={adicionarTarefa}
              style={{
                display: 'flex',
                gap: '0.65rem',
                flexWrap: 'wrap',
                marginBottom: '1.4rem',
                backgroundColor: '#090c14',
                padding: '0.75rem',
                borderRadius: '14px',
                border: '1px solid #1e293b'
              }}
            >
              <input
                type="text"
                value={novoTitulo}
                onChange={(e) => setNovoTitulo(e.target.value)}
                placeholder="Digite uma nova missão (ex: Treinar, estudar, finalizar projeto)..."
                style={{
                  flex: '2 1 250px',
                  padding: '0.72rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid #253047',
                  backgroundColor: '#111625',
                  color: '#f8fafc'
                }}
              />

              <select
                value={novaDificuldade}
                onChange={(e) => setNovaDificuldade(e.target.value)}
                style={{
                  padding: '0.72rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid #253047',
                  backgroundColor: '#111625',
                  color: '#f8fafc',
                  fontWeight: 700
                }}
              >
                <option value="Facil">Fácil (+25 XP)</option>
                <option value="Media">Média (+50 XP)</option>
                <option value="Dificil">Difícil (+100 XP)</option>
              </select>

              <button
                type="submit"
                style={{
                  padding: '0.72rem 1.25rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #22c55e, #10b981)',
                  color: '#042f1a',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                + Criar Missão
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {tarefas.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '1.5rem',
                    borderRadius: '14px',
                    backgroundColor: '#090c14',
                    border: '1px dashed #253047',
                    color: '#94a3b8'
                  }}
                >
                  Nenhuma missão ativa no momento. Crie uma missão acima para ganhar XP!
                </div>
              ) : (
                tarefas.map((tarefa) => {
                  const dif = ESTILO_DIFICULDADE[tarefa.dificuldade] || ESTILO_DIFICULDADE.Media;
                  return (
                    <div
                      key={tarefa.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.8rem',
                        padding: '0.88rem 1rem',
                        borderRadius: '14px',
                        backgroundColor: tarefa.concluida
                          ? 'rgba(15, 23, 42, 0.55)'
                          : '#090c14',
                        border: tarefa.concluida
                          ? '1px solid rgba(52, 211, 153, 0.25)'
                          : '1px solid #1e293b',
                        opacity: tarefa.concluida ? 0.78 : 1
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.8rem',
                          cursor: 'pointer',
                          flex: 1
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={tarefa.concluida}
                          onChange={() => alternarConclusaoTarefa(tarefa)}
                          style={{
                            width: '19px',
                            height: '19px',
                            accentColor: '#22c55e',
                            cursor: 'pointer'
                          }}
                        />
                        <div>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: '0.98rem',
                              textDecoration: tarefa.concluida ? 'line-through' : 'none',
                              color: tarefa.concluida ? '#94a3b8' : '#f8fafc'
                            }}
                          >
                            {tarefa.titulo}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              marginTop: '0.3rem',
                              flexWrap: 'wrap'
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.73rem',
                                fontWeight: 800,
                                padding: '0.14rem 0.52rem',
                                borderRadius: '999px',
                                color: dif.corTexto,
                                backgroundColor: dif.corFundo,
                                border: `1px solid ${dif.corBorda}`
                              }}
                            >
                              {dif.rotulo}
                            </span>
                            <span
                              style={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                color: '#fbbf24'
                              }}
                            >
                              +{tarefa.xp} XP
                            </span>
                            {tarefa.concluida && (
                              <span
                                style={{
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  color: '#4ade80'
                                }}
                              >
                                · Concluída hoje
                              </span>
                            )}
                          </div>
                        </div>
                      </label>

                      <button
                        type="button"
                        onClick={() => removerTarefa(tarefa)}
                        style={{
                          padding: '0.45rem 0.78rem',
                          borderRadius: '9px',
                          border: '1px solid rgba(248, 113, 113, 0.35)',
                          backgroundColor: 'rgba(185, 28, 28, 0.18)',
                          color: '#fca5a5',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div
              style={{
                marginTop: '1.7rem',
                paddingTop: '1.3rem',
                borderTop: '1px solid #1e293b'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '0.9rem'
                }}
              >
                <div>
                  <h3 style={{ margin: '0 0 0.2rem', fontSize: '1.08rem', fontWeight: 800 }}>
                    Registro de Temporadas Mensais ({anoConsulta})
                  </h3>
                  <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
                    Mês selecionado ({mesSelecionadoConsulta}):{' '}
                    <strong style={{ color: '#fbbf24' }}>{dadosMesConsultado.xp ?? 0} XP</strong> ·{' '}
                    {dadosMesConsultado.tarefas ?? 0} missões
                  </div>
                </div>

                <select
                  value={anoConsulta}
                  onChange={(e) => {
                    const novoAno = e.target.value;
                    setAnoConsulta(novoAno);
                    setMesSelecionadoConsulta(`${novoAno}-01`);
                  }}
                  style={{
                    padding: '0.5rem 0.8rem',
                    borderRadius: '9px',
                    border: '1px solid #253047',
                    backgroundColor: '#090c14',
                    color: '#f8fafc',
                    fontWeight: 700
                  }}
                >
                  {anosDisponiveis.map((anoItem) => (
                    <option key={anoItem} value={anoItem}>
                      Temporada {anoItem}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))',
                  gap: '0.6rem'
                }}
              >
                {mesesDoAnoSelecionado.map((itemMes) => {
                  const selecionado = mesSelecionadoConsulta === itemMes.chave;
                  const ehMesAtual = itemMes.chave === mesAtual;

                  return (
                    <button
                      key={itemMes.chave}
                      type="button"
                      onClick={() => setMesSelecionadoConsulta(itemMes.chave)}
                      style={{
                        textAlign: 'left',
                        padding: '0.7rem 0.8rem',
                        borderRadius: '12px',
                        border: selecionado
                          ? '1px solid #818cf8'
                          : ehMesAtual
                            ? '1px solid rgba(52, 211, 153, 0.45)'
                            : '1px solid #1e293b',
                        backgroundColor: selecionado
                          ? 'rgba(99, 102, 241, 0.18)'
                          : '#090c14',
                        color: '#f8fafc',
                        cursor: 'pointer'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.78rem',
                          color: '#94a3b8'
                        }}
                      >
                        <strong>{itemMes.rotulo}</strong>
                        <span style={{ color: ehMesAtual ? '#34d399' : '#64748b', fontWeight: 700 }}>
                          {ehMesAtual ? 'ATUAL' : itemMes.mes}
                        </span>
                      </div>
                      <div style={{ color: '#fbbf24', fontWeight: 800, marginTop: '0.28rem' }}>
                        {itemMes.xp} XP
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {itemMes.tarefas} {itemMes.tarefas === 1 ? 'missão' : 'missões'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {abaAtiva === 'ranking' && (
          <section
            style={{
              backgroundColor: '#111625',
              border: '1px solid rgba(251, 191, 36, 0.25)',
              borderRadius: '20px',
              padding: '1.45rem',
              boxShadow: '0 18px 45px rgba(0, 0, 0, 0.38)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '0.8rem'
              }}
            >
              <div>
                <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.25rem', fontWeight: 800 }}>
                  Placar de Líderes
                </h2>
                <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.88rem' }}>
                  Classificação por:{' '}
                  <strong style={{ color: '#fbbf24' }}>
                    {tipoRanking === 'dia'
                      ? 'XP do Dia'
                      : tipoRanking === 'total'
                        ? 'XP Total'
                        : tipoRanking === 'semana'
                          ? 'XP da Semana'
                          : tipoRanking === 'mes'
                            ? 'XP do Mês'
                            : 'XP do Ano'}
                  </strong>
                  . Clique em um jogador para inspecionar estatísticas.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {[
                  { id: 'dia', rotulo: 'Dia' },
                  { id: 'total', rotulo: 'Total' },
                  { id: 'semana', rotulo: 'Semana' },
                  { id: 'mes', rotulo: 'Mês' },
                  { id: 'ano', rotulo: 'Ano' }
                ].map((opcao) => {
                  const ativo = tipoRanking === opcao.id;
                  return (
                    <button
                      key={opcao.id}
                      type="button"
                      onClick={() => setTipoRanking(opcao.id)}
                      style={{
                        padding: '0.45rem 0.82rem',
                        borderRadius: '9px',
                        border: ativo ? 'none' : '1px solid #253047',
                        backgroundColor: ativo ? '#fbbf24' : '#090c14',
                        color: ativo ? '#111827' : '#cbd5e1',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      {opcao.rotulo}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem', marginTop: '0.9rem' }}>
              {rankingOrdenado.map((jogador, indice) => {
                const dadosNivel = calcularNivel(jogador.xp);
                const ehVoce = jogador.id === perfil.id;
                const selecionado = jogadorSelecionado?.id === jogador.id;
                const xpD = jogador.xp_dia ?? 0;
                const xpSem = jogador.xp_semana ?? 0;
                const xpM = jogador.xp_mes ?? 0;
                const xpA = jogador.xp_ano ?? 0;
                const xpDestaque = obterXpPorRanking(jogador, tipoRanking);

                const corPosicao =
                  indice === 0
                    ? '#fbbf24'
                    : indice === 1
                      ? '#e2e8f0'
                      : indice === 2
                        ? '#f59e0b'
                        : '#64748b';

                return (
                  <div
                    key={jogador.id}
                    onClick={() => setJogadorSelecionado(selecionado ? null : jogador)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.9rem 1.05rem',
                      borderRadius: '14px',
                      backgroundColor: ehVoce
                        ? 'rgba(99, 102, 241, 0.15)'
                        : '#090c14',
                      border: `1px solid ${
                        ehVoce
                          ? 'rgba(129, 140, 248, 0.55)'
                          : indice === 0
                            ? 'rgba(251, 191, 36, 0.4)'
                            : '#1e293b'
                      }`,
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                      <div
                        style={{
                          minWidth: '38px',
                          height: '38px',
                          borderRadius: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#111625',
                          border: `1px solid ${corPosicao}`,
                          color: corPosicao,
                          fontWeight: 900,
                          fontSize: '0.95rem'
                        }}
                      >
                        #{indice + 1}
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                          {jogador.nome}{' '}
                          <span style={{ fontWeight: 500, color: '#94a3b8', fontSize: '0.84rem' }}>
                            {jogador.handle}
                          </span>
                          {ehVoce && (
                            <span
                              style={{
                                marginLeft: '0.5rem',
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                padding: '0.12rem 0.45rem',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(99, 102, 241, 0.25)',
                                color: '#c7d2fe'
                              }}
                            >
                              VOCÊ
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                          LVL {dadosNivel.nivel} · Streak {jogador.streak_dias ?? 0}d · Hoje: {xpD} XP ·
                          Total: {jogador.xp ?? 0} XP · Sem: {xpSem} XP · Mês: {xpM} XP · Ano: {xpA} XP
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ color: '#fbbf24', fontSize: '1.1rem', fontWeight: 900 }}>
                        {xpDestaque} XP
                      </strong>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {selecionado ? 'Fechar stats' : 'Ver stats'}
                      </div>
                    </div>

                    {selecionado && (
                      <div
                        style={{
                          width: '100%',
                          paddingTop: '0.8rem',
                          marginTop: '0.25rem',
                          borderTop: '1px solid #1e293b',
                          fontSize: '0.85rem',
                          color: '#cbd5e1',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '1rem'
                        }}
                      >
                        <span>
                          <strong>Hoje:</strong> {xpD} XP ({jogador.tarefas_dia ?? 0} missões)
                        </span>
                        <span>
                          <strong>Nível:</strong> {dadosNivel.nivel} (faltam{' '}
                          {dadosNivel.xpFaltante} XP para o LVL {dadosNivel.nivel + 1})
                        </span>
                        <span>
                          <strong>Streak:</strong> {jogador.streak_dias ?? 0}{' '}
                          {(jogador.streak_dias ?? 0) === 1 ? 'dia' : 'dias'}
                        </span>
                        <span>
                          <strong>Missões concluídas:</strong> {jogador.tarefas_concluidas ?? 0}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {abaAtiva === 'amigos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <section
              style={{
                backgroundColor: '#111625',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                borderRadius: '20px',
                padding: '1.4rem'
              }}
            >
              <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.15rem', fontWeight: 800 }}>
                Convidar Jogador por @usuario
              </h2>

              <form
                onSubmit={enviarSolicitacaoPorHandle}
                style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}
              >
                <input
                  type="text"
                  value={handleBuscaConvite}
                  onChange={(e) => setHandleBuscaConvite(e.target.value)}
                  placeholder="Digite o @usuario do seu amigo (ex: @pedro)"
                  style={{
                    flex: '1 1 230px',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '11px',
                    border: '1px solid #253047',
                    backgroundColor: '#090c14',
                    color: '#f8fafc'
                  }}
                />

                <button
                  type="submit"
                  style={{
                    padding: '0.7rem 1.2rem',
                    borderRadius: '11px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    color: '#ffffff',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  Enviar Convite
                </button>
              </form>
            </section>

            <section
              style={{
                backgroundColor: '#111625',
                border: '1px solid #1e293b',
                borderRadius: '20px',
                padding: '1.4rem'
              }}
            >
              <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.15rem', fontWeight: 800 }}>
                Convites Pendentes ({solicitacoesRecebidas.length + solicitacoesEnviadas.length})
              </h2>

              {solicitacoesRecebidas.length === 0 && solicitacoesEnviadas.length === 0 ? (
                <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.9rem' }}>
                  Nenhum convite pendente no momento.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {solicitacoesRecebidas.map((sol) => (
                    <div
                      key={sol.amizadeId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        borderRadius: '12px',
                        backgroundColor: '#090c14',
                        border: '1px solid #1e293b'
                      }}
                    >
                      <div>
                        <strong>{sol.perfil.nome}</strong>{' '}
                        <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                          {sol.perfil.handle} · LVL {calcularNivel(sol.perfil.xp).nivel} ·{' '}
                          {sol.perfil.xp ?? 0} XP
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() => aceitarSolicitacao(sol)}
                          style={{
                            padding: '0.45rem 0.85rem',
                            borderRadius: '9px',
                            border: 'none',
                            backgroundColor: '#22c55e',
                            color: '#042f1a',
                            fontWeight: 800,
                            cursor: 'pointer'
                          }}
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            removerRelacaoAmizade(sol.amizadeId, sol.perfil.nome, 'recebida')
                          }
                          style={{
                            padding: '0.45rem 0.85rem',
                            borderRadius: '9px',
                            border: '1px solid #253047',
                            backgroundColor: '#111625',
                            color: '#cbd5e1',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  ))}

                  {solicitacoesEnviadas.map((sol) => (
                    <div
                      key={sol.amizadeId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        borderRadius: '12px',
                        backgroundColor: '#090c14',
                        border: '1px solid #1e293b'
                      }}
                    >
                      <div>
                        <strong>{sol.perfil.nome}</strong>{' '}
                        <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
                          {sol.perfil.handle} · Convite enviado (aguardando aceite)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          removerRelacaoAmizade(sol.amizadeId, sol.perfil.nome, 'enviada')
                        }
                        style={{
                          padding: '0.4rem 0.75rem',
                          borderRadius: '9px',
                          border: '1px solid #253047',
                          backgroundColor: '#111625',
                          color: '#94a3b8',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section
              style={{
                backgroundColor: '#111625',
                border: '1px solid #1e293b',
                borderRadius: '20px',
                padding: '1.4rem'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '0.95rem'
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                  Equipe de Amigos ({amigosFiltrados.length})
                </h2>

                <input
                  type="search"
                  value={buscaAmigo}
                  onChange={(e) => setBuscaAmigo(e.target.value)}
                  placeholder="Filtrar por nome ou @..."
                  style={{
                    padding: '0.52rem 0.8rem',
                    borderRadius: '10px',
                    border: '1px solid #253047',
                    backgroundColor: '#090c14',
                    color: '#f8fafc',
                    minWidth: '210px'
                  }}
                />
              </div>

              {amigosFiltrados.length === 0 ? (
                <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.9rem' }}>
                  Nenhum amigo conectado ainda. Envie um convite pelo @usuario acima.
                </p>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))',
                    gap: '0.85rem'
                  }}
                >
                  {amigosFiltrados.map((amigo) => {
                    const dadosNivel = calcularNivel(amigo.xp);
                    return (
                      <article
                        key={amigo.id}
                        style={{
                          backgroundColor: '#090c14',
                          border: '1px solid #1e293b',
                          borderRadius: '14px',
                          padding: '1rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem'
                        }}
                      >
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>{amigo.nome}</div>
                        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{amigo.handle}</div>
                        <div
                          style={{
                            display: 'flex',
                            gap: '0.45rem',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            marginTop: '0.2rem'
                          }}
                        >
                          <span
                            style={{
                              backgroundColor: 'rgba(99, 102, 241, 0.2)',
                              border: '1px solid rgba(129, 140, 248, 0.4)',
                              color: '#c7d2fe',
                              padding: '0.18rem 0.55rem',
                              borderRadius: '999px',
                              fontSize: '0.76rem',
                              fontWeight: 800
                            }}
                          >
                            LVL {dadosNivel.nivel}
                          </span>
                          <strong style={{ color: '#fbbf24', fontSize: '0.9rem' }}>
                            {amigo.xp ?? 0} XP
                          </strong>
                          <span style={{ color: '#fdba74', fontSize: '0.78rem', fontWeight: 800 }}>
                            {amigo.streak_dias ?? 0}d streak
                          </span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                          Hoje: {amigo.xp_dia ?? 0} XP · Sem: {amigo.xp_semana ?? 0} XP · Mês:{' '}
                          {amigo.xp_mes ?? 0} XP · Ano: {amigo.xp_ano ?? 0} XP
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
