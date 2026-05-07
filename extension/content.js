// ════════════════════════════════════════════════════
//  BrainBridge — Content Script v3
// ════════════════════════════════════════════════════

const BB_MIN_SECS = 30;
const PLATFORM = (() => {
  const h = location.hostname;
  if (h.includes('claude.ai'))   return 'claude';
  if (h.includes('chatgpt.com') || h.includes('chat.openai.com')) return 'chatgpt';
  if (h.includes('gemini.google')) return 'gemini';
  return 'unknown';
})();

function dbg(...a) { console.log('%c[BrainBridge]', 'color:#5b7fa6;font-weight:bold', ...a); }

// ════════════════════════════════════════════════════
//  PERSISTANCE SCORE
// ════════════════════════════════════════════════════
function loadScore() { try { return parseInt(localStorage.getItem('bb_total_score') || '0'); } catch { return 0; } }
function saveScore(n) { try { localStorage.setItem('bb_total_score', n); } catch {} }
let BB_TOTAL_SCORE = loadScore();

// ════════════════════════════════════════════════════
//  SÉLECTEURS
// ════════════════════════════════════════════════════
const STOP_SEL = {
  chatgpt: ['button[data-testid="stop-button"]','button[aria-label="Stop streaming"]','button[aria-label="Arrêter le streaming"]','button[aria-label="Stop generating"]'],
  claude:  ['button[aria-label="Stop Response"]','button[aria-label="Stop"]','button[data-testid="stop-button"]'],
  gemini:  ['button[aria-label="Stop response"]','button[aria-label="Arrêter la réponse"]','.stop-button'],
};
const SEND_SEL = {
  chatgpt: ['button[data-testid="send-button"]','button[aria-label="Send prompt"]','button[aria-label="Envoyer le message"]'],
  claude:  ['button[aria-label="Send Message"]','button[data-testid="send-button"]'],
  gemini:  ['button[aria-label="Send message"]','button[aria-label="Envoyer le message"]','button.send-button'],
};

function queryAny(list) { for (const s of list) { try { const el=document.querySelector(s); if(el) return el; } catch {} } return null; }
function matchesAny(el, list) { for (const s of list) { try { if(el.matches(s)||el.closest(s)) return true; } catch {} } return false; }

// ════════════════════════════════════════════════════
//  ÉTAT GÉNÉRATION
// ════════════════════════════════════════════════════
let isGenerating = false, generationStart = null, pollIv = null;

document.addEventListener('click', (e) => {
  if (isGenerating) return;
  if (matchesAny(e.target, SEND_SEL[PLATFORM] || [])) setTimeout(onGenerationStart, 150);
}, true);

document.addEventListener('keydown', (e) => {
  if (isGenerating || e.key !== 'Enter' || e.shiftKey) return;
  const a = document.activeElement;
  if (a && (a.tagName==='TEXTAREA'||a.contentEditable==='true'||a.getAttribute('role')==='textbox'))
    setTimeout(onGenerationStart, 150);
}, true);

function onGenerationStart() {
  if (isGenerating) return;
  isGenerating = true; generationStart = Date.now();
  BB.showLaunching();
  if (pollIv) clearInterval(pollIv);
  let phase = 'waiting_appear', wait = 0;
  pollIv = setInterval(() => {
    if (!isGenerating) { clearInterval(pollIv); return; }
    const stopEl = queryAny(STOP_SEL[PLATFORM] || []);
    if (phase === 'waiting_appear') {
      if (stopEl) phase = 'waiting_gone';
      else { wait += 350; if (wait >= 8000) { clearInterval(pollIv); onGenerationEnd(); } }
    } else if (phase === 'waiting_gone') {
      if (!stopEl) { clearInterval(pollIv); onGenerationEnd(); }
    }
  }, 350);
}

function onGenerationEnd() {
  if (!isGenerating) return;
  isGenerating = false;
  const dur = Math.round((Date.now() - generationStart) / 1000);
  BB.showDone(dur);
}

