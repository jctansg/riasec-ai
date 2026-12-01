/*
 * RIASEC AI (riasec-ai) — application logic
 *
 * ES module. Imports { t, applyStaticI18n } from ./i18n.js and translates the
 * static markup on boot. All user-facing strings go through t(); AI prompt
 * strings intentionally remain English.
 *
 * BYOK: OpenAI-compatible endpoint configured in AI settings; API key and
 * config persist in localStorage ('riasec-ai'). The RIASEC
 * questionnaire and code calculation run locally.
 * Deps: no CDN JS libraries — Google Fonts only.
 */
import { t, applyStaticI18n } from './i18n.js';
// Resolve the page's <html lang> to a language name for the reply directive.
const AI_LANG_NAME={en:'English',zh:'Chinese',hi:'Hindi',es:'Spanish',fr:'French',id:'Indonesian',pt:'Portuguese',ru:'Russian',ar:'Arabic',ja:'Japanese',ko:'Korean',vn:'Vietnamese'}[(document.documentElement.lang||'en').slice(0,2).toLowerCase()]||'English';
// Hidden system-prompt line that forces replies into the UI language.
const AI_REPLY_LANG='LANGUAGE: Always write your entire reply in '+AI_LANG_NAME+'.';


applyStaticI18n();

/** Application entry point: wires everything up once the module loads. */
(function(){
'use strict';

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */
const LS_KEY = 'riasec-ai';

const DIMS = {
  R: { name:'Realistic', letter:'R', blurb:'Hands-on, practical, building and fixing things.', color:'#0d7a5f',
    careers:['Mechanical engineer','Electrician','Carpenter','Surveyor','Agricultural technician','Automotive technician','Machinist','Landscape designer'] },
  I: { name:'Investigative', letter:'I', blurb:'Analytical, curious, research and problem-solving.', color:'#2a6fb0',
    careers:['Data scientist','Research scientist','Software engineer','Biologist','Chemist','Mathematician','Medical researcher','Systems analyst'] },
  A: { name:'Artistic', letter:'A', blurb:'Creative, expressive, design and imagination.', color:'#b05a8a',
    careers:['Graphic designer','Writer','Architect','Musician','Photographer','UX designer','Animator','Interior designer'] },
  S: { name:'Social', letter:'S', blurb:'Helping, teaching, caring for people.', color:'#c97a1c',
    careers:['Teacher','Counsellor','Nurse','Social worker','HR specialist','Therapist','Community manager','Career coach'] },
  E: { name:'Enterprising', letter:'E', blurb:'Leading, persuading, building ventures.', color:'#ae3a28',
    careers:['Entrepreneur','Sales manager','Marketing director','Project manager','Lawyer','Consultant','Real-estate agent','Product manager'] },
  C: { name:'Conventional', letter:'C', blurb:'Organised, detail-focused, structured work.', color:'#5a6b7c',
    careers:['Accountant','Data analyst','Administrative manager','Banker','Logistics coordinator','Auditor','Office manager','Compliance officer'] }
};

const DIM_ORDER = ['R','I','A','S','E','C'];

// UI-facing dimension names/blurbs come from i18n; DIMS above keeps the
// English framework names for the English-only AI prompts below.
/**
 * Localized display name of a RIASEC dimension.
 * @param {string} c - dimension letter (R, I, A, S, E, C)
 * @returns {string} translated dimension name
 */
const dimName = (c) => t('dim.' + c + '.name');
/**
 * Localized one-line description of a RIASEC dimension.
 * @param {string} c - dimension letter (R, I, A, S, E, C)
 * @returns {string} translated dimension blurb
 */
const dimBlurb = (c) => t('dim.' + c + '.blurb');

// 8 Likert items per dimension (1–5); order is shuffled per attempt
// (S.order) so position bias doesn't skew the code.
const QUESTIONS = [
  // Realistic
  {c:'R',t:'Repair a bicycle, car, or small engine'},
  {c:'R',t:'Build furniture from wood or assemble flat-pack kits'},
  {c:'R',t:'Work outdoors in all weather, on a farm or site'},
  {c:'R',t:'Operate power tools, lathes, or heavy machinery'},
  {c:'R',t:'Assemble electronic kits or solder small circuits'},
  {c:'R',t:'Garden, landscape, or care for plants and animals'},
  {c:'R',t:'Install plumbing, wiring, or home fixtures'},
  {c:'R',t:'Survey land, measure sites, or map terrain'},
  // Investigative
  {c:'I',t:'Conduct a science experiment and record results'},
  {c:'I',t:'Analyse data in a spreadsheet or database'},
  {c:'I',t:'Read research articles or technical papers'},
  {c:'I',t:'Solve maths puzzles or logic problems'},
  {c:'I',t:'Investigate how a machine or system works'},
  {c:'I',t:'Write code to solve a problem'},
  {c:'I',t:'Study biology, chemistry, or physics'},
  {c:'I',t:'Diagnose a fault from symptoms and tests'},
  // Artistic
  {c:'A',t:'Paint, draw, or sketch'},
  {c:'A',t:'Write stories, poems, or essays'},
  {c:'A',t:'Design graphics, layouts, or posters'},
  {c:'A',t:'Play a musical instrument or sing'},
  {c:'A',t:'Act, perform, or improvise on stage'},
  {c:'A',t:'Take photographs or make short films'},
  {c:'A',t:'Decorate or style a room or space'},
  {c:'A',t:'Craft by hand: pottery, sewing, woodworking art'},
  // Social
  {c:'S',t:'Teach a class or explain a topic to others'},
  {c:'S',t:'Counsel or support someone through a problem'},
  {c:'S',t:'Volunteer at a shelter, clinic, or community centre'},
  {c:'S',t:'Nurse, care for, or assist vulnerable people'},
  {c:'S',t:'Mentor a colleague or junior teammate'},
  {c:'S',t:'Organise community events or group activities'},
  {c:'S',t:'Listen to and support friends or family'},
  {c:'S',t:'Train others in a skill you have'},
  // Enterprising
  {c:'E',t:'Lead a team toward a goal'},
  {c:'E',t:'Sell a product or service to a customer'},
  {c:'E',t:'Start and run your own business or side project'},
  {c:'E',t:'Negotiate a deal or contract'},
  {c:'E',t:'Speak in public or pitch an idea'},
  {c:'E',t:'Manage a project with budget and deadlines'},
  {c:'E',t:'Persuade others to your point of view'},
  {c:'E',t:'Market or promote an idea or brand'},
  // Conventional
  {c:'C',t:'Keep detailed, accurate records'},
  {c:'C',t:'File, sort, and organise documents'},
  {c:'C',t:'Follow a set procedure step by step'},
  {c:'C',t:'Work with spreadsheets and numbers'},
  {c:'C',t:'Schedule, plan, and coordinate tasks'},
  {c:'C',t:'Do careful data entry or quality checks'},
  {c:'C',t:'Manage budgets or reconcile accounts'},
  {c:'C',t:'Check work against standards and rules'}
];

const CODE_TITLES = {
  RIA:'Realistic-Investigative-Artistic', RIC:'Realistic-Investigative-Conventional', RIS:'Realistic-Investigative-Social',
  RAE:'Realistic-Artistic-Enterprising', RAS:'Realistic-Artistic-Social', RCE:'Realistic-Conventional-Enterprising',
  RCS:'Realistic-Conventional-Social', REI:'Realistic-Enterprising-Investigative', RES:'Realistic-Enterprising-Social',
  RSA:'Realistic-Social-Artistic', RSC:'Realistic-Social-Conventional', RSE:'Realistic-Social-Enterprising',
  IAR:'Investigative-Artistic-Realistic', IAS:'Investigative-Artistic-Social', IAE:'Investigative-Artistic-Enterprising',
  ICR:'Investigative-Conventional-Realistic', ICE:'Investigative-Conventional-Enterprising', ICS:'Investigative-Conventional-Social',
  IER:'Investigative-Enterprising-Realistic', IES:'Investigative-Enterprising-Social', ISR:'Investigative-Social-Realistic',
  ISA:'Investigative-Social-Artistic', ISE:'Investigative-Social-Enterprising', ISC:'Investigative-Social-Conventional',
  AIR:'Artistic-Investigative-Realistic', AIS:'Artistic-Investigative-Social', AIE:'Artistic-Investigative-Enterprising',
  ACR:'Artistic-Conventional-Realistic', ACS:'Artistic-Conventional-Social', ACE:'Artistic-Conventional-Enterprising',
  AES:'Artistic-Enterprising-Social', AER:'Artistic-Enterprising-Realistic', AEC:'Artistic-Enterprising-Conventional',
  ASR:'Artistic-Social-Realistic', ASC:'Artistic-Social-Conventional', ASE:'Artistic-Social-Enterprising',
  ASI:'Artistic-Social-Investigative', AIE2:'Artistic-Investigative-Enterprising'
};

const DEFAULT_CFG = { baseUrl:'', apiKey:'', model:'', temperature:0.6, adviserName:'Anna' };

const S = {
  cfg: Object.assign({}, DEFAULT_CFG),
  theme: 'light',
  answers: new Array(QUESTIONS.length).fill(null),
  order: QUESTIONS.map((_,i)=>i),
  qIndex: 0,
  result: null,        // {scores, code}
  messages: [],
  busy: false,
  error: '',
  abort: null
};

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */
/**
 * Query a single element, defaulting to the whole document.
 * @param {string} sel - CSS selector
 * @param {ParentNode} [root] - optional search scope
 * @returns {Element|null} first matching element, or null
 */
const $ = (sel, root) => (root || document).querySelector(sel);
/**
 * Query all matching elements into a real array.
 * @param {string} sel - CSS selector
 * @param {ParentNode} [root] - optional search scope
 * @returns {Element[]} matching elements
 */
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
/**
 * HTML-escape a value before it is interpolated into markup.
 * @param {*} s - value to escape (null/undefined become empty string)
 * @returns {string} HTML-safe string
 */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/**
 * Generate a short unique id for messages and DOM nodes.
 * @returns {string} random+timestamp id
 */
const uid = () => Math.random().toString(36).slice(2,8) + Date.now().toString(36).slice(-4);

/**
 * Persist app state (config, theme, answers, chat) to localStorage.
 * @returns {void}
 * @sideeffect writes LS_KEY; retries without messages if storage is full
 */
function save(){
  const payload = { cfg:S.cfg, theme:S.theme, answers:S.answers, order:S.order, qIndex:S.qIndex, result:S.result, messages:S.messages };
  try { localStorage.setItem(LS_KEY, JSON.stringify(payload)); }
  catch(e){ try { localStorage.setItem(LS_KEY, JSON.stringify(Object.assign({}, payload, { messages:[] }))); } catch(e2){} }
}
/**
 * Restore state from localStorage, re-validating every field — stored JSON
 * can be stale, hand-edited, or written by an older version.
 * @returns {void}
 * @sideeffect mutates S
 */
function load(){
  let d = null;
  try { d = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch(e){ d = null; }
  if(!d) return;
  if(d.cfg) S.cfg = Object.assign({}, DEFAULT_CFG, d.cfg);
  if(d.theme === 'dark' || d.theme === 'light') S.theme = d.theme;
  if(Array.isArray(d.answers) && d.answers.length === QUESTIONS.length) S.answers = d.answers.map(x => (x==null?null:Number(x)));
  if(Array.isArray(d.order) && d.order.length === QUESTIONS.length) S.order = d.order;
  if(typeof d.qIndex === 'number') S.qIndex = Math.max(0, Math.min(QUESTIONS.length-1, d.qIndex));
  if(d.result) S.result = d.result;
  if(Array.isArray(d.messages)){
    S.messages = d.messages.filter(m=>m&&(m.role==='user'||m.role==='assistant')).map(m=>({
      id:m.id||uid(), role:m.role, text:String(m.text||''), ts:typeof m.ts==='number'?m.ts:0
    }));
  }
}

/**
 * Fisher-Yates shuffle of a copy of an array.
 * @param {Array} arr - items to shuffle
 * @returns {Array} new shuffled array (input untouched)
 */
function shuffle(arr){
  const a = arr.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}

/**
 * Score all answers into RIASEC percentages, then derive the top-3 code.
 * @returns {object} result {scores, pct, counts, code, sorted}
 * @sideeffect sets S.result
 */
function computeResult(){
  const scores = {R:0,I:0,A:0,S:0,E:0,C:0};
  const counts = {R:0,I:0,A:0,S:0,E:0,C:0};
  QUESTIONS.forEach((q,i) => {
    const a = S.answers[i];
    if(a != null){ scores[q.c] += Number(a); counts[q.c]++; }
  });
  const pct = {};
  DIM_ORDER.forEach(code => {
    // Min-max normalize each dimension's raw sum to 0-100; counts||1
    // avoids div-by-zero when a dimension was never answered.
    const c = counts[code] || 1;
    const sum = scores[code];
    const min = c*1, max = c*5;
    pct[code] = Math.round(((sum - min)/(max-min))*100);
  });
  const sorted = DIM_ORDER.slice().sort((a,b) => pct[b]-pct[a] || scores[b]-scores[a]);
  const code = sorted.slice(0,3).join('');
  S.result = { scores, pct, counts, code, sorted };
  return S.result;
}

/**
 * One-line i18n summary of a result (code + top themes).
 * @param {object} r - result record from computeResult()
 * @returns {string} localized summary string
 */
function resultSummary(r){
  const top = r.sorted.slice(0,3).map(c => dimName(c)).join(', ');
  return t('resume.summary', { code:r.code, themes: top });
}

/* ------------------------------------------------------------------ */
/* Endpoint helpers                                                   */
/* ------------------------------------------------------------------ */
/**
 * Normalize a user-pasted endpoint (bare host, /vN, or full
 * /chat/completions URL) into the OpenAI chat-completions URL.
 * @param {string} raw - raw input value
 * @returns {string} normalized endpoint URL, or '' when empty
 */
function resolveEndpoint(raw){
  let u = String(raw || '').trim().replace(/\s+/g,'');
  if(!u) return '';
  u = u.replace(/\/+$/,'');
  if(/\/chat\/completions$/i.test(u)) return u;
  if(/\/v\d+[a-z0-9]*$/i.test(u)) return u + '/chat/completions';
  return u + '/v1/chat/completions';
}
/**
 * Build request headers for the configured endpoint.
 * @param {object} cfg - AI settings {baseUrl, apiKey, model, temperature}
 * @returns {object} headers object with optional Bearer Authorization
 */
function authHeaders(cfg){
  const h = { 'Content-Type':'application/json' };
  if(cfg.apiKey && cfg.apiKey.trim()) h.Authorization = 'Bearer ' + cfg.apiKey.trim();
  return h;
}
// TypeError from fetch almost always means DNS/CORS/offline — surface a
// friendlier message than the raw "Failed to fetch".
/**
 * Map a thrown error to a localized, user-friendly message.
 * @param {*} err - caught error (may carry .status/.message)
 * @returns {string} localized error text
 */
function describeFetchError(err){
  if(err && err.name === 'AbortError') return t('err.stopped');
  if(err && err.status) return err.message;
  if(err instanceof TypeError) return t('err.unreachable');
  return (err && err.message) || t('err.generic');
}
/**
 * POST a chat completion to the configured endpoint, streaming or not.
 * Handles both SSE streams and plain-JSON replies from tolerant gateways.
 * @param {Array} messages - OpenAI-style {role, content} messages
 * @param {object} [opts] - {cfg, signal, maxTokens, stream, onDelta}
 * @param {Function} [opts.onDelta] - called with cumulative text on each delta
 * @returns {Promise<string>} full assistant reply text
 * @throws {Error} localized message on HTTP, network, or empty-reply failure
 */
async function chat(messages, opts){
  opts = opts || {};
  const cfg = opts.cfg || S.cfg;
  const url = resolveEndpoint(cfg.baseUrl);
  if(!url) throw new Error(t('err.noEndpointUrl'));
  const body = { model:cfg.model, messages:messages, temperature:Number(cfg.temperature), max_tokens:opts.maxTokens||1200, stream: opts.stream !== false };
  let res;
  try { res = await fetch(url, { method:'POST', headers:authHeaders(cfg), body:JSON.stringify(body), signal:opts.signal }); }
  catch(err){ throw new Error(describeFetchError(err)); }
  if(!res.ok){
    let detail='';
    try{ const txt=await res.text(); try{const j=JSON.parse(txt); detail=(j&&j.error&&(j.error.message||j.error))||j.message||'';}catch(e){detail=txt;} }catch(e){}
    const err=new Error(t('err.requestFailed',{status:res.status})+(detail?': '+String(detail).slice(0,300):''));
    err.status=res.status; throw err;
  }
  // Some gateways ignore stream:true and answer plain JSON; detect by
  // content-type so both response shapes are handled by one caller.
  const ctype = res.headers.get('content-type')||'';
  const wantsStream = body.stream && ctype.indexOf('event-stream')>=0 && res.body;
  if(!wantsStream){
    let data; try{ data=await res.json(); }catch(e){ throw new Error(t('err.notJson')); }
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    let content = msg ? msg.content : '';
    if(Array.isArray(content)) content = content.map(c=>(c&&(c.text||c.content))||'').join('');
    content = String(content||'');
    if(!content.trim()) throw new Error(t('err.emptyReply'));
    if(opts.onDelta) opts.onDelta(content);
    return content;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer=''; let out='';
  while(true){
    const step = await reader.read();
    if(step.done) break;
    buffer += decoder.decode(step.value,{stream:true});
    let nl;
    while((nl=buffer.indexOf('\n'))>=0){
      const line = buffer.slice(0,nl).trim();
      buffer = buffer.slice(nl+1);
      if(!line || line.charAt(0)===':') continue; // ':' lines are SSE keep-alives
      const payload = line.indexOf('data:')===0 ? line.slice(5).trim() : line;
      if(!payload || payload==='[DONE]') continue;
      let j; try{ j=JSON.parse(payload);}catch(e){ continue; } // skip malformed frames
      const choice = j && j.choices && j.choices[0];
      if(!choice) continue;
      let delta='';
      // Accept delta.content (string or parts array) and non-streamed
      // choice.message.content — proxies vary on which they emit.
      if(choice.delta && typeof choice.delta.content==='string') delta=choice.delta.content;
      else if(choice.delta && Array.isArray(choice.delta.content)) delta=choice.delta.content.map(c=>(c&&c.text)||'').join('');
      else if(choice.message && typeof choice.message.content==='string') delta=choice.message.content;
      if(delta){ out+=delta; if(opts.onDelta) opts.onDelta(out); }
    }
  }
  if(!out.trim()) throw new Error(t('err.streamEmpty'));
  return out;
}

/* ------------------------------------------------------------------ */
/* Markdown render                                                    */
/* ------------------------------------------------------------------ */
/**
 * Render a tiny markdown subset (escapes, `code`, **bold**, h4, ul/ol)
 * to an HTML string. Anything unrecognized is emitted as <p>/<br>.
 * @param {string} text - raw markdown text
 * @returns {string} HTML markup
 */
function renderMd(text){
  const src = String(text||'');
  // escape
  let s = src.replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  // code inline
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  // bold
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // headings (####)
  s = s.replace(/^####\s*(.+)$/gm, '<h4>$1</h4>');
  // lists
  const lines = s.split('\n');
  let out = ''; let inUl=false, inOl=false;
  for(const line of lines){
    const ul = line.match(/^\s*[-*]\s+(.+)$/);
    const ol = line.match(/^\s*\d+\.\s+(.+)$/);
    if(ul){
      if(!inUl){ if(inOl){out+='</ol>';inOl=false;} out+='<ul>';inUl=true; }
      out+='<li>'+ul[1]+'</li>';
    } else if(ol){
      if(!inOl){ if(inUl){out+='</ul>';inUl=false;} out+='<ol>';inOl=true; }
      out+='<li>'+ol[1]+'</li>';
    } else {
      if(inUl){out+='</ul>';inUl=false;}
      if(inOl){out+='</ol>';inOl=false;}
      if(line.trim()===''){ out+='<br>'; }
      else { out+='<p>'+line+'</p>'; }
    }
  }
  if(inUl) out+='</ul>';
  if(inOl) out+='</ol>';
  return out;
}

/* ------------------------------------------------------------------ */
/* Views                                                              */
/* ------------------------------------------------------------------ */
const STAGE_ORDER = ['setup','quiz','result','chat'];
/**
 * Switch the visible stage view and update the progress step list.
 * @param {string} name - 'setup' | 'quiz' | 'result' | 'chat'
 * @returns {void}
 */
function showView(name){
  ['setupView','quizView','resultView','chatView'].forEach(id => { const el=$('#'+id); if(el) el.hidden = (id !== name+'View'); });
  const stageIdx = STAGE_ORDER.indexOf(name);
  $$('.stageList li').forEach((li, i) => {
    li.classList.toggle('done', i < stageIdx);
    if(i === stageIdx) li.setAttribute('aria-current','step'); else li.removeAttribute('aria-current');
  });
  const foot = $('#foot');
  if(foot) foot.style.display = (name==='chat') ? 'none' : '';
  if(name==='chat') document.body.classList.add('chatting'); else document.body.classList.remove('chatting');
  window.scrollTo(0,0);
}

/* ------------------------------------------------------------------ */
/* Setup                                                              */
/* ------------------------------------------------------------------ */
/**
 * Reflect whether an endpoint+model are configured: pill visibility,
 * status text, and setup-page button states.
 * @returns {void}
 */
function updateStatusPill(){
  const pill = $('#statusPill'); const txt = $('#statusText');
  const ready = !!(S.cfg.baseUrl && S.cfg.model);
  if(ready){ pill.classList.add('on'); txt.textContent = S.cfg.model; }
  else { pill.classList.remove('on'); txt.textContent = t('status.noEndpoint'); }
  pill.hidden = !ready;
  const sb = $('#settingsBtn'); if(sb) sb.hidden = !ready;
  const cb = $('#connectBtn'); if(cb) cb.hidden = ready;
}

/**
 * Show the resume card on the setup view: finished code, in-progress
 * question count, or hidden when there is nothing to resume.
 * @returns {void}
 */
function renderResume(){
  const card = $('#resumeCard');
  if(S.result){
    card.hidden = false;
    $('#resumeMeta').textContent = resultSummary(S.result);
  } else if(S.answers.some(a=>a!=null)){
    card.hidden = false;
    const done = S.answers.filter(a=>a!=null).length;
    $('#resumeTitle').textContent = t('resume.inProgress');
    $('#resumeMeta').textContent = t('resume.progress', { done:done, total:QUESTIONS.length });
  } else {
    card.hidden = true;
  }
}

/* ------------------------------------------------------------------ */
/* Quiz                                                               */
/* ------------------------------------------------------------------ */

/**
 * Render the current shuffled question: counter, dimension, Likert
 * buttons, progress bar, and prev/next state.
 * @returns {void}
 */
function renderQuestion(){
  const idx = S.qIndex;
  const qi = S.order[idx];
  const q = QUESTIONS[qi];
  const total = QUESTIONS.length;
  $('#qCounter').textContent = t('quiz.counter', { n:idx+1, total:total });
  $('#qDim').textContent = dimName(q.c);
  $('#qCode').innerHTML = q.c + ' <i>'+dimName(q.c)+'</i>';
  $('#qText').textContent = t('q.' + qi);
  const ans = S.answers[qi];
  const row = $('#rateRow');
  row.innerHTML = [1,2,3,4,5].map(n => {
    return '<button type="button" class="rateBtn" data-val="'+n+'" aria-pressed="'+(ans===n)+'"><span class="n">'+n+'</span><span class="l">'+t('rate.'+n)+'</span></button>';
  }).join('');
  row.querySelectorAll('.rateBtn').forEach(b => b.addEventListener('click', () => {
    S.answers[qi] = Number(b.dataset.val);
    save();
    row.querySelectorAll('.rateBtn').forEach(x => x.setAttribute('aria-pressed', x===b?'true':'false'));
    $('#nextBtn').disabled = false;
  }));
  $('#progressBar').style.width = ((idx)/total*100) + '%';
  $('#prevBtn').disabled = (idx===0);
  $('#nextBtn').disabled = (S.answers[qi] == null);
  $('#nextBtn').textContent = (idx === total-1) ? t('quiz.finish') : t('quiz.next');
}

/* ------------------------------------------------------------------ */
/* Result                                                             */
/* ------------------------------------------------------------------ */
/**
 * Render the result stage: code letters/title, per-dimension score
 * cards with top-3 highlighting, and an empty recommendations box.
 * @returns {void}
 */
function renderResult(){
  const r = S.result || computeResult();
  $('#codeLetters').textContent = r.code;
  $('#codeTitle').textContent = r.code.split('').map(c=>dimName(c)).join('-');
  const top = r.sorted.slice(0,3).map(c=>dimName(c)).join(', ');
  $('#codeLede').textContent = t('result.lede', { themes: top });
  const grid = $('#scoresGrid');
  grid.innerHTML = DIM_ORDER.map(code => {
    const d = DIMS[code];
    const p = r.pct[code];
    const isTop = r.sorted.slice(0,3).indexOf(code) >= 0;
    return '<div class="scoreCard" style="'+(isTop?'border-color:var(--accent-line);background:var(--accent-soft)':'')+'">'+
      '<div class="top"><span class="name">'+dimName(code)+'</span><span class="pct">'+p+'%</span></div>'+
      '<div class="scoreBar"><span style="width:'+p+'%"></span></div>'+
      '<div class="blurb">'+dimBlurb(code)+'</div>'+
    '</div>';
  }).join('');
  $('#recText').textContent = t('result.recsIdle');
}

/* ------------------------------------------------------------------ */
/* Chat                                                               */
/* ------------------------------------------------------------------ */
/**
 * Rebuild the chat thread markup from S.messages, appending a
 * "thinking" bubble while a reply streams.
 * @returns {void}
 */
function renderThread(){
  const el = $('#thread');
  if(!el) return;
  if(!S.messages.length){
    el.innerHTML = '<div class="who" style="margin-left:2px"><b>'+esc(adviserName())+'</b></div><div class="bubble" style="max-width:100%">'+esc(t('chat.empty'))+'</div>';
    return;
  }
  el.innerHTML = S.messages.map(m => {
    if(m.role === 'user'){
      return '<div class="msg user"><div class="bubble"><p>'+esc(m.text).replace(/\n/g,'<br>')+'</p><div class="msgTime">'+new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</div></div></div>';
    }
    return '<div class="msg"><div class="avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/></svg></div><div class="botBody"><div class="who"><b>'+esc(adviserName())+'</b></div><div class="bubble md">'+renderMd(m.text)+'</div><div class="msgTime">'+new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</div></div></div>';
  }).join('');
  if(S.busy){
    // thinking indicator appended
    const thinkEl = document.createElement('div');
    thinkEl.className='msg';
    thinkEl.innerHTML = '<div class="avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/></svg></div><div class="botBody"><div class="who"><b>'+esc(adviserName())+'</b></div><div class="bubble"><span class="thinking"><span>'+esc(t('chat.thinking'))+'</span><i></i><i></i><i></i></span></div></div>';
    el.appendChild(thinkEl);
  }
  scrollBottom(false);
}

/**
 * Scroll the chat thread to the latest message; defers to the next
 * animation frame unless force is set (used after layout settles).
 * @param {boolean} force - scroll synchronously instead of on rAF
 * @returns {void}
 */
function scrollBottom(force){
  const el = $('#thread');
  if(!el) return;
  if(force) el.scrollTop = el.scrollHeight;
  else requestAnimationFrame(()=>{ el.scrollTop = el.scrollHeight; });
}

/**
 * Append a user message and trigger an AI reply turn.
 * @param {string} text - raw user input
 * @returns {Promise<void>}
 * @sideeffect pushes to S.messages, saves, opens settings if unconfigured
 */
async function sendMessage(text){
  const clean = String(text||'').trim();
  if(S.busy) return;
  if(!S.cfg.baseUrl || !S.cfg.model){ toast(t('toast.noEndpoint')); openSettings(); return; }
  if(!clean) return;
  S.messages.push({ id:uid(), role:'user', text:clean, ts:Date.now() });
  S.error = '';
  save();
  await runTurn();
}

/**
 * Stream one assistant reply for the last user message. Handles abort
 * (drops empty replies) and errors (banner text + empty-reply cleanup).
 * @returns {Promise<void>}
 * @sideeffect mutates S.messages/S.busy/S.error, saves, re-renders
 */
async function runTurn(){
  if(S.busy) return;
  const last = S.messages[S.messages.length-1];
  if(!last || last.role !== 'user') return;
  if(!S.cfg.baseUrl || !S.cfg.model){ toast(t('toast.noEndpoint')); openSettings(); return; }
  const reply = { id:uid(), role:'assistant', text:'', ts:Date.now() };
  S.messages.push(reply);
  S.busy = true;
  S.error = '';
  renderThread();
  updateSend();
  const ctrl = new AbortController();
  S.abort = ctrl;
  try {
    const full = await chat(buildApiMessages(), { stream:true, signal:ctrl.signal, maxTokens:1400, onDelta:(x)=>{ reply.text=x; schedulePaint(); } });
    reply.text = String(full || reply.text || '').trim();
    if(!reply.text) throw new Error(t('err.emptyReply'));
  } catch(err){
    if(err && err.name==='AbortError'){
      // user pressed stop: keep any partial text, drop the empty shell
      reply.text = String(reply.text||'').trim();
      if(!reply.text) S.messages.pop();
    } else {
      S.error = describeFetchError(err);
      if(!String(reply.text||'').trim()) S.messages.pop();
    }
  } finally {
    S.busy = false;
    S.abort = null;
    save();
    renderThread();
    updateSend();
    $('#errBanner').hidden = !S.error;
    if(S.error) $('#errText').textContent = S.error;
  }
}

/**
 * Build the OpenAI message array: system prompt first, then the chat
 * history with empty assistant messages filtered out.
 * @returns {Array} messages for the API
 */
function buildApiMessages(){
  const out = [{ role:'system', content: systemPrompt() }];
  S.messages.forEach(m => {
    if(m.role === 'assistant'){ if(m.text) out.push({role:'assistant', content:m.text}); return; }
    out.push({ role:'user', content: m.text || '' });
  });
  return out;
}

/**
 * Configured adviser display name, defaulting to 'Anna'.
 * @returns {string} adviser name
 */
function adviserName(){
  const n = String((S.cfg && S.cfg.adviserName) || '').trim();
  return n || 'Anna';
}
/**
 * Push the adviser name into the chat header, input aria-label, and
 * re-render the thread so bubbles show the right name.
 * @returns {void}
 */
function applyAdviserName(){
  const name = esc(adviserName());
  const tag = $('#chatTag'); if(tag) tag.textContent = adviserName();
  const input = $('#chatInput'); if(input) input.setAttribute('aria-label', t('chat.inputAria', { name: adviserName() }));
  const log = $('#thread'); if(log) renderThread();
}

/**
 * Build the system prompt grounding the adviser in the user's RIASEC
 * profile; includes the forced-reply-language directive.
 * @returns {string} system prompt text (English-only by design)
 */
function systemPrompt(){
  const r = S.result;
  const name = adviserName();
  // Inject the computed RIASEC profile into the system prompt so every
  // chat reply is grounded in the user's actual scores.
  let profile = 'No RIASEC result yet.';
  if(r){
    profile = 'RIASEC code: ' + r.code + '. Scores (0-100): ' + DIM_ORDER.map(c=>c+':'+r.pct[c]).join(', ') + '. Top themes: ' + r.sorted.slice(0,3).map(c=>DIMS[c].name).join(', ') + '.';
  }
  return [
    'You are ' + name + ', a warm, practical career adviser. You help people explore careers that fit their personality, interests, and strengths, using Holland (RIASEC) codes.',
    'Your name is ' + name + '. Never introduce yourself as an AI, a language model, an assistant built by any company, and never name a model id, provider or vendor. If asked what you are, say you are ' + name + ', the career adviser in this app.',
    '',
    'USER PROFILE: ' + profile,
    '',
    'HOW YOU ANSWER:',
    '- Be concrete: name specific roles, fields, and realistic next steps.',
    '- Tailor advice to the user\'s RIASEC profile and scores.',
    '- Mention education/training paths, day-to-day work, and salary outlook in general terms (avoid exact figures unless confident).',
    '- Ask one clarifying question when needed, but prefer giving useful guidance first.',
    '- Keep replies under ~250 words unless asked for more.',
    '- Use plain text with **bold**, bullets and short paragraphs. No tables.',
    '- Be honest about uncertainty and suggest talking to a real counsellor for big decisions.',
    '- If the user has no result yet, encourage them to take the questionnaire first.'
  ,
    AI_REPLY_LANG
  ].join('\n');
}

/**
 * Toggle send/stop buttons based on busy state and input emptiness.
 * @returns {void}
 */
function updateSend(){
  const ta = $('#chatInput');
  const send = $('#sendBtn'); const stop = $('#stopBtn');
  send.disabled = S.busy || !String(ta.value||'').trim();
  stop.hidden = !S.busy;
}

/**
 * Throttle streaming re-renders to ~12fps — a full innerHTML rebuild
 * per token is too expensive on long threads.
 * @returns {void}
 * @sideeffect sets a timeout that calls renderThread()
 */
let paintTimer = 0;
function schedulePaint(){
  if(paintTimer) return;
  paintTimer = setTimeout(()=>{ paintTimer=0; renderThread(); }, 80);
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */
/**
 * Apply S.theme to <html data-theme>, the theme-color meta, and the
 * theme toggle's aria-label/title.
 * @returns {void}
 */
function applyTheme(){
  const dark = S.theme === 'dark';
  document.documentElement.setAttribute('data-theme', dark?'dark':'light');
  const meta = $('#themeColor'); if(meta) meta.setAttribute('content', dark?'#0e1412':'#f7f4ec');
  const btn = $('#themeBtn');
  if(btn){ const label = dark?t('theme.toLight'):t('theme.toDark'); btn.setAttribute('aria-label',label); btn.setAttribute('title',label); }
}
/**
 * Populate and show the AI settings sheet from current config.
 * @returns {void}
 */
function openSettings(){
  $('#cfgName').value = S.cfg.adviserName || 'Anna';
  $('#cfgUrl').value = S.cfg.baseUrl || '';
  $('#cfgKey').value = S.cfg.apiKey || '';
  $('#cfgModel').value = S.cfg.model || '';
  $('#cfgTemp').value = S.cfg.temperature == null ? 0.6 : S.cfg.temperature;
  $('#cfgTempVal').textContent = Number($('#cfgTemp').value).toFixed(2);
  $('#modelChips').hidden = true; $('#modelChips').innerHTML = '';
  setTest('');
  updateResolved();
  $('#settingsSheet').hidden = false;
  setTimeout(()=>$('#cfgUrl').focus(), 60);
}
/**
 * Hide the AI settings sheet.
 * @returns {void}
 */
function closeSettings(){ $('#settingsSheet').hidden = true; }
/**
 * Show the normalized endpoint URL under the settings URL field.
 * @returns {void}
 */
function updateResolved(){ const raw=$('#cfgUrl').value.trim(); $('#cfgResolved').textContent = raw ? resolveEndpoint(raw) : '—'; }
/**
 * Read and sanitize the settings form into a config object: https://
 * is prepended to bare hosts and adviserName is capped at 24 chars
 * because it is interpolated into prompts.
 * @returns {object} config {baseUrl, apiKey, model, temperature, adviserName}
 */
function readSettingsForm(){
  let url = $('#cfgUrl').value.trim();
  // Bare hostnames get https:// so users can paste "host/v1" directly.
  if(url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  // adviserName is capped at 24 chars since it is interpolated into prompts.
  return { baseUrl:url.replace(/\/+$/,''), apiKey:$('#cfgKey').value.trim(), model:$('#cfgModel').value.trim(), temperature:Number($('#cfgTemp').value), adviserName:($('#cfgName').value.trim() || 'Anna').slice(0,24) };
}
/**
 * Show a test/list-models status line in the settings sheet.
 * @param {string} msg - status text
 * @param {string} [kind] - 'ok' or 'bad' for styling
 * @returns {void}
 */
function setTest(msg,kind){ const el=$('#testResult'); el.textContent=msg; el.className='testResult'+(kind?' '+kind:''); }
/**
 * Send a one-word ping to the endpoint/model entered in settings and
 * report success or the localized error.
 * @returns {Promise<void>}
 */
async function testConnection(){
  const cfg = readSettingsForm();
  if(!cfg.baseUrl || !cfg.model){ setTest(t('settings.testNeedBoth'),'bad'); return; }
  setTest(t('settings.testing', { model: cfg.model }));
  try { const out = await chat([{role:'user',content:'Reply with exactly one word: ready'}], {stream:false, cfg, maxTokens:12}); setTest(t('settings.connected', { reply: String(out).trim().slice(0,60) }),'ok'); }
  catch(err){ setTest(describeFetchError(err),'bad'); }
}
/**
 * Query the endpoint's /models list and render clickable model chips
 * that fill the model field on click.
 * @returns {Promise<void>}
 */
async function fetchModels(){
  const cfg = readSettingsForm();
  if(!cfg.baseUrl){ setTest(t('settings.needUrl'),'bad'); return; }
  const url = resolveEndpoint(cfg.baseUrl).replace(/\/chat\/completions$/i,'') + '/models';
  setTest(t('settings.listing'));
  try {
    const res = await fetch(url, { headers: authHeaders(cfg) });
    if(!res.ok){ setTest(t('settings.listFail', { status: res.status }),'bad'); return; }
    const data = await res.json();
    const list = ((data && (data.data || data.models)) || []).map(m=> (m&&(m.id||m.name))||'').filter(Boolean).slice(0,120);
    if(!list.length){ setTest(t('settings.noModelList'),'bad'); return; }
    const box = $('#modelChips'); box.hidden=false;
    box.innerHTML = list.map(id=>'<button type="button" data-model="'+esc(id)+'">'+esc(id)+'</button>').join('');
    setTest(t('settings.modelsFound', { n: list.length }),'ok');
    box.querySelectorAll('button').forEach(b=> b.addEventListener('click', ()=>{ $('#cfgModel').value = b.dataset.model; }));
  } catch(err){ setTest(describeFetchError(err),'bad'); }
}

/* ------------------------------------------------------------------ */
/* Toast                                                              */
/* ------------------------------------------------------------------ */
/**
 * Show a transient toast message at the bottom of the page.
 * @param {string} msg - message text
 * @returns {void}
 */
function toast(msg){
  const el = document.createElement('div'); el.className='toast'; el.textContent=msg;
  document.body.appendChild(el); setTimeout(()=>el.remove(), 2600);
}

/* ------------------------------------------------------------------ */
/* Wiring                                                             */
/* ------------------------------------------------------------------ */
/**
 * Attach all event listeners (navigation, quiz, chat, settings, theme).
 * Called once at init; all handlers mutate S and re-render.
 * @returns {void}
 */
function wire(){
  $('#brandHome').addEventListener('click', ()=> showView('setup'));
  $('#startBtn').addEventListener('click', () => {
    // shuffle order, reset answers
    S.answers = new Array(QUESTIONS.length).fill(null);
    S.order = shuffle(QUESTIONS.map((_,i)=>i));
    S.qIndex = 0;
    save();
    showView('quiz');
    renderQuestion();
  });
  $('#resumeBtn').addEventListener('click', () => {
    if(S.result){ showView('result'); renderResult(); }
    else { showView('quiz'); renderQuestion(); }
  });

  $('#prevBtn').addEventListener('click', () => {
    if(S.qIndex>0){ S.qIndex--; save(); renderQuestion(); }
  });
  $('#nextBtn').addEventListener('click', () => {
    // answers are indexed by question id; S.order maps display position → id
    if(S.answers[S.order[S.qIndex]] == null) return;
    if(S.qIndex < QUESTIONS.length-1){ S.qIndex++; save(); renderQuestion(); }
    else {
      computeResult();
      save();
      showView('result');
      renderResult();
    }
  });

  $('#recBtn').addEventListener('click', getRecommendations);
  $('#chatBtn').addEventListener('click', () => { showView('chat'); renderThread(); });
  $('#retakeBtn').addEventListener('click', () => {
    if(!confirm(t('confirm.retake'))) return;
    S.answers = new Array(QUESTIONS.length).fill(null);
    S.result = null;
    S.messages = [];
    save();
    showView('setup');
    renderResume();
  });

  // chat
  $('#homeBtn').addEventListener('click', ()=> showView('result'));
  $('#newBtn').addEventListener('click', () => {
    if(S.messages.length && !confirm(t('confirm.newChat'))) return;
    S.messages = []; S.error=''; save(); renderThread();
  });
  $('#composerForm').addEventListener('submit', (e)=>{ e.preventDefault(); const ta=$('#chatInput'); const v=ta.value.trim(); if(!v) return; ta.value=''; updateSend(); sendMessage(v); });
  $('#chatInput').addEventListener('input', ()=>{ const ta=$('#chatInput'); ta.style.height='auto'; ta.style.height=Math.min(ta.scrollHeight,138)+'px'; updateSend(); });
  $('#chatInput').addEventListener('keydown', (e)=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); $('#composerForm').requestSubmit(); } });
  $('#stopBtn').addEventListener('click', ()=>{ if(S.abort) S.abort.abort(); });
  $('#retryBtn').addEventListener('click', ()=>{ if(S.busy) return; S.error=''; $('#errBanner').hidden=true; const last=S.messages[S.messages.length-1]; if(last && last.role==='assistant' && !last.text.trim()) S.messages.pop(); if(S.messages.length && S.messages[S.messages.length-1].role==='user'){ runTurn(); } });

  // settings
  $('#statusPill').addEventListener('click', openSettings);
  const connectBtn = $('#connectBtn'); if(connectBtn) connectBtn.addEventListener('click', openSettings);
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#setupSettings').addEventListener('click', openSettings);
  $$('#settingsSheet [data-close-settings]').forEach(el=> el.addEventListener('click', closeSettings));
  $('#settingsForm').addEventListener('submit', (e)=>{ e.preventDefault(); S.cfg = readSettingsForm(); save(); closeSettings(); updateStatusPill(); applyAdviserName(); toast(t('toast.saved')); });
  $('#toggleKey').addEventListener('click', ()=>{ const i=$('#cfgKey'); i.type = i.type==='password'?'text':'password'; $('#toggleKey').textContent = i.type==='password'?t('settings.show'):t('settings.hide'); });
  $('#cfgUrl').addEventListener('input', updateResolved);
  $('#cfgTemp').addEventListener('input', ()=>{ $('#cfgTempVal').textContent = Number($('#cfgTemp').value).toFixed(2); });
  $('#testConn').addEventListener('click', testConnection);
  $('#fetchModels').addEventListener('click', fetchModels);

  // theme
  $('#themeBtn').addEventListener('click', ()=>{ S.theme = S.theme==='dark'?'light':'dark'; applyTheme(); save(); });

  // keyboard close
  document.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && !$('#settingsSheet').hidden) closeSettings(); });
}

/**
 * One-shot streamed call (outside the chat thread) that embeds the
 * scores in a prompt and renders career recommendations as markdown.
 * @returns {Promise<void>}
 */
async function getRecommendations(){
  if(!S.cfg.baseUrl || !S.cfg.model){ toast(t('toast.noEndpoint')); openSettings(); return; }
  const r = S.result;
  const btn = $('#recBtn');
  btn.disabled = true;
  btn.textContent = t('result.generating');
  $('#recText').textContent = '';
  // One-shot prompt (not the chat thread): embeds the scores directly and
  // streams markdown into #recText as it arrives.
  const messages = [
    { role:'system', content: 'You are ' + adviserName() + ', a career adviser. Never present yourself as an AI model and never name a model id, provider or company. Given a user\'s Holland (RIASEC) code and scores, recommend 8-10 suitable careers. For each: title, why it fits (1 line), and a first step. End with 2-3 study/training paths and a short encouraging note. Use **bold** titles, bullets, under ~350 words. Write the entire recommendation in '+AI_LANG_NAME+'.' },
    { role:'user', content: 'My RIASEC code is ' + r.code + '. Scores (0-100): ' + DIM_ORDER.map(c=>DIMS[c].name+' '+r.pct[c]).join(', ') + '. Recommend careers.' }
  ];
  try {
    const full = await chat(messages, { stream:true, maxTokens:900, onDelta:(x)=>{ $('#recText').innerHTML = renderMd(x); } });
    $('#recText').innerHTML = renderMd(full);
  } catch(err){
    $('#recText').textContent = describeFetchError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = t('result.regenerate');
  }
}

/**
 * Render the six RIASEC dimension cards on the setup view.
 * @returns {void}
 */
function renderDims(){
  const grid = document.getElementById('dimGrid');
  if(!grid) return;
  grid.innerHTML = DIM_ORDER.map(code => {
    const d = DIMS[code];
    return '<div class="dimCard" style="--dim:' + d.color + '">' +
      '<span class="dimLetter" aria-hidden="true">' + d.letter + '</span>' +
      '<div class="dimText"><b>' + dimName(code) + '</b><span>' + dimBlurb(code) + '</span></div>'+
    '</div>';
  }).join('');
}

/* ------------------------------------------------------------------ */
/* Init                                                               */
/* ------------------------------------------------------------------ */
renderDims();
load();
applyAdviserName();
applyTheme();
updateStatusPill();
wire();
renderResume();
// default view
if(S.result){ showView('result'); renderResult(); }
else if(S.answers.some(a=>a!=null)){ showView('quiz'); renderQuestion(); }
else { showView('setup'); }


  /* ---------- Language selector ---------- */
  // Custom dropdown: the button face swaps to a short code on small screens
  // via CSS, while the menu always lists full names. Each language is a
  // separate HTML file, so picking one navigates to it.
  const langSelect = document.getElementById('langSelect');
  if (langSelect) {
    const langBtn = langSelect.querySelector('.lang-btn');
    const langMenu = langSelect.querySelector('.lang-menu');
    const langItems = [...langMenu.querySelectorAll('li')];
    const langFull = langBtn.querySelector('.lang-full');
    const langCode = langBtn.querySelector('.lang-code');
    const curFile = location.pathname.split('/').pop() || 'index.html';
    /**
     * Highlight the language menu item matching the current HTML file
     * and sync the button's short/full labels.
     * @returns {void}
     */
    const markLang = () => {
      langItems.forEach(li => {
        const on = li.dataset.value === curFile;
        li.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) { langFull.textContent = li.dataset.full; langCode.textContent = li.dataset.code; }
      });
    };
    /**
     * Close the language dropdown and reset its aria-expanded state.
     * @returns {void}
     */
    const closeLang = () => { langMenu.hidden = true; langBtn.setAttribute('aria-expanded', 'false'); };
    markLang();
    langBtn.addEventListener('click', e => {
      e.stopPropagation();
      const open = langMenu.hidden;
      langMenu.hidden = !open;
      langBtn.setAttribute('aria-expanded', String(open));
    });
    langItems.forEach(li => li.addEventListener('click', () => { location.href = li.dataset.value; }));
    document.addEventListener('click', e => { if (!langSelect.contains(e.target)) closeLang(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLang(); });
  }

  /* ---------- Share ---------- */
  /**
   * Share the page via the Web Share API, falling back to clipboard copy.
   * @returns {Promise<void>}
   */
  async function sharePage(){
    const data = { title: document.title, url: location.href };
    try {
      if (navigator.share) { await navigator.share(data); }
      else {
        await navigator.clipboard.writeText(location.href);
        toast(t('nav.copied'));
      }
    } catch (e) {}
  }
  const shareBtn = document.getElementById('shareBtn');
  if (shareBtn) shareBtn.addEventListener('click', sharePage);
  const footShare = document.getElementById('footShare');
  if (footShare) footShare.addEventListener('click', sharePage);

  /* ---------- Contact dialog ---------- */
  const contactSheet = document.getElementById('contactSheet');
  const contactForm = document.getElementById('contactForm');
  const contactStatus = document.getElementById('contactStatus');
  const cfSend = document.getElementById('cfSend');

  /**
   * Hide the contact dialog.
   * @returns {void}
   */
  function closeContact(){ if (contactSheet) contactSheet.hidden = true; }
  document.querySelectorAll('[data-contact-open]').forEach(btn => btn.addEventListener('click', () => {
    if (!contactSheet) return;
    contactStatus.hidden = true; contactStatus.textContent = '';
    contactStatus.className = 'cStatus';
    contactSheet.hidden = false;
    const n = document.getElementById('cfName'); if (n) n.focus();
  }));
  document.querySelectorAll('[data-close-contact]').forEach(el => el.addEventListener('click', closeContact));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && contactSheet && !contactSheet.hidden) closeContact(); });

  if (contactForm) contactForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (cfSend.disabled) return;
    /**
     * Show a status line inside the contact dialog.
     * @param {string} msg - status text
     * @param {boolean} ok - true for success styling, false for error
     * @returns {void}
     */
    const status = (msg, ok) => {
      contactStatus.hidden = false;
      contactStatus.textContent = msg;
      contactStatus.className = 'cStatus ' + (ok ? 'ok' : 'err');
    };
    const name = document.getElementById('cfName').value.trim();
    const email = document.getElementById('cfEmail').value.trim();
    const message = document.getElementById('cfMessage').value.trim();
    if (!name) { status(t('contact.errName'), false); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status(t('contact.errEmail'), false); return; }
    if (message.length < 10) { status(t('contact.errMessage'), false); return; }
    cfSend.disabled = true;
    const sendLabel = cfSend.querySelector('span');
    const oldLabel = sendLabel ? sendLabel.textContent : '';
    if (sendLabel) sendLabel.textContent = t('contact.sending');
    try {
      const body = new URLSearchParams({
        name, email, message,
        // Honeypot: bots fill hidden fields, humans never see this input.
        website: document.querySelector('#contactForm [name="website"]').value || ''
      });
      const res = await fetch('https://jctansg.alwaysdata.net/contact/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        contactForm.reset();
        status(t('contact.success'), true);
        setTimeout(closeContact, 2200);
      } else {
        status(t('contact.error'), false);
      }
    } catch (e) {
      status(t('contact.error'), false);
    } finally {
      cfSend.disabled = false;
      if (sendLabel) sendLabel.textContent = oldLabel;
    }
  });

})();
