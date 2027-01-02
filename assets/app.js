'use strict';
const $ = s => document.querySelector(s);
const KEY = 'ipja.leitura.2027';
const HL_KEY = 'ipja.leitura.highlights';
const FONT_KEY = 'ipja.leitura.fontSize';
const VOICE_KEY = 'ipja.leitura.voice';
const REMINDER_KEY = 'ipja.leitura.reminderTime';
const MAIN_YEAR = 2027;
const FIRST = MAIN_YEAR + '-01-01', LAST = MAIN_YEAR + '-12-31';
const fmt = new Intl.DateTimeFormat('pt-BR', { day:'numeric', month:'long' });
const weekday = new Intl.DateTimeFormat('pt-BR', {weekday:'long'});
const monthName = new Intl.DateTimeFormat('pt-BR', {month:'long'});
const shortWeek = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const screen = $('#screen');
const fromISO = s => new Date(Number(s.slice(0,4)), Number(s.slice(5,7))-1, Number(s.slice(8,10)), 12);
const iso = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today = () => iso(new Date());
const add = (s,n) => {const d=fromISO(s); d.setDate(d.getDate()+n); return iso(d);};
const clamp = d => d<FIRST?FIRST:d>LAST?LAST:d;
const cap = s => s.charAt(0).toUpperCase()+s.slice(1);
const make = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)) {
    if(k==='class') node.className=v;
    else if(k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(),v);
    else if(k==='checked' || k==='disabled' || k==='hidden') node[k]=v;
    else if(v!=null) node.setAttribute(k,v);
  }
  node.append(...children.flat(Infinity).filter(x=>x!==null&&x!==undefined&&x!==false));
  return node;
};
let plan, dates=[], selectedMonth=null, installPrompt=null, marked={}, bibleIndex=null, bookCache=new Map(), closeReader=null;
function readProgress() {
  try {
    const state=JSON.parse(localStorage.getItem(KEY)||'{}');
    if(!state || typeof state!=='object' || Array.isArray(state)) return {};
    return Object.fromEntries(Object.entries(state).filter(([d,v])=>/^2027-\d\d-\d\d$/.test(d)&&Array.isArray(v)).map(([d,v])=>[d,[...new Set(v.filter(i=>Number.isInteger(i)&&i>=0&&i<3))]]));
  } catch { $('#storage-warning').hidden=false; return marked; }
}
function writeProgress(value) {
  marked=value;
  try { localStorage.setItem(KEY,JSON.stringify(marked)); $('#storage-warning').hidden=true; }
  catch { $('#storage-warning').hidden=false; }
}
const dayReadings = d => plan.days[d] || [];
const count = d => dayReadings(d).filter((_,i)=>(marked[d]||[]).includes(i)).length;
const complete = d => dayReadings(d).length>0 && count(d)===dayReadings(d).length;
const pending = () => dates.filter(d=>d<today()&&!complete(d));
function updateProgress() {
  const total=dates.reduce((n,d)=>n+dayReadings(d).length,0);
  const done=dates.reduce((n,d)=>n+count(d),0);
  const doneDays=dates.filter(complete).length;
  const pct=total?Math.floor(done/total*100):0;
  $('#percent').textContent=pct+'%';
  $('#annual-progress').value=pct;
  $('#progress-label').textContent=done+' de '+total+' leituras • '+doneDays+(doneDays===1?' dia concluído':' dias concluídos');
}
const CHEER_MESSAGES = [
  'Continue firme! Cada passo na Palavra fortalece a caminhada.',
  'Que o Senhor faça frutificar no seu coração a leitura de hoje.',
  'Constância vale mais que pressa. Continue assim!',
  'Um dia de cada vez pelas Escrituras. Glória a Deus!',
  '“Lâmpada para os meus pés é a tua palavra.” Siga firme!',
  'Bom trabalho hoje! Que a Palavra acompanhe o seu dia.',
  'Pequenos passos diários constroem um ano transformador.'
];
function readingStreak(upToDate) {
  const idx = dates.indexOf(upToDate);
  if (idx < 0 || !complete(upToDate)) return 0;
  let streak = 0;
  for (let i = idx; i >= 0; i--) {
    if (complete(dates[i])) streak++;
    else break;
  }
  return streak;
}
let closeCheer = null;
function showDayComplete(date) {
  if (!document.body || typeof document.body.append !== 'function') return;
  if (closeCheer) closeCheer();
  const prevOverflow = document.body.style.overflow;
  const doneDays = dates.filter(complete).length;
  const totalDays = dates.length;
  const streak = readingStreak(date);
  const dayIdx = Math.max(0, dates.indexOf(date));
  const msg = doneDays === totalDays
    ? 'Parabéns! Você concluiu todo o plano bíblico de 2027. Ao Senhor seja a glória!'
    : CHEER_MESSAGES[dayIdx % CHEER_MESSAGES.length];
  const dateLabel = cap(weekday.format(fromISO(date))) + ', ' + fmt.format(fromISO(date));
  const cleanup = () => {
    overlay.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener('keydown', onKey);
    closeCheer = null;
  };
  const onKey = e => { if (e.key === 'Escape') cleanup(); };
  closeCheer = cleanup;
  const stats = make('div', {class:'cheer-stats'},
    streak > 0 ? make('div', {class:'cheer-stat'},
      make('strong', {}, String(streak)),
      make('span', {}, streak === 1 ? 'dia seguido' : 'dias seguidos')
    ) : null,
    make('div', {class:'cheer-stat'},
      make('strong', {}, doneDays + '/' + totalDays),
      make('span', {}, doneDays === 1 ? 'dia no ano' : 'dias no ano')
    )
  );
  const card = make('div', {class:'cheer-card', role:'dialog', 'aria-modal':'true', 'aria-label':'Dia concluído'},
    make('div', {class:'cheer-badge', 'aria-hidden':'true'}),
    make('p', {class:'cheer-date'}, dateLabel),
    make('h3', {}, doneDays === totalDays ? 'Plano concluído!' : 'Dia concluído!'),
    make('p', {class:'cheer-msg'}, msg),
    stats,
    make('button', {type:'button', class:'btn cheer-btn', onClick:cleanup}, 'Continuar')
  );
  const overlay = make('div', {class:'cheer-overlay', onClick:e => { if (e.target === overlay) cleanup(); }}, card);
  document.body.style.overflow = 'hidden';
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
}
function setMark(date,index,checked) {
  const wasComplete = complete(date);
  const all=readProgress(), set=new Set(all[date]||[]);
  checked?set.add(index):set.delete(index);
  if(set.size)all[date]=[...set];else delete all[date];
  writeProgress(all); updateProgress();
  return !wasComplete && complete(date);
}
function go(hash) { if(location.hash===hash)render();else location.hash=hash; }
const dayHash = d => '#dia/'+d;
function banner(title,sub,prev,next,labels) {
  return make('header',{class:'date-banner'},
    make('button',{type:'button',class:'arrow','aria-label':labels[0],disabled:!prev,onClick:prev||(()=>{})},'‹'),
    make('div',{},make('small',{},sub),make('h2',{},title)),
    make('button',{type:'button',class:'arrow','aria-label':labels[1],disabled:!next,onClick:next||(()=>{})},'›'));
}
function weekStrip(d) {
  const start=add(d,-fromISO(d).getDay());
  return make('div',{class:'week','aria-label':'Dias da semana'},Array.from({length:7},(_,i)=>{
    const day=add(start,i);
    const inside=day>=FIRST&&day<=LAST;
    const classes=['day-pill',day===d?'selected':'',day===today()?'today':'',complete(day)?'complete':'',!dayReadings(day).length?'free':''].join(' ');
    const attrs={class:classes,'aria-label':shortWeek[i]+', '+fmt.format(fromISO(day))+(complete(day)?', concluído':''),'aria-current':day===d?'date':null};
    return make(inside?'a':'span',inside?{...attrs,href:dayHash(day)}:attrs,make('span',{},shortWeek[i]),make('strong',{},String(fromISO(day).getDate())));
  }));
}
function readFontSize() {
  try { const n = Number(localStorage.getItem(FONT_KEY)); return Number.isFinite(n) && n >= 15 && n <= 26 ? n : 19; }
  catch { return 19; }
}
function saveFontSize(n) {
  try { localStorage.setItem(FONT_KEY, String(n)); } catch {}
}
async function getBibleIndex() {
  if (bibleIndex) return bibleIndex;
  const res = await fetch('./assets/bible/index.json');
  if (!res.ok) throw Error('index');
  bibleIndex = await res.json();
  return bibleIndex;
}
async function getBibleBook(slug) {
  if (bookCache.has(slug)) return bookCache.get(slug);
  const res = await fetch('./assets/bible/' + slug + '.json');
  if (!res.ok) throw Error('book');
  const data = await res.json();
  bookCache.set(slug, data);
  return data;
}
function getPtVoices() {
  if (!canSpeak()) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  const pt = voices.filter(v => (v.lang || '').toLowerCase().startsWith('pt'));
  const br = pt.filter(v => {
    const l = (v.lang || '').toLowerCase();
    return l === 'pt-br' || l.startsWith('pt_br') || l.startsWith('pt-br');
  });
  return br.length ? br : pt;
}
function hasPtVoice() {
  return getPtVoices().length > 0;
}
function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}
function readSavedVoice() {
  try { return localStorage.getItem(VOICE_KEY) || ''; } catch { return ''; }
}
function saveVoice(uri) {
  try { if (uri) localStorage.setItem(VOICE_KEY, uri); else localStorage.removeItem(VOICE_KEY); } catch {}
}
function voiceLabel(v) {
  const n = (v.name || v.voiceURI || 'Voz')
    .replace(/^Microsoft\s+/i, '')
    .replace(/\s+Online\s*\(Natural\)\s*/i, ' ')
    .replace(/\s*-\s*Portuguese\s*\(Brazil\)\s*/i, '')
    .replace(/\s*\(Brasil\)\s*/i, '')
    .trim();
  const m = n.match(/^pt-br-x-([a-z0-9]+)(?:-(local|network))?$/i);
  if (m) return 'Voz ' + m[1].toUpperCase() + (m[2] === 'network' ? ' (online)' : m[2] === 'local' ? ' (local)' : '');
  return n;
}
function sortPtVoices(pt) {
  const maleNames = ['antonio','antônio','humberto','donato','fabio','fábio','julio','júlio','nicolau','valerio','valério','daniel','felipe','joaquim','ricardo','thiago','tiago','paulo','rafael','carlos','joao','joão','lucas','marcos','pedro','gabriel','bruno','andre','andré','eduardo','henrique','fernando','rodrigo','mateus','male','masculin'];
  const femaleNames = ['francisca','thalita','maria','luciana','fernanda','vitoria','vitória','brenda','elza','giovanna','leila','leticia','letícia','manuela','raquel','yara','joana','camila','female','feminin'];
  const score = v => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    const uri = (v.voiceURI || '').toLowerCase();
    let s = lang === 'pt-br' || lang.startsWith('pt_br') ? 40 : 15;
    if (maleNames.some(k => name.includes(k))) s += 60;
    if (femaleNames.some(k => name.includes(k))) s -= 40;
    // Códigos masculinos conhecidos do Google TTS no Android (ptd/pte)
    if (/-x-(ptd|pte)\b/.test(name) || /-x-(ptd|pte)\b/.test(uri)) s += 35;
    if (/-x-(afs|ptc)\b/.test(name) || /-x-(afs|ptc)\b/.test(uri)) s -= 15;
    if (/natural|neural|online|enhanced|premium/.test(name)) s += 15;
    if (v.localService) s += 5;
    return s;
  };
  return [...pt].sort((a, b) => score(b) - score(a));
}
function pickPtBrMaleVoice() {
  const pt = sortPtVoices(getPtVoices());
  if (!pt.length) return null;
  const saved = readSavedVoice();
  if (saved) {
    const match = pt.find(v => v.voiceURI === saved || v.name === saved);
    if (match) return match;
  }
  return pt[0];
}
function readHighlights() {
  try {
    const raw = JSON.parse(localStorage.getItem(HL_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) {
        const clean = [...new Set(v.filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);
        if (clean.length) out[k] = clean;
      }
    }
    return out;
  } catch { return {}; }
}
function writeHighlights(value) {
  try { localStorage.setItem(HL_KEY, JSON.stringify(value)); } catch {}
}
function formatVerseRanges(nums) {
  const s = [...new Set(nums)].sort((a, b) => a - b);
  if (!s.length) return '';
  const ranges = [];
  let start = s[0], end = s[0];
  for (let i = 1; i < s.length; i++) {
    if (s[i] === end + 1) end = s[i];
    else { ranges.push(start === end ? String(start) : start + '–' + end); start = end = s[i]; }
  }
  ranges.push(start === end ? String(start) : start + '–' + end);
  return ranges.join(', ');
}
function formatSelectedQuote(selected) {
  if (!selected.length) return '';
  const byCh = new Map();
  for (const item of selected) {
    const key = item.book + ' ' + item.ch;
    if (!byCh.has(key)) byCh.set(key, []);
    byCh.get(key).push(item);
  }
  const refs = [];
  const texts = [];
  for (const [chKey, items] of byCh) {
    items.sort((a, b) => a.v - b.v);
    refs.push(chKey + ':' + formatVerseRanges(items.map(x => x.v)));
    for (const x of items) texts.push(items.length > 1 ? x.v + ' ' + x.text : x.text);
  }
  return '“' + texts.join(' ') + '”\n— ' + refs.join('; ') + ' (ONBV)';
}
async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}
async function openReader(date, index, reading, onToggle) {
  if (closeReader) closeReader();
  const prevOverflow = document.body.style.overflow;
  let fontSize = readFontSize();
  const body = make('div', {class:'reader-body'}, make('p', {class:'reader-loading'}, 'Carregando texto bíblico…'));
  body.style.fontSize = fontSize + 'px';
  const dayList = dayReadings(date);
  const hasPrev = index > 0 && Boolean(dayList[index - 1]);
  const hasNext = index < dayList.length - 1 && Boolean(dayList[index + 1]);
  const isLast = index === dayList.length - 1 && dayList.length > 0;
  const markBtn = make('button', {type:'button', class:'btn reader-mark'});
  const syncMarkBtn = () => {
    const isDone = (marked[date] || []).includes(index);
    if (isLast) {
      markBtn.textContent = isDone ? 'Concluída · Fechar' : 'Concluir e fechar';
    } else {
      markBtn.textContent = isDone ? 'Leitura concluída ✓' : 'Marcar como lida';
    }
    markBtn.classList.toggle('done', isDone);
  };
  markBtn.addEventListener('click', () => {
    const isDone = (marked[date] || []).includes(index);
    if (isLast) {
      let justFinished = false;
      if (!isDone) {
        justFinished = setMark(date, index, true);
        if (onToggle) onToggle();
      }
      cleanup();
      if (justFinished) showDayComplete(date);
      return;
    }
    const justFinished = setMark(date, index, !isDone);
    if (onToggle) onToggle();
    syncMarkBtn();
    if (justFinished) { cleanup(); showDayComplete(date); }
  });
  syncMarkBtn();

  // Estado da narração (Web Speech API nativa, sem chave)
  let queue = [];
  let qIdx = 0;
  let speakState = 'idle'; // 'idle' | 'playing' | 'paused'
  let speakRate = 1;
  let speakToken = 0;
  let activeEl = null;
  const clearHighlight = () => { if (activeEl) { activeEl.classList.remove('speaking'); activeEl = null; } };
  const audioBar = make('div', {class:'reader-audio', hidden:true});
  const audioRow = make('div', {class:'reader-audio-row'});
  const listenBtn = canSpeak() ? make('button', {type:'button', class:'reader-ctrl reader-listen', 'aria-label':'Ouvir leitura', title:'Ouvir leitura', hidden:true, disabled:true}) : null;
  const audioStatus = make('span', {class:'reader-audio-status', role:'status'});
  const pauseBtn = make('button', {type:'button', class:'reader-audio-btn reader-audio-icon reader-btn-pause', 'aria-label':'Pausar narração', title:'Pausar'});
  const rateBtn = make('button', {type:'button', class:'reader-audio-btn reader-audio-rate', 'aria-label':'Velocidade da narração', title:'Velocidade'}, '1×');
  const stopBtn = make('button', {type:'button', class:'reader-audio-btn reader-audio-icon reader-btn-stop', 'aria-label':'Parar narração', title:'Parar'});
  const voiceSelect = make('select', {class:'reader-voice', 'aria-label':'Voz da narração', hidden:true});
  audioRow.append(pauseBtn, stopBtn, rateBtn, audioStatus);
  audioBar.append(audioRow, voiceSelect);

  const populateVoices = () => {
    const pt = sortPtVoices(getPtVoices());
    if (pt.length <= 1) { voiceSelect.hidden = true; return; }
    const active = pickPtBrMaleVoice();
    const activeUri = active ? active.voiceURI : '';
    const opts = pt.map(v => {
      const opt = make('option', {value: v.voiceURI}, voiceLabel(v));
      if (v.voiceURI === activeUri) opt.selected = true;
      return opt;
    });
    voiceSelect.replaceChildren(...opts);
    voiceSelect.hidden = false;
  };
  const updateListenVisibility = () => {
    if (!listenBtn) return;
    listenBtn.hidden = !hasPtVoice();
    populateVoices();
  };
  updateListenVisibility();
  if (canSpeak() && window.speechSynthesis.addEventListener) {
    window.speechSynthesis.addEventListener('voiceschanged', updateListenVisibility);
  }

  const syncAudioUI = () => {
    if (!listenBtn) return;
    const active = speakState !== 'idle';
    const paused = speakState === 'paused';
    audioBar.hidden = !active;
    listenBtn.classList.toggle('active', active);
    listenBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    listenBtn.setAttribute('aria-label', active ? 'Parar narração' : 'Ouvir leitura');
    listenBtn.setAttribute('title', active ? 'Parar narração' : 'Ouvir leitura');
    pauseBtn.classList.toggle('is-paused', paused);
    pauseBtn.setAttribute('aria-label', paused ? 'Retomar narração' : 'Pausar narração');
    pauseBtn.setAttribute('title', paused ? 'Retomar' : 'Pausar');
    rateBtn.textContent = speakRate + '×';
    if (active && queue.length) {
      const cur = queue[qIdx];
      audioStatus.textContent = cur && cur.label ? cur.label : '';
    } else {
      audioStatus.textContent = '';
    }
  };
  const stopSpeech = () => {
    speakToken++;
    speakState = 'idle';
    qIdx = 0;
    clearHighlight();
    pauseBtn.hidden = false;
    rateBtn.hidden = false;
    populateVoices();
    stopBtn.classList.remove('is-dismiss');
    stopBtn.textContent = '';
    stopBtn.setAttribute('aria-label', 'Parar narração');
    stopBtn.setAttribute('title', 'Parar');
    if (canSpeak()) { try { window.speechSynthesis.cancel(); } catch {} }
    syncAudioUI();
  };
  const speakCurrent = () => {
    if (!canSpeak() || qIdx >= queue.length) { stopSpeech(); return; }
    const token = ++speakToken;
    const item = queue[qIdx];
    const utt = new SpeechSynthesisUtterance(item.text);
    const voice = pickPtBrMaleVoice();
    if (voice) { utt.voice = voice; utt.lang = voice.lang; }
    else utt.lang = 'pt-BR';
    utt.rate = speakRate * 0.96;
    const startedAt = Date.now();
    const failUnavailable = () => {
      if (token !== speakToken || speakState !== 'playing') return;
      speakToken++;
      speakState = 'idle';
      qIdx = 0;
      clearHighlight();
      try { window.speechSynthesis.cancel(); } catch {}
      audioBar.hidden = false;
      pauseBtn.hidden = true;
      rateBtn.hidden = true;
      voiceSelect.hidden = true;
      stopBtn.classList.add('is-dismiss');
      stopBtn.textContent = 'Fechar';
      stopBtn.setAttribute('aria-label', 'Fechar aviso');
      stopBtn.setAttribute('title', 'Fechar');
      audioStatus.textContent = 'Narração indisponível neste navegador.';
      if (listenBtn) {
        listenBtn.classList.remove('active');
        listenBtn.setAttribute('aria-pressed', 'false');
        listenBtn.setAttribute('aria-label', 'Ouvir leitura');
        listenBtn.setAttribute('title', 'Ouvir leitura');
      }
    };
    utt.onstart = () => {
      if (token !== speakToken || speakState !== 'playing') return;
      clearHighlight();
      if (item.el) {
        activeEl = item.el;
        activeEl.classList.add('speaking');
        try { activeEl.scrollIntoView({behavior:'smooth', block:'center'}); } catch {}
      }
    };
    utt.onend = () => {
      if (token !== speakToken || speakState !== 'playing') return;
      if (Date.now() - startedAt < 120 && item.text.length > 10) {
        failUnavailable();
        return;
      }
      qIdx++;
      if (qIdx < queue.length) speakCurrent();
      else stopSpeech();
    };
    utt.onerror = failUnavailable;
    pauseBtn.hidden = false;
    rateBtn.hidden = false;
    populateVoices();
    stopBtn.classList.remove('is-dismiss');
    stopBtn.textContent = '';
    stopBtn.setAttribute('aria-label', 'Parar narração');
    stopBtn.setAttribute('title', 'Parar');
    try { window.speechSynthesis.cancel(); } catch {}
    window.speechSynthesis.speak(utt);
    syncAudioUI();
  };
  const startOrToggleSpeech = () => {
    if (!queue.length) return;
    if (speakState === 'idle') {
      qIdx = 0;
      speakState = 'playing';
      speakCurrent();
    } else if (speakState === 'playing') {
      speakToken++;
      speakState = 'paused';
      try { window.speechSynthesis.cancel(); } catch {}
      syncAudioUI();
    } else {
      speakState = 'playing';
      speakCurrent();
    }
  };
  if (listenBtn) listenBtn.addEventListener('click', () => {
    if (speakState === 'idle') startOrToggleSpeech();
    else stopSpeech();
  });
  pauseBtn.addEventListener('click', startOrToggleSpeech);
  stopBtn.addEventListener('click', stopSpeech);
  rateBtn.addEventListener('click', () => {
    speakRate = speakRate === 1 ? 1.25 : speakRate === 1.25 ? 1.5 : 1;
    if (speakState === 'playing') speakCurrent();
    else syncAudioUI();
  });
  voiceSelect.addEventListener('change', () => {
    saveVoice(voiceSelect.value);
    if (speakState === 'playing') speakCurrent();
  });

  const cleanup = () => {
    stopSpeech();
    if (canSpeak() && window.speechSynthesis.removeEventListener) {
      window.speechSynthesis.removeEventListener('voiceschanged', updateListenVisibility);
    }
    body.removeEventListener('scroll', positionPopover);
    window.removeEventListener('resize', positionPopover);
    overlay.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('pagehide', stopSpeech);
    closeReader = null;
  };
  const onKey = e => { if (e.key === 'Escape') cleanup(); };
  closeReader = cleanup;
  const setFont = delta => {
    fontSize = Math.max(15, Math.min(26, fontSize + delta));
    body.style.fontSize = fontSize + 'px';
    saveFontSize(fontSize);
  };
  const sublinks = make('div', {class:'reader-sub'}, make('span', {}, 'Tradução: Open Nova Bíblia Viva (ONBV)'));
  const header = make('div', {class:'reader-head'},
    make('div', {class:'reader-title'}, make('small', {}, reading.section), make('h3', {}, reading.reference)),
    make('div', {class:'reader-controls'},
      listenBtn,
      make('button', {type:'button', class:'reader-ctrl', 'aria-label':'Diminuir fonte', onClick:() => setFont(-2)}, 'A-'),
      make('button', {type:'button', class:'reader-ctrl', 'aria-label':'Aumentar fonte', onClick:() => setFont(2)}, 'A+'),
      make('button', {type:'button', class:'reader-ctrl reader-close', 'aria-label':'Fechar leitura', onClick:cleanup}, '×')
    )
  );
  // Seleção de versículos para destacar, copiar e compartilhar
  let highlights = readHighlights();
  const selMap = new Map(); // key "book ch:v" -> {book, ch, v, text, el, chKey}
  const selBar = make('div', {class:'reader-sel', hidden:true});
  const selRef = make('span', {class:'reader-sel-ref'});
  const hlBtn = make('button', {type:'button', class:'reader-sel-btn reader-sel-hl'}, 'Destacar');
  const copyBtn = make('button', {type:'button', class:'reader-sel-btn reader-sel-copy'}, 'Copiar');
  const canShare = typeof navigator.share === 'function';
  const shareBtn = canShare ? make('button', {type:'button', class:'reader-sel-btn reader-sel-share'}, 'Compartilhar') : null;
  const clearSelBtn = make('button', {type:'button', class:'reader-sel-close', 'aria-label':'Limpar seleção'}, '×');
  selBar.append(
    make('div', {class:'reader-sel-head'}, selRef, clearSelBtn),
    make('div', {class:'reader-sel-actions'}, hlBtn, copyBtn, shareBtn)
  );
  const isHighlighted = (chKey, v) => (highlights[chKey] || []).includes(v);
  let lastSelEl = null;
  const positionPopover = () => {
    if (selBar.hidden || !lastSelEl) return;
    const sheetRect = sheet.getBoundingClientRect();
    const bodyRect = body.getBoundingClientRect();
    const vRect = lastSelEl.getBoundingClientRect();
    const popH = selBar.offsetHeight || 82;
    const minTop = bodyRect.top - sheetRect.top + 8;
    const maxTop = bodyRect.bottom - sheetRect.top - popH - 8;
    let top = vRect.top - sheetRect.top - popH - 8;
    if (top < minTop) top = vRect.bottom - sheetRect.top + 8;
    top = Math.max(minTop, Math.min(maxTop, top));
    selBar.style.top = Math.round(top) + 'px';
  };
  const syncSelUI = () => {
    const items = [...selMap.values()];
    if (!items.length) { selBar.hidden = true; lastSelEl = null; return; }
    selBar.hidden = false;
    if (!lastSelEl || !items.some(it => it.el === lastSelEl)) lastSelEl = items[items.length - 1].el;
    const byCh = new Map();
    for (const it of items) {
      if (!byCh.has(it.chKey)) byCh.set(it.chKey, []);
      byCh.get(it.chKey).push(it.v);
    }
    selRef.textContent = [...byCh.entries()].map(([k, vs]) => k + ':' + formatVerseRanges(vs)).join('; ');
    const allHl = items.every(it => isHighlighted(it.chKey, it.v));
    hlBtn.textContent = allHl ? 'Remover destaque' : 'Destacar';
    copyBtn.textContent = 'Copiar';
    if (shareBtn) shareBtn.textContent = 'Compartilhar';
    positionPopover();
  };
  const clearSelection = () => {
    for (const it of selMap.values()) it.el.classList.remove('selected');
    selMap.clear();
    syncSelUI();
  };
  clearSelBtn.addEventListener('click', clearSelection);
  hlBtn.addEventListener('click', () => {
    const items = [...selMap.values()];
    if (!items.length) return;
    highlights = readHighlights();
    const removeAll = items.every(it => isHighlighted(it.chKey, it.v));
    for (const it of items) {
      const set = new Set(highlights[it.chKey] || []);
      if (removeAll) set.delete(it.v); else set.add(it.v);
      if (set.size) highlights[it.chKey] = [...set].sort((a, b) => a - b);
      else delete highlights[it.chKey];
      it.el.classList.toggle('hl', !removeAll);
    }
    writeHighlights(highlights);
    clearSelection();
  });
  copyBtn.addEventListener('click', async () => {
    const ok = await copyText(formatSelectedQuote([...selMap.values()]));
    copyBtn.textContent = ok ? 'Copiado ✓' : 'Erro';
    setTimeout(() => { if (!selBar.hidden) copyBtn.textContent = 'Copiar'; }, 1600);
  });
  if (shareBtn) shareBtn.addEventListener('click', async () => {
    const text = formatSelectedQuote([...selMap.values()]);
    try { await navigator.share({ text }); }
    catch (err) { if (err && err.name === 'AbortError') return; }
  });

  const prevBtn = make('button', {
    type: 'button',
    class: 'btn secondary reader-nav-btn reader-nav-prev',
    'aria-label': hasPrev ? 'Leitura anterior: ' + dayList[index - 1].reference : 'Leitura anterior',
    title: hasPrev ? 'Leitura anterior: ' + dayList[index - 1].reference : 'Leitura anterior',
    disabled: !hasPrev,
    onClick: () => { if (hasPrev) openReader(date, index - 1, dayList[index - 1], onToggle); }
  });
  const nextBtn = make('button', {
    type: 'button',
    class: 'btn secondary reader-nav-btn reader-nav-next',
    'aria-label': hasNext ? 'Concluir e ir para ' + dayList[index + 1].reference : 'Próxima leitura',
    title: hasNext ? 'Concluir e ir para ' + dayList[index + 1].reference : 'Próxima leitura',
    disabled: !hasNext,
    onClick: () => {
      if (!hasNext) return;
      let justFinished = false;
      if (!(marked[date] || []).includes(index)) {
        justFinished = setMark(date, index, true);
        if (onToggle) onToggle();
      }
      if (justFinished) { cleanup(); showDayComplete(date); return; }
      openReader(date, index + 1, dayList[index + 1], onToggle);
    }
  });

  const footerBar = make('div', {class:'reader-foot'},
    make('div', {class:'reader-actions'}, prevBtn, markBtn, nextBtn)
  );
  const sheet = make('div', {class:'reader-sheet', role:'dialog', 'aria-modal':'true', 'aria-label':'Leitura de ' + reading.reference}, header, sublinks, audioBar, body, selBar, footerBar);
  const overlay = make('div', {class:'reader-overlay', onClick:e => { if (e.target === overlay) cleanup(); }}, sheet);
  document.body.style.overflow = 'hidden';
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  window.addEventListener('pagehide', stopSpeech);
  body.addEventListener('scroll', positionPopover, {passive: true});
  window.addEventListener('resize', positionPopover);
  try {
    const idx = await getBibleIndex();
    const first = reading.chapters[0];
    const firstMeta = first && idx.books[first[0]];
    if (firstMeta) {
      sublinks.append(
        make('span', {class:'reader-alt'},
          'Abrir em: ',
          make('a', {href:'https://www.bibliaonline.com.br/naa/' + firstMeta.bol + '/' + first[1], target:'_blank', rel:'noopener noreferrer', class:'text-link'}, 'NAA ↗'),
          ' · ',
          make('a', {href:'https://www.bibliaonline.com.br/ara/' + firstMeta.bol + '/' + first[1], target:'_blank', rel:'noopener noreferrer', class:'text-link'}, 'ARA ↗')
        )
      );
    }
    const sections = [];
    queue = [];
    for (const [bookName, chNum] of reading.chapters) {
      const meta = idx.books[bookName];
      if (!meta) throw Error('meta');
      const data = await getBibleBook(meta.slug);
      const verses = data.chapters[String(chNum)];
      if (!verses) throw Error('chapter');
      const heading = reading.chapters.length > 1 ? make('h4', {}, bookName + ' ' + chNum) : null;
      queue.push({el: heading, text: bookName + ', capítulo ' + chNum + '.', label: bookName + ' ' + chNum});
      const chKey = bookName + ' ' + chNum;
      const vEls = verses.map((txt, vi) => {
        const vNum = vi + 1;
        const p = make('p', {class:'verse' + (isHighlighted(chKey, vNum) ? ' hl' : '')}, make('sup', {}, String(vNum)), ' ', txt);
        const selKey = chKey + ':' + vNum;
        p.addEventListener('click', () => {
          if (selMap.has(selKey)) {
            selMap.delete(selKey);
            p.classList.remove('selected');
            if (lastSelEl === p) lastSelEl = null;
          } else {
            selMap.set(selKey, {book: bookName, ch: chNum, chKey, v: vNum, text: txt, el: p});
            p.classList.add('selected');
            lastSelEl = p;
          }
          syncSelUI();
        });
        queue.push({el: p, text: txt, label: (reading.chapters.length > 1 ? chNum + ':' : 'v. ') + vNum + '/' + verses.length});
        return p;
      });
      sections.push(make('section', {class:'reader-chapter'}, heading, vEls));
    }
    const credit = make('p', {class:'reader-credit'}, 'Texto de apoio: Biblica® Open Nova Bíblia Viva 2007™ — © Biblica, Inc. (CC BY-SA 4.0). Linguagem dinâmica para leitura diária; para estudo aprofundado, acompanhe também em sua Bíblia habitual (ex.: ARA ou NAA).');
    body.replaceChildren(...sections, credit);
    body.scrollTop = 0;
    if (listenBtn) { listenBtn.disabled = false; updateListenVisibility(); }
  } catch {
    body.replaceChildren(
      make('p', {class:'notice warning'}, 'Não foi possível carregar o texto agora. Confira sua conexão e tente novamente.')
    );
  }
}
function renderDay(d) {
  const reading=dayReadings(d);
  const elements=[banner(fmt.format(fromISO(d)), (d===today()?'Hoje · ':'')+cap(weekday.format(fromISO(d))),d>FIRST?()=>go(dayHash(add(d,-1))):null,d<LAST?()=>go(dayHash(add(d,1))):null,['Dia anterior','Próximo dia']),weekStrip(d)];
  if(today()<FIRST)elements.push(make('p',{class:'notice'},'O plano começa em 1º de janeiro de 2027. Você já pode consultar todas as leituras.'));
  if(today()>LAST)elements.push(make('p',{class:'notice'},'O plano de 2027 terminou, mas você ainda pode concluir as leituras pendentes.'));
  if(reading.length) {
    const status=make('span',{class:'day-status',role:'status'});
    const checks=[];
    const labels=[];
    const list=make('ul',{class:'readings'},reading.map((r,i)=>{
      const inputId='chk-'+d+'-'+i;
      const input=make('input',{id:inputId,type:'checkbox',checked:(marked[d]||[]).includes(i),'aria-label':'Marcar '+r.reference+' como lida',onChange:e=>{const justFinished=setMark(d,i,e.target.checked);refresh();if(justFinished)showDayComplete(d);}});
      const label=make('label',{for:inputId,class:'reading-text'},make('span',{},make('small',{},r.section),make('strong',{},r.reference)));
      const readBtn=make('button',{type:'button',class:'read-btn','aria-label':'Ler '+r.reference,onClick:()=>openReader(d,i,r,refresh)},'Ler');
      const row=make('li',{class:'reading'},label,readBtn,input);
      checks.push(input);labels.push(row);
      return row;
    }));
    const allButton=make('button',{type:'button',class:'btn',onClick:()=>{const wasComplete=complete(d);const all=readProgress();all[d]=reading.map((_,i)=>i);writeProgress(all);updateProgress();refresh();if(!wasComplete&&complete(d))showDayComplete(d);}},'Marcar todas como lidas');
    const week=elements[1];
    const refresh=()=>{
      const n=count(d);
      checks.forEach((input,i)=>{input.checked=(marked[d]||[]).includes(i);labels[i].classList.toggle('checked',input.checked);});
      status.textContent=n===reading.length?'Dia concluído ✓':n+' de '+reading.length+' leituras';
      allButton.hidden=n===reading.length;
      const newWeek=weekStrip(d);week.replaceChildren(...Array.from(newWeek.children));
      const old=$('#pending-notice');if(old)old.replaceWith(pendingNotice());
    };
    elements.push(make('div',{class:'section-head'},make('h3',{},'Leituras do dia'),status),list,make('div',{class:'actions'},allButton));
    refresh();
  } else {
    elements.push(make('article',{class:'card'},make('h2',{},'Domingo, dia do Senhor'),make('p',{},'Não há leituras programadas para hoje. Aproveite o dia para adorar a Deus com sua igreja e, se precisar, retomar as leituras anteriores.')));
  }
  if(d!==clamp(today()))elements.push(make('div',{class:'actions'},make('a',{href:'#hoje',class:'btn secondary'},'Voltar para hoje')));
  elements.push(pendingNotice());return elements;
}
function pendingNotice(){
  const p=pending();
  return make('aside',{id:'pending-notice',class:'notice',hidden:!p.length},p.length?make('strong',{},p.length+(p.length===1?' dia pendente':' dias pendentes')+'. '):'',p.length?make('a',{href:dayHash(p[0])},'Retomar de onde parei'):null);
}
function monthPage() {
  const m=selectedMonth??fromISO(clamp(today())).getMonth(); selectedMonth=m;
  const first=new Date(MAIN_YEAR,m,1,12),last=new Date(MAIN_YEAR,m+1,0,12);
  const monthDays=dates.filter(d=>fromISO(d).getMonth()===m);
  const buttons=Array.from({length:last.getDate()},(_,i)=>{
    const day=iso(new Date(MAIN_YEAR,m,i+1,12)),n=count(day),r=dayReadings(day).length;
    const cls=['calendar-day',!r?'free':complete(day)?'complete':n?'partial':day<today()?'overdue':'',day===today()?'today':''].join(' ');
    return make('a',{class:cls,href:dayHash(day),'aria-label':fmt.format(fromISO(day))+': '+(r?n+' de '+r+' leituras':'sem leituras')},String(i+1),make('small',{},r?n+'/'+r:'—'));
  });
  return [banner(cap(monthName.format(first)),monthDays.filter(complete).length+' de '+monthDays.length+' dias lidos',m>0?()=>{selectedMonth--;render();}:null,m<11?()=>{selectedMonth++;render();}:null,['Mês anterior','Próximo mês']),
    make('div',{class:'calendar'},shortWeek.map(w=>make('span',{class:'calendar-weekday'},w)),Array.from({length:first.getDay()},()=>make('span',{'aria-hidden':'true'})),buttons),
    make('ul',{class:'legend'},make('li',{},make('i',{class:'l-complete'}),'Concluído'),make('li',{},make('i',{class:'l-partial'}),'Parcial'),make('li',{},make('i',{class:'l-overdue'}),'Pendente')),
    pendingNotice()];
}
function exportProgress(){
  const payload = {version:1,year:MAIN_YEAR,progress:readProgress()};
  const hl = readHighlights();
  if (Object.keys(hl).length) payload.highlights = hl;
  const file=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(file);const a=make('a',{href:url,download:'leitura-ipja-2027-backup.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function importProgress(e){
  const file=e.target.files?.[0]; if(!file) return;
  const feedback=$('#backup-feedback');
  try{
    const raw=JSON.parse(await file.text());if(raw.year!==MAIN_YEAR||raw.version!==1||!raw.progress||Array.isArray(raw.progress)||typeof raw.progress!=='object')throw Error();
    const merged=readProgress();for(const [d,list] of Object.entries(raw.progress)){
      if(!plan.days[d]||!Array.isArray(list)||list.some(n=>!Number.isInteger(n)||n<0||n>=plan.days[d].length))throw Error();
    }
    for(const [d,list] of Object.entries(raw.progress))merged[d]=[...new Set([...(merged[d]||[]),...list])];
    writeProgress(merged);
    if(raw.highlights && typeof raw.highlights==='object' && !Array.isArray(raw.highlights)){
      const mh = readHighlights();
      for(const [k,list] of Object.entries(raw.highlights)){
        if(Array.isArray(list)){
          const clean = [...new Set([...(mh[k]||[]),...list.filter(n=>Number.isInteger(n)&&n>0)])].sort((a,b)=>a-b);
          if(clean.length) mh[k]=clean;
        }
      }
      writeHighlights(mh);
    }
    updateProgress();feedback.textContent='Backup importado. As leituras concluídas e destaques foram reunidos sem apagar seu progresso atual.';
  }catch{feedback.textContent='Arquivo inválido. Selecione um backup exportado por este aplicativo.';}
  e.target.value='';
}
function readReminderTime() {
  try {
    const v = localStorage.getItem(REMINDER_KEY) || '';
    return /^\d\d:\d\d$/.test(v) ? v : '07:00';
  } catch { return '07:00'; }
}
function saveReminderTime(v) {
  try { if (/^\d\d:\d\d$/.test(v)) localStorage.setItem(REMINDER_KEY, v); } catch {}
}
function nextReadingDate() {
  let d = clamp(today());
  if (fromISO(d).getDay() === 0 && d < LAST) d = add(d, 1);
  return d;
}
function reminderAppUrl() {
  if (typeof location === 'object' && location.origin && location.origin !== 'null') {
    return location.origin + (location.pathname || '/');
  }
  return '';
}
function reminderDates(timeStr) {
  const [hh, mm] = (/^\d\d:\d\d$/.test(timeStr) ? timeStr : '07:00').split(':').map(Number);
  const start = nextReadingDate();
  const ymd = start.replace(/-/g, '');
  const endMin = hh * 60 + mm + 15;
  const eh = Math.min(23, Math.floor(endMin / 60));
  const em = endMin >= 24 * 60 ? 59 : endMin % 60;
  const pad = n => String(n).padStart(2, '0');
  return {
    start: ymd + 'T' + pad(hh) + pad(mm) + '00',
    end: ymd + 'T' + pad(eh) + pad(em) + '00'
  };
}
function buildReminderIcs(timeStr) {
  const { start, end } = reminderDates(timeStr);
  const url = reminderAppUrl();
  const desc = 'Hora da sua leitura bíblica diária.' + (url ? '\\n' + url : '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IPJA//Leitura Biblica 2027//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:ipja-leitura-2027-lembrete@ipjagyn.org.br',
    'DTSTAMP:' + stamp,
    'DTSTART:' + start,
    'DTEND:' + end,
    'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;UNTIL=20271231T235959Z',
    'SUMMARY:Leitura Bíblica 2027 — IPJA',
    'DESCRIPTION:' + desc,
    url ? 'URL:' + url : null,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Hora da leitura bíblica 2027 — IPJA',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean).join('\r\n') + '\r\n';
}
function googleCalendarUrl(timeStr) {
  const { start, end } = reminderDates(timeStr);
  const url = reminderAppUrl();
  const details = 'Hora da sua leitura bíblica diária.' + (url ? '\n' + url : '');
  const fields = {
    action: 'TEMPLATE',
    text: 'Leitura Bíblica 2027 — IPJA',
    dates: start + '/' + end,
    recur: 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;UNTIL=20271231T235959Z',
    details
  };
  return 'https://calendar.google.com/calendar/render?' + Object.entries(fields).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
}
function openReminderIcs(timeStr, feedbackEl) {
  const ics = buildReminderIcs(timeStr);
  const ua = (typeof navigator === 'object' && navigator.userAgent) || '';
  const isIOS = /iP(hone|ad|od)/i.test(ua);
  if (isIOS) {
    // No Safari iOS, abrir text/calendar diretamente exibe a prévia nativa do Calendário.
    location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    return;
  }
  const blob = new Blob([ics], {type:'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = make('a', {href:url, download:'leitura-ipja-2027.ics'});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  if (feedbackEl) {
    feedbackEl.textContent = 'Toque em “Abrir” no aviso do navegador para adicionar à agenda do seu aparelho.';
    feedbackEl.hidden = false;
  }
}
function aboutPage(){
  const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const importInput=make('input',{type:'file',accept:'.json,application/json',hidden:true,onChange:importProgress});
  const hl = readHighlights();
  const hlCount = Object.values(hl).reduce((sum, list) => sum + list.length, 0);
  const ua = (typeof navigator === 'object' && navigator.userAgent) || '';
  const isMobile = /Android|iP(hone|ad|od)|Mobile/i.test(ua);
  let reminderTime = readReminderTime();
  const timeInput = make('input', {
    id: 'reminder-time',
    type: 'time',
    class: 'reminder-time',
    value: reminderTime,
    onChange: e => {
      reminderTime = e.target.value || '07:00';
      saveReminderTime(reminderTime);
      gcalLink.setAttribute('href', googleCalendarUrl(reminderTime));
    }
  });
  const gcalLink = make('a', {
    href: googleCalendarUrl(reminderTime),
    target: '_blank',
    rel: 'noopener noreferrer',
    class: isMobile ? 'btn secondary' : 'btn'
  }, 'Google Agenda ↗');
  const reminderFeedback = make('p', {class:'install-note', role:'status', hidden:true});
  const icsBtn = make('button', {
    type: 'button',
    class: isMobile ? 'btn' : 'btn secondary',
    onClick: () => openReminderIcs(reminderTime, reminderFeedback)
  }, 'Agenda do aparelho');
  const reminderCard = make('article', {class:'card'},
    make('h3', {}, 'Lembrete diário'),
    make('p', {}, 'Adicione à sua agenda um aviso de segunda a sábado até o fim de 2027 (domingos livres).'),
    make('div', {class:'reminder-row'},
      make('label', {for:'reminder-time', class:'reminder-label'}, 'Horário'),
      timeInput
    ),
    make('div', {class:'actions'}, isMobile ? icsBtn : gcalLink, isMobile ? gcalLink : icsBtn),
    reminderFeedback
  );
  return [
    make('article',{class:'card install-card'},make('h3',{},'Instale no celular'),installed?make('p',{},'O aplicativo já está aberto em modo instalado.'):make('div',{},installPrompt?make('button',{class:'btn install',type:'button',onClick:async()=>{const p=installPrompt;installPrompt=null;await p.prompt();await p.userChoice;render();}},'Instalar aplicativo'):null,make('p',{},'No Android, use a opção “Instalar app” ou “Adicionar à tela inicial” no menu do navegador. No iPhone, abra no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.')),make('p',{class:'install-note'},'Depois do primeiro acesso completo, as leituras também ficam disponíveis sem conexão.')),
    reminderCard,
    make('article',{class:'card'},make('h2',{},'Sobre o plano'),make('p',{},'Caminhemos juntos pela Palavra de Deus. Acompanhe três leituras de segunda a sábado ao longo de 2027. Use os domingos para o culto e, se necessário, para colocar as leituras em dia.'),make('ol',{},make('li',{},'Leia os textos previstos para cada dia.'),make('li',{},'Marque cada leitura concluída.'),make('li',{},'Ore, pedindo a Deus entendimento e obediência à sua Palavra.')),make('p',{class:'install-note'},'Toque em qualquer versículo no leitor para destacar, copiar ou compartilhar. O leitor usa a Biblica® Open Nova Bíblia Viva 2007™ (ONBV, CC BY-SA 4.0) como texto de apoio, com atalhos para NAA e ARA no Bíblia Online.')),
    make('article',{class:'card'},make('h3',{},'Seu progresso'),make('p',{},'As marcações e destaques ficam guardados neste navegador. Não há conta nem sincronização automática. Faça um backup antes de trocar de aparelho ou apagar os dados do site.'),hlCount?make('p',{class:'install-note'},hlCount+(hlCount===1?' versículo destacado incluído':' versículos destacados incluídos')+' no backup.'):null,make('div',{class:'actions'},make('button',{class:'btn',type:'button',onClick:exportProgress},'Exportar progresso'),make('button',{class:'btn secondary',type:'button',onClick:()=>importInput.click()},'Importar progresso')),importInput,make('p',{id:'backup-feedback',role:'status'})),
    make('article',{class:'card'},make('h3',{},'Igreja Presbiteriana do Jardim América'),make('p',{},'Goiânia, Goiás'),make('a',{href:'https://ipjagyn.org.br/',class:'text-link'},'Visite o site da IPJA'))];
}
function render(){
  if(!plan)return;
  const hash=location.hash.slice(1);
  const section=hash==='plano'?'plano':hash==='sobre'?'sobre':'hoje';
  const match=hash.match(/^dia\/(2027-\d{2}-\d{2})$/);
  const date=match&&iso(fromISO(match[1]))===match[1]?clamp(match[1]):clamp(today());
  document.querySelectorAll('.tabs a').forEach(a=>a.dataset.page===section?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  screen.replaceChildren(...(section==='plano'?monthPage():section==='sobre'?aboutPage():renderDay(date)));
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(plan&&location.hash==='#sobre')render();});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(plan&&location.hash==='#sobre')render();});
window.addEventListener('hashchange',()=>{if(closeReader)closeReader();render();window.scrollTo({top:0,behavior:'instant'});});
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){marked=readProgress();if(plan){updateProgress();render();}}});
let lastDate=today();
const checkDate=()=>{if(!document.hidden&&lastDate!==today()){lastDate=today();selectedMonth=null;render();}};
document.addEventListener('visibilitychange',checkDate);setInterval(checkDate,30000);
(async()=>{
  try{const response=await fetch('./assets/plan.json?v=12');if(!response.ok)throw Error();plan=await response.json();if(plan.year!==MAIN_YEAR||!plan.days)throw Error();dates=Object.keys(plan.days).sort();marked=readProgress();updateProgress();render();
    if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  }catch{screen.replaceChildren(make('p',{class:'notice warning'},'Não foi possível carregar o plano. Confira a conexão e tente novamente.'),make('button',{class:'btn',type:'button',onClick:()=>location.reload()},'Recarregar'));}
})();