// ════════════════════════════════════════════════════
//  CATALOGUE DE JEUX
// ════════════════════════════════════════════════════
const GAME_CATALOG = [
  { id:'math',      name:'Calcul Mental',   icon:'🧮', desc:'QCM arithmétique, difficulté croissante', diff:'easy',   unlock:0   },
  { id:'memory',    name:'Mémoire Visuelle',icon:'🔲', desc:'Mémorise et reproduis le motif',          diff:'medium', unlock:0   },
  { id:'words',     name:'Anagrammes',      icon:'🔤', desc:'Reconstitue le mot mélangé',              diff:'medium', unlock:0   },
  { id:'breathing', name:'Respiration 4-7-8',icon:'🌬️',desc:'Technique anti-stress, baisse le cortisol',diff:'calm', unlock:0   },
  { id:'sequence',  name:'Séquence',        icon:'🎮', desc:'Répète la séquence de couleurs',          diff:'hard',   unlock:50  },
  { id:'typing',    name:'Frappe Rapide',   icon:'⌨️', desc:'Tape le mot avant la fin du timer',       diff:'hard',   unlock:80  },
  { id:'trivia',    name:'Culture Générale',icon:'🧠', desc:'Questions vrai/faux et QCM',              diff:'medium', unlock:120 },
  { id:'pattern',   name:'Odd One Out',     icon:'🔍', desc:'Trouve l\'intrus dans la série',          diff:'medium', unlock:160 },
  { id:'boxbreath', name:'Box Breathing',   icon:'🟦', desc:'Méthode des Navy SEALs contre le stress', diff:'calm',   unlock:200 },
];

const RELAX_IDS = ['breathing', 'boxbreath'];

// ════════════════════════════════════════════════════
//  OVERLAY UI
// ════════════════════════════════════════════════════
const BB = (() => {

  const div = document.createElement('div');
  div.id = 'brainbridge-overlay';
  div.innerHTML = `
    <div class="bb-header">
      <div class="bb-logo">Brain<span>Bridge</span></div>
      <div class="bb-platform bb-active" id="bb-plat">${{claude:'Claude',chatgpt:'ChatGPT',gemini:'Gemini'}[PLATFORM]||PLATFORM}</div>
      <button class="bb-close" id="bb-close">✕</button>
    </div>
    <div class="bb-body">

      <!-- LAUNCHING -->
      <div class="bb-screen bb-on" id="bb-launching">
        <div class="bb-pulse">⚡</div>
        <div class="bb-elapsed" id="bb-elapsed">0 s</div>
        <div class="bb-sub">L'IA travaille…<br>Jeu dans <span id="bb-cd">3</span> secondes</div>
      </div>

      <!-- HUB -->
      <div class="bb-screen" id="bb-hub">
        <div class="bb-prog-wrap"><div class="bb-prog-fill" id="bb-prog" style="width:50%"></div></div>
        <div class="bb-meta"><span id="bb-hub-elapsed">0 s</span><span id="bb-hub-score">Score : 0</span></div>
        <div class="bb-score-display">
          <div><div class="bb-score-label">Score total (toutes sessions)</div><div class="bb-score-num" id="bb-total-score">0</div></div>
          <div style="font-size:.72rem;color:var(--muted);text-align:right">Points pour<br>débloquer des jeux</div>
        </div>
        <div class="bb-tabs">
          <button class="bb-tab bb-tab-active" data-tab="games">🎮 Jeux</button>
          <button class="bb-tab" data-tab="relax">🌿 Relaxation</button>
        </div>
        <div id="bb-tab-games" class="bb-game-list"></div>
        <div id="bb-tab-relax" class="bb-game-list" style="display:none"></div>
      </div>

      <!-- GAME -->
      <div class="bb-screen" id="bb-game">
        <div class="bb-game-header">
          <button class="bb-back" id="bb-back">← Hub</button>
          <h3 id="bb-game-title">Jeu</h3>
          <div class="bb-score-badge">Score : <span id="bb-gscore">0</span></div>
        </div>
        <div class="bb-game-area" id="bb-game-area"></div>
      </div>

      <!-- DONE -->
      <div class="bb-screen" id="bb-done">
        <div class="bb-done-icon">🧠</div>
        <div class="bb-done-title">L'IA a terminé !</div>
        <div id="bb-unlock-toast" style="display:none"></div>
        <div class="bb-score-box">
          <div class="bb-srow"><span>Durée de génération</span><span class="bb-v" id="bd-dur">0 s</span></div>
          <div class="bb-srow"><span>Jeux joués</span><span class="bb-v" id="bd-games">0</span></div>
          <div class="bb-srow"><span>Score cette session</span><span class="bb-v" id="bd-score">0</span></div>
          <div class="bb-srow"><span>Score total</span><span class="bb-v" id="bd-total">0</span></div>
          <div style="border-top:1.5px solid var(--border);padding-top:8px;">
            <div class="bb-brain-label"><span>Activité cérébrale</span><span id="bd-pct">0%</span></div>
            <div class="bb-brain-bar"><div class="bb-brain-fill" id="bd-bar" style="width:0%"></div></div>
          </div>
        </div>
        <button class="bb-btn bb-sec" id="bb-dismiss">Fermer</button>
      </div>

    </div>
  `;
  document.body.appendChild(div);

  // ─── State ───
  const st = { totalScore:0, gamesPlayed:0, gameScore:0, intervals:[], activeTab:'games' };
  function clearIvs() { st.intervals.forEach(clearInterval); st.intervals = []; }
  function show(id) { div.querySelectorAll('.bb-screen').forEach(s=>s.classList.remove('bb-on')); div.querySelector('#'+id).classList.add('bb-on'); }
  function open()  { div.classList.add('bb-visible'); }
  function close() { div.classList.remove('bb-visible'); }

  div.querySelector('#bb-close').addEventListener('click', close);
  div.querySelector('#bb-dismiss').addEventListener('click', close);

  // ─── Tabs ───
  div.querySelectorAll('.bb-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      div.querySelectorAll('.bb-tab').forEach(t=>t.classList.remove('bb-tab-active'));
      tab.classList.add('bb-tab-active');
      const which = tab.dataset.tab;
      div.querySelector('#bb-tab-games').style.display = which==='games' ? 'flex' : 'none';
      div.querySelector('#bb-tab-relax').style.display = which==='relax'  ? 'flex' : 'none';
    });
  });

  // ─── Build hub lists ───
  function buildHub() {
    div.querySelector('#bb-total-score').textContent = BB_TOTAL_SCORE;
    const gList = div.querySelector('#bb-tab-games');
    const rList = div.querySelector('#bb-tab-relax');
    gList.innerHTML = ''; rList.innerHTML = '';

    GAME_CATALOG.forEach(g => {
      const unlocked = BB_TOTAL_SCORE >= g.unlock;
      const item = document.createElement('div');
      item.className = 'bb-game-item' + (unlocked ? '' : ' bb-locked');
      item.dataset.game = g.id;
      item.innerHTML = `
        <div class="bb-gi">${g.icon}</div>
        <div class="bb-ginfo">
          <div class="bb-gname">${g.name}</div>
          <div class="bb-gdesc">${g.desc}</div>
          ${!unlocked ? `<div class="bb-unlock-progress">🔒 Débloque à ${g.unlock} pts (il te manque ${g.unlock - BB_TOTAL_SCORE})</div>` : ''}
        </div>
        <div class="bb-diff bb-${g.diff}">${{easy:'Facile',medium:'Moyen',hard:'Difficile',calm:'Zen'}[g.diff]}</div>
      `;
      if (unlocked) {
        item.addEventListener('click', () => { clearIvs(); launchGame(g.id); });
      }
      if (RELAX_IDS.includes(g.id)) rList.appendChild(item);
      else gList.appendChild(item);
    });
  }

  // ─── LAUNCHING ───
  function showLaunching() {
    clearIvs(); st.totalScore=0; st.gamesPlayed=0; st.gameScore=0;
    open(); show('bb-launching');
    const elEl = div.querySelector('#bb-elapsed'), cdEl = div.querySelector('#bb-cd');
    let cd = 3; cdEl.textContent = cd;
    const elIv = setInterval(() => { elEl.textContent = Math.round((Date.now()-generationStart)/1000)+' s'; }, 500);
    st.intervals.push(elIv);
    const cdIv = setInterval(() => { cd--; cdEl.textContent=cd; if(cd<=0){clearInterval(cdIv);showHub();} }, 1000);
    st.intervals.push(cdIv);
  }

  // ─── HUB ───
  function showHub() {
    buildHub(); show('bb-hub');
    const hubIv = setInterval(() => {
      const e = Math.round((Date.now()-generationStart)/1000);
      div.querySelector('#bb-hub-elapsed').textContent = e+' s';
      div.querySelector('#bb-hub-score').textContent   = 'Score : '+st.totalScore;
      div.querySelector('#bb-prog').style.width = ((e%30)/30*100)+'%';
    }, 800);
    st.intervals.push(hubIv);
  }

  // ─── GAME LAUNCHER ───
  const TITLES = { math:'🧮 Calcul Mental', memory:'🔲 Mémoire', words:'🔤 Anagrammes',
    sequence:'🎮 Séquence', typing:'⌨️ Frappe', trivia:'🧠 Culture G.', pattern:'🔍 Odd One Out',
    breathing:'🌬️ Respiration 4-7-8', boxbreath:'🟦 Box Breathing' };

  function launchGame(name) {
    st.gamesPlayed++; st.gameScore=0;
    div.querySelector('#bb-game-title').textContent = TITLES[name]||name;
    div.querySelector('#bb-gscore').textContent = 0;
    show('bb-game');
    const area = div.querySelector('#bb-game-area');
    area.innerHTML = '';
    const upd = n => { st.gameScore=n; div.querySelector('#bb-gscore').textContent=n; };
    const games = { math:gameMath, memory:gameMemory, words:gameWords, sequence:gameSequence,
                    typing:gameTyping, trivia:gameTrivia, pattern:gamePattern,
                    breathing:gameBreathing, boxbreath:gameBoxBreath };
    if (games[name]) games[name](area, upd);
  }

  div.querySelector('#bb-back').addEventListener('click', () => {
    clearIvs(); st.totalScore += st.gameScore; showHub();
  });

  // ─── DONE ───
  function showDone(dur) {
    clearIvs();
    st.totalScore += st.gameScore;
    const prevTotal = BB_TOTAL_SCORE;
    BB_TOTAL_SCORE += st.totalScore;
    saveScore(BB_TOTAL_SCORE);

    if (dur < BB_MIN_SECS) { close(); return; }

    // Détecte déblocages
    const newUnlocks = GAME_CATALOG.filter(g => g.unlock > 0 && prevTotal < g.unlock && BB_TOTAL_SCORE >= g.unlock);
    const toast = div.querySelector('#bb-unlock-toast');
    if (newUnlocks.length > 0) {
      toast.style.display = 'block';
      toast.className = 'bb-unlock-toast';
      toast.textContent = '🎉 Nouveau jeu débloqué : '+newUnlocks.map(g=>g.name).join(', ')+'!';
    } else { toast.style.display = 'none'; }

    const pct = Math.min(100, Math.round(st.gamesPlayed*20 + Math.min(60, st.totalScore)));
    div.querySelector('#bd-dur').textContent   = dur+' s';
    div.querySelector('#bd-games').textContent = st.gamesPlayed;
    div.querySelector('#bd-score').textContent = st.totalScore;
    div.querySelector('#bd-total').textContent = BB_TOTAL_SCORE;
    div.querySelector('#bd-pct').textContent   = pct+'%';
    div.querySelector('#bd-bar').style.width   = pct+'%';
    show('bb-done');
  }

  // ══════════════════════════════════════════════════
  //  JEUX
  // ══════════════════════════════════════════════════

  // ─── 1. Calcul Mental ───
  function gameMath(area, upd) {
    let score=0, streak=0;
    function render() {
      const level=Math.min(Math.floor(score/5),2);
      const ops=['+','-','×'], op=ops[level===2?rand(0,2):rand(0,1)];
      let a,b,ans;
      if(op==='+'){a=rand(10,50+level*30);b=rand(5,30+level*20);ans=a+b;}
      else if(op==='-'){a=rand(20,80+level*20);b=rand(5,a);ans=a-b;}
      else{a=rand(2,12);b=rand(2,12);ans=a*b;}
      let ch=shuffle([ans,ans+rand(1,9),ans-rand(1,8),ans+rand(10,20)]).slice(0,4);
      if(!ch.includes(ans))ch[0]=ans; ch=shuffle(ch);
      area.innerHTML=`<div class="bb-math-q">${a} ${op} ${b} = ?</div><div class="bb-streak">🔥 Série : ${streak}</div><div class="bb-choices">${ch.map(c=>`<button class="bb-choice" data-v="${c}">${c}</button>`).join('')}</div>`;
      area.querySelectorAll('.bb-choice').forEach(btn=>{
        btn.addEventListener('click',()=>{
          const v=parseInt(btn.dataset.v);
          if(v===ans){streak++;score+=1+Math.floor(streak/3);btn.classList.add('bb-correct');}
          else{streak=0;btn.classList.add('bb-wrong');area.querySelectorAll('.bb-choice').forEach(b=>{if(parseInt(b.dataset.v)===ans)b.classList.add('bb-correct');});}
          area.querySelectorAll('.bb-choice').forEach(b=>b.disabled=true);
          upd(score); st.intervals.push(setTimeout(render,800));
        });
      });
    }
    render();
  }

  // ─── 2. Mémoire Visuelle ───
  function gameMemory(area, upd) {
    let score=0,level=2;
    function round(){
      const size=Math.min(level+2,4),total=size*size,litCount=Math.min(level+2,total);
      const lit=new Set(); while(lit.size<litCount)lit.add(rand(0,total-1));
      area.innerHTML=`<div class="bb-minstr">Mémorise les cases…</div><div class="bb-matrix" style="grid-template-columns:repeat(${size},44px)">${Array.from({length:total},(_,i)=>`<div class="bb-mcell${lit.has(i)?' bb-lit':''}" data-i="${i}"></div>`).join('')}</div>`;
      const cells=area.querySelectorAll('.bb-mcell');
      st.intervals.push(setTimeout(()=>{
        cells.forEach(c=>c.classList.remove('bb-lit'));
        area.querySelector('.bb-minstr').textContent=`Clique sur les ${litCount} cases`;
        const sel=new Set();
        cells.forEach(cell=>{
          cell.addEventListener('click',()=>{
            if(sel.size>=litCount)return;
            const i=parseInt(cell.dataset.i);if(sel.has(i))return;
            sel.add(i);cell.classList.add('bb-sel');
            if(sel.size===litCount){
              let ok=0;cells.forEach(c=>{const ci=parseInt(c.dataset.i);if(lit.has(ci)&&sel.has(ci)){c.classList.add('bb-ok-cell');ok++;}else if(sel.has(ci)&&!lit.has(ci))c.classList.add('bb-ko-cell');});
              score+=ok;if(ok===litCount)level++;upd(score);st.intervals.push(setTimeout(round,1000));
            }
          });
        });
      },900+level*200));
    }
    round();
  }

  // ─── 3. Anagrammes ───
  const WORDS=[
    {w:'CERVEAU',h:'Organe de la pensée'},{w:'LOGIQUE',h:'Raisonnement'},{w:'MEMOIRE',h:'Faculté de souvenir'},
    {w:'VITESSE',h:'Rapidité'},{w:'ANALYSE',h:'Décomposer'},{w:'STRATEGIE',h:"Plan d'action"},
    {w:'REFLEXION',h:'Pensée approfondie'},{w:'CALCUL',h:'Opération'},{w:'LANGAGE',h:'Communication'},
    {w:'ENIGME',h:'Problème mystérieux'},{w:'SEQUENCE',h:'Suite ordonnée'},{w:'ATTENTION',h:'Focus'},
    {w:'INTUITION',h:'Instinct'},{w:'CREATIVITE',h:'Innover'},{w:'CONCEPT',h:'Idée abstraite'},
    {w:'PATIENCE',h:'Calme dans l\'attente'},{w:'HARMONIE',h:'Équilibre agréable'},{w:'SAGESSE',h:'Jugement éclairé'},
  ];
  function gameWords(area,upd){
    let score=0,used=new Set();
    function next(){let idx;do{idx=rand(0,WORDS.length-1);}while(used.has(idx)&&used.size<WORDS.length);used.add(idx);if(used.size>=WORDS.length)used.clear();return WORDS[idx];}
    function render(){
      const{w,h}=next(),scr=shuffleStr(w);
      area.innerHTML=`<div class="bb-scrambled">${scr}</div><div class="bb-whint">💡 ${h}</div><div class="bb-wrow"><input id="bb-wi" type="text" placeholder="Réponse…" maxlength="${w.length+2}" autocomplete="off" spellcheck="false"><button id="bb-wok">OK</button></div><div class="bb-wfb" id="bb-wf"></div>`;
      const inp=area.querySelector('#bb-wi'),fb=area.querySelector('#bb-wf');inp.focus();
      function attempt(){const v=inp.value.trim().toUpperCase();if(v===w){score+=Math.ceil(w.length/2);upd(score);fb.textContent='✓ Correct !';fb.className='bb-wfb bb-ok';st.intervals.push(setTimeout(render,700));}else if(v.length>0){fb.textContent=`✗ C'était : ${w}`;fb.className='bb-wfb bb-fail';st.intervals.push(setTimeout(render,1200));}}
      area.querySelector('#bb-wok').addEventListener('click',attempt);
      inp.addEventListener('keydown',e=>{if(e.key==='Enter')attempt();});
    }
    render();
  }

  // ─── 4. Séquence ───
  function gameSequence(area,upd){
    let seq=[],pidx=0,level=1,score=0,accepting=false;
    area.innerHTML=`<div class="bb-seq-st" id="bb-ss">Regarde…</div><div class="bb-seq-pads">${[0,1,2,3].map(i=>`<button class="bb-pad" data-i="${i}" disabled></button>`).join('')}</div>`;
    const pads=area.querySelectorAll('.bb-pad'),st2=area.querySelector('#bb-ss');
    function flash(i,ms=300){return new Promise(r=>{pads[i].classList.add('bb-lit');setTimeout(()=>{pads[i].classList.remove('bb-lit');setTimeout(r,80);},ms);});}
    async function play(){
      accepting=false;pads.forEach(p=>p.disabled=true);st2.textContent='Regarde…';
      await new Promise(r=>setTimeout(r,500));
      for(const i of seq){await flash(i);await new Promise(r=>setTimeout(r,80));}
      accepting=true;pidx=0;pads.forEach(p=>p.disabled=false);st2.textContent=`Répète ! (${seq.length} étapes)`;
    }
    function nextLevel(){seq.push(rand(0,3));level++;play();}
    pads.forEach(pad=>{pad.addEventListener('click',async()=>{
      if(!accepting)return;const i=parseInt(pad.dataset.i);await flash(i,200);
      if(i===seq[pidx]){pidx++;if(pidx===seq.length){score+=seq.length;upd(score);accepting=false;pads.forEach(p=>p.disabled=true);st2.textContent=`✓ +${seq.length} — Niveau ${level}`;st.intervals.push(setTimeout(nextLevel,800));}}
      else{accepting=false;pads.forEach(p=>p.disabled=true);st2.textContent=`✗ Raté !`;seq=[];level=1;st.intervals.push(setTimeout(nextLevel,1000));}
    });});
    nextLevel();
  }

  // ─── 5. Frappe Rapide ───
  const TW=['cosmos','logique','rapide','memoire','calcul','cerveau','analyse','vitesse','rythme','lumiere','science','reflexe','langage','concept','esprit','action','energie','raison','focus','alerte','patience','sérénité','calme'];
  function gameTyping(area,upd){
    let score=0,wq=shuffle([...TW]),wi=0;
    function nextW(){if(wi>=wq.length){wq=shuffle([...TW]);wi=0;}return wq[wi++];}
    function renderW(word){
      const tl=Math.max(2,4-Math.floor(score/8)*0.5);
      area.innerHTML=`<div style="font-size:.72rem;color:var(--muted)">Score : ${score}</div><div class="bb-tw" id="bb-twd">${word}</div><div class="bb-tw-bar-wrap"><div class="bb-tw-bar" id="bb-twb" style="width:100%"></div></div><div class="bb-tw-row"><input type="text" id="bb-twi" placeholder="Tape ici…" autocomplete="off" spellcheck="false"></div>`;
      const inp=area.querySelector('#bb-twi'),bar=area.querySelector('#bb-twb');inp.focus();
      let elapsed=0;
      const iv=setInterval(()=>{elapsed+=50;const pct=Math.max(0,100-(elapsed/(tl*1000))*100);bar.style.width=pct+'%';bar.style.background=pct>50?'var(--green)':pct>25?'var(--yellow)':'var(--red)';if(elapsed>=tl*1000){clearInterval(iv);inp.disabled=true;area.querySelector('#bb-twd').style.color='var(--red)';st.intervals.push(setTimeout(()=>renderW(nextW()),600));}},50);
      st.intervals.push(iv);
      inp.addEventListener('input',()=>{if(inp.value.toLowerCase().trim()===word.toLowerCase()){clearInterval(iv);inp.disabled=true;score++;upd(score);area.querySelector('#bb-twd').style.color='var(--green)';st.intervals.push(setTimeout(()=>renderW(nextW()),350));}});
    }
    renderW(nextW());
  }

  // ─── 6. Culture Générale ───
  const TRIVIA=[
    {q:"Le cerveau humain utilise environ 20% de l'énergie du corps malgré son faible poids",a:true,cat:'Science'},
    {q:"La méditation réduit le cortisol, l'hormone du stress",a:true,cat:'Bien-être'},
    {q:"Une respiration lente active le système nerveux sympathique (stress)",a:false,cat:'Physiologie'},
    {q:"Le nombre d'étoiles dans la Voie Lactée est estimé à 100-400 milliards",a:true,cat:'Astronomie'},
    {q:"L'eau bout à 90°C au niveau de la mer",a:false,cat:'Physique'},
    {q:"La langue bleue est un signe d'hypoxie (manque d'oxygène)",a:true,cat:'Médecine'},
    {q:"La tour Eiffel grandit en été à cause de la dilatation du métal",a:true,cat:'Physique'},
    {q:"Le requin blanc est le seul mammifère marin carnivore",a:false,cat:'Biologie'},
    {q:"Un humain utilise plus de muscles pour sourire que pour froncer les sourcils",a:false,cat:'Anatomie'},
    {q:"La lumière met environ 8 minutes pour aller du Soleil à la Terre",a:true,cat:'Astronomie'},
    {q:"Le chocolat noir est bénéfique pour la santé cardiovasculaire en petite quantité",a:true,cat:'Nutrition'},
    {q:"L'ADN humain est identique à 98,7% à celui du chimpanzé",a:true,cat:'Génétique'},
  ];
  function gameTrivia(area,upd){
    let score=0,used=new Set();
    function render(){
      let idx;do{idx=rand(0,TRIVIA.length-1);}while(used.has(idx)&&used.size<TRIVIA.length);
      used.add(idx);if(used.size>=TRIVIA.length)used.clear();
      const{q,a,cat}=TRIVIA[idx];
      area.innerHTML=`<div class="bb-trivia-cat">📚 ${cat}</div><div class="bb-trivia-q">${q}</div><div class="bb-trivia-choices"><button class="bb-trivia-btn" data-a="true">✅ Vrai</button><button class="bb-trivia-btn" data-a="false">❌ Faux</button></div>`;
      area.querySelectorAll('.bb-trivia-btn').forEach(btn=>{
        btn.addEventListener('click',()=>{
          const chosen=(btn.dataset.a==='true');
          area.querySelectorAll('.bb-trivia-btn').forEach(b=>b.disabled=true);
          if(chosen===a){score+=10;upd(score);btn.classList.add('bb-correct');}
          else{btn.classList.add('bb-wrong');area.querySelectorAll('.bb-trivia-btn').forEach(b=>{if((b.dataset.a==='true')===a)b.classList.add('bb-correct');});}
          st.intervals.push(setTimeout(render,1100));
        });
      });
    }
    render();
  }

  // ─── 7. Odd One Out ───
  const PATTERNS=[
    {items:['🐶','🐱','🐭','🚗'],odd:3,reason:'Pas un animal'},
    {items:['🍎','🍊','🍋','🥦'],odd:3,reason:'Pas un fruit'},
    {items:['2','4','7','8'],odd:2,reason:'Pas pair'},
    {items:['Paris','Lyon','Berlin','Marseille'],odd:2,reason:'Pas en France'},
    {items:['🎸','🎹','🎺','🖥️'],odd:3,reason:'Pas un instrument'},
    {items:['Lune','Mars','Soleil','Jupiter'],odd:2,reason:'Pas une planète ni un satellite'},
    {items:['Rouge','Bleu','Chaud','Vert'],odd:2,reason:'Pas une couleur'},
    {items:['3','9','15','14'],odd:3,reason:'Pas multiple de 3'},
    {items:['🦁','🐯','🐆','🐘'],odd:3,reason:'Pas un félin'},
    {items:['Eau','Feu','Air','Acier'],odd:3,reason:'Pas un élément classique'},
  ];
  function gamePattern(area,upd){
    let score=0,used=new Set();
    function render(){
      let idx;do{idx=rand(0,PATTERNS.length-1);}while(used.has(idx)&&used.size<PATTERNS.length);
      used.add(idx);if(used.size>=PATTERNS.length)used.clear();
      const{items,odd,reason}=PATTERNS[idx];
      area.innerHTML=`<div class="bb-pattern-q">Lequel ne va pas avec les autres ?</div><div class="bb-pattern-grid">${items.map((it,i)=>`<div class="bb-pattern-item" data-i="${i}">${it}</div>`).join('')}</div><div class="bb-wfb" id="bb-pf"></div>`;
      area.querySelectorAll('.bb-pattern-item').forEach(item=>{
        item.addEventListener('click',()=>{
          area.querySelectorAll('.bb-pattern-item').forEach(x=>x.style.pointerEvents='none');
          const i=parseInt(item.dataset.i);
          const fb=area.querySelector('#bb-pf');
          if(i===odd){score+=15;upd(score);item.classList.add('bb-correct');fb.textContent='✓ Exact ! '+reason;fb.className='bb-wfb bb-ok';}
          else{item.classList.add('bb-wrong');area.querySelector(`.bb-pattern-item[data-i="${odd}"]`).classList.add('bb-correct');fb.textContent=`✗ C'était : ${items[odd]} — ${reason}`;fb.className='bb-wfb bb-fail';}
          st.intervals.push(setTimeout(render,1400));
        });
      });
    }
    render();
  }

  // ─── 8. Respiration 4-7-8 ───
  function gameBreathing(area, upd) {
    // 4s inspirer, 7s retenir, 8s expirer — réduit le cortisol
    const phases=[{name:'Inspirez',dur:4,cls:'bb-inhale'},{name:'Retenez',dur:7,cls:'bb-hold'},{name:'Expirez',dur:8,cls:'bb-exhale'}];
    let cycle=0, phaseIdx=0, seconds=0, cycleIv=null, score=0;
    area.innerHTML=`
      <div style="font-size:.78rem;color:var(--muted);text-align:center">Technique 4-7-8 · Réduit le cortisol</div>
      <div class="bb-breath-circle-wrap">
        <div class="bb-breath-circle" id="bb-bc">
          <div class="bb-breath-label" id="bb-bl">Prêt ?</div>
          <div class="bb-breath-counter" id="bb-bn">–</div>
        </div>
      </div>
      <div class="bb-breath-phase" id="bb-bph">Appuie sur Démarrer</div>
      <div class="bb-breath-cycles" id="bb-bcy">Cycles complétés : 0 / 4</div>
      <button class="bb-btn bb-mint" id="bb-bstart">Démarrer</button>
    `;
    const circle=area.querySelector('#bb-bc'),label=area.querySelector('#bb-bl'),num=area.querySelector('#bb-bn'),ph=area.querySelector('#bb-bph'),cy=area.querySelector('#bb-bcy');
    area.querySelector('#bb-bstart').addEventListener('click',function(){
      this.style.display='none'; runPhase();
    });
    function runPhase(){
      if(cycle>=4){ph.textContent='🎉 Session terminée ! Bien joué.';label.textContent='✓';num.textContent='';circle.className='bb-breath-circle';score=10*cycle;upd(score);return;}
      const p=phases[phaseIdx];
      circle.className='bb-breath-circle '+p.cls;
      label.textContent=p.name; seconds=p.dur; num.textContent=seconds;
      ph.textContent=p.name+'…';
      if(cycleIv)clearInterval(cycleIv);
      cycleIv=setInterval(()=>{
        seconds--;num.textContent=seconds;
        if(seconds<=0){
          clearInterval(cycleIv);
          phaseIdx=(phaseIdx+1)%3;
          if(phaseIdx===0){cycle++;cy.textContent=`Cycles complétés : ${cycle} / 4`;score=10*cycle;upd(score);}
          if(cycle<4) st.intervals.push(setTimeout(runPhase,300));
          else runPhase();
        }
      },1000);
      st.intervals.push(cycleIv);
    }
  }

  // ─── 9. Box Breathing ───
  function gameBoxBreath(area, upd) {
    // 4s inspirer, 4s retenir, 4s expirer, 4s retenir — méthode Navy SEALs
    const phases=[{name:'Inspirez',dur:4},{name:'Retenez',dur:4},{name:'Expirez',dur:4},{name:'Retenez',dur:4}];
    let cycle=0,phaseIdx=0,seconds=0,score=0;
    area.innerHTML=`
      <div style="font-size:.78rem;color:var(--muted);text-align:center">Box Breathing · Méthode Navy SEALs</div>
      <div style="position:relative;width:130px;height:130px;margin:0 auto">
        <svg viewBox="0 0 130 130" width="130" height="130">
          <rect x="15" y="15" width="100" height="100" rx="12" fill="none" stroke="#d0dce8" stroke-width="6"/>
          <rect id="bb-box-progress" x="15" y="15" width="100" height="100" rx="12" fill="none" stroke="#4db8a0" stroke-width="6"
            stroke-dasharray="400" stroke-dashoffset="400" style="transition:stroke-dashoffset .9s linear;transform-origin:center"/>
        </svg>
        <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center">
          <div class="bb-breath-label" id="bb-bbl">Prêt ?</div>
          <div class="bb-breath-counter" id="bb-bbn">–</div>
        </div>
      </div>
      <div class="bb-breath-cycles" id="bb-bbcy">Cycles : 0 / 5</div>
      <button class="bb-btn bb-mint" id="bb-bbstart">Démarrer</button>
    `;
    const prog=area.querySelector('#bb-box-progress'),lbl=area.querySelector('#bb-bbl'),num=area.querySelector('#bb-bbn'),cy=area.querySelector('#bb-bbcy');
    area.querySelector('#bb-bbstart').addEventListener('click',function(){this.style.display='none';runPhase();});
    function runPhase(){
      if(cycle>=5){lbl.textContent='✓';num.textContent='';score=15*cycle;upd(score);return;}
      const p=phases[phaseIdx];lbl.textContent=p.name;seconds=p.dur;num.textContent=seconds;
      const perPhase=100; // 100 unités de dashoffset par phase
      const startOffset=400-(phaseIdx*perPhase);
      let elapsed=0;
      const iv=setInterval(()=>{elapsed++;const off=startOffset-(elapsed/p.dur)*perPhase;prog.style.strokeDashoffset=Math.max(0,off);seconds=p.dur-elapsed;num.textContent=seconds;
        if(elapsed>=p.dur){clearInterval(iv);phaseIdx=(phaseIdx+1)%4;
          if(phaseIdx===0){cycle++;cy.textContent=`Cycles : ${cycle} / 5`;score=15*cycle;upd(score);if(cycle>=5){lbl.textContent='🎉 Terminé';num.textContent='';return;}}
          st.intervals.push(setTimeout(runPhase,200));
        }},1000);
      st.intervals.push(iv);
    }
  }

  // ─── Utils ───
  function rand(a,b){return Math.floor(Math.random()*(b-a+1))+a;}
  function shuffle(a){return[...a].sort(()=>Math.random()-.5);}
  function shuffleStr(s){let a=s.split('');while(a.join('')===s)a=shuffle(a);return a.join('');}

  return { showLaunching, showDone };

})();

dbg('BrainBridge v3 chargé sur', PLATFORM, '— Score total:', BB_TOTAL_SCORE);
