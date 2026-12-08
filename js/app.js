import {SOLVED,makeCube,faceletsOf,parseMoves,seededScramble,CubeHistory,verifySolution,isExactlySolved} from './cube-state.js';
import {CubeRenderer,drawFlatNet} from './renderer.js';
import {HandTracker} from './hand-tracker.js';

const $=id=>document.getElementById(id);
const els={consent:$('consentScreen'),allow:$('allowCamera'),skip:$('continueNoCamera'),cameraBtn:$('cameraConsentButton'),cameraOff:$('cameraOff'),indicator:$('camera-indicator'),cameraNote:$('cameraNote'),cameraView:$('cameraView'),placeholder:$('cameraPlaceholder'),video:$('cameraVideo'),canvas:$('handCanvas'),overlay:$('cameraOverlayLabel'),gestureChip:$('gestureChip'),calibrate:$('calibrateButton'),face:$('gestureFace'),sensitivity:$('sensitivity'),sensitivityValue:$('sensitivityValue'),cubeHost:$('cubeHost'),cubeStage:$('cubeStage'),cubeState:$('cubeState'),seed:$('seedInput'),copySeed:$('copySeed'),undo:$('undoButton'),reset:$('resetButton'),shuffle:$('shuffleButton'),solve:$('solveButton'),solverStatus:$('solverStatus'),result:$('solutionResult'),steps:$('solutionSteps'),count:$('solutionCount'),play:$('playSolution'),reduce:$('reduceMotion'),yaw:$('yawReadout'),faceLabel:$('faceLabel'),zoomRange:$('zoomRange'),zoomValue:$('zoomValue'),zoomOut:$('zoomOut'),zoomIn:$('zoomIn'),zoomReset:$('zoomReset'),tutorial:$('tutorialButton'),tutorialDialog:$('gestureTutorial'),tutorialClose:$('tutorialClose'),tutorialStep:$('tutorialStep'),tutorialTitle:$('tutorialTitle'),tutorialText:$('tutorialText'),tutorialTip:$('tutorialTip'),tutorialProgress:$('tutorialProgress'),tutorialBack:$('tutorialBack'),tutorialNext:$('tutorialNext')};
const appShell=document.querySelector('.app-shell');appShell.inert=true;
const history=new CubeHistory();let current=makeCube(SOLVED),renderer=null,tracker=null,worker=null,solverTimer=0,playTimer=0,playIndex=0,solution=[],solutionBusy=false,solverBusy=false;
const reducedKey='cubo-vivo-reduced-motion';
try{els.reduce.checked=localStorage.getItem(reducedKey)==='1'}catch{}
if(els.reduce.checked)document.body.classList.add('reduce-motion');
try{renderer=new CubeRenderer(els.cubeHost,(yaw,reference)=>{els.yaw.textContent=String(yaw).padStart(3,'0')+'°';updateViewLabels(reference)})}catch(error){drawFlatNet(els.cubeHost,SOLVED);els.cubeStage.dataset.render='fallback';announce(error.message)}
function stateString(){return faceletsOf(current)}
function announce(text){els.solverStatus.textContent=text}
const colorNames={U:'branca',R:'vermelha',F:'verde',D:'amarela',L:'laranja',B:'azul'};
const relativeNames={U:'cima',R:'dir.',F:'frente',D:'base',L:'esq.',B:'trás'};
function currentReference(){return renderer?.getViewReference?.()||{U:'U',R:'R',F:'F',D:'D',L:'L',B:'B'}}
function updateViewLabels(reference=currentReference()){
  if(!reference)return;
  els.faceLabel.textContent=`FRENTE VISUAL · F → ${reference.F} · ${colorNames[reference.F]}`;
  for(const option of els.face.options)option.textContent=`${option.value} · ${relativeNames[option.value]} → ${reference[option.value]}`;
}
function resolveRelativeMove(move){const normalized=parseMoves(move)[0];const reference=currentReference();const map={U:reference.U,R:reference.R,F:reference.F,D:reference.D,L:reference.L,B:reference.B};return map[normalized[0]]+normalized.slice(1)}
function updateUI(){
  const solved=isExactlySolved(stateString());
  els.cubeState.classList.toggle('unsolved',!solved);els.cubeState.innerHTML=`<i></i> ${solved?'RESOLVIDO':'EM JOGO'}`;
  els.undo.disabled=!history.canUndo;
  if(renderer)renderer.update(stateString());else drawFlatNet(els.cubeHost,stateString());
  updateViewLabels();
}
function clearSolution(){solution=[];els.result.hidden=true;els.play.disabled=true;els.steps.replaceChildren();announce('Pronto para calcular')}
function applyMove(move,{duringPlayback=false,relative=false}={}){
  if(solutionBusy||solverBusy){announce('Aguarde a verificação atual antes de alterar o cubo.');return}
  const appliedMove=relative?resolveRelativeMove(move):move;
  if(!parseMoves(appliedMove).length)return;
  try{history.apply(appliedMove);current=makeCube(history.current);updateUI();clearSolution();
    if(duringPlayback)announce(`Executando ${appliedMove} · ${playIndex+1} de ${solution.length}`);
    if(isExactlySolved(stateString()))announce('Cubo resolvido e conferido pelo estado matemático.');
  }catch(error){announce(`Movimento não aplicado: ${error.message}`)}
}
function cancelPlayback(){if(playTimer){clearTimeout(playTimer);playTimer=0}solutionBusy=false;els.play.disabled=!solution.length;}
function resetCube(){cancelPlayback();current=makeCube(history.reset());clearSolution();updateUI();announce('Cubo reiniciado para o estado resolvido.')}
function shuffleCube(){cancelPlayback();const raw=els.seed.value.trim();let seed=raw===''?cryptoSeed():Number(raw);if(!Number.isFinite(seed))seed=cryptoSeed();seed=seed>>>0;els.seed.value=String(seed);const scramble=seededScramble(seed,20);current=makeCube(history.reset());for(const move of parseMoves(scramble.algorithm))history.apply(move);current=makeCube(history.current);clearSolution();updateUI();announce(`Embaralhamento reproduzível aplicado · seed ${seed} · 20 giros.`);els.faceLabel.textContent='FRENTE · F'}
function cryptoSeed(){try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]}catch{return Math.floor(Math.random()*0xffffffff)}}
function undo(){cancelPlayback();const previous=history.undo();if(!previous)return;current=makeCube(previous);clearSolution();updateUI();announce(isExactlySolved(previous)?'Desfeito · o cubo voltou ao estado resolvido.':'Último giro desfeito.')}
function setCameraUI(on){els.cameraOff.hidden=!on;els.cameraView.classList.toggle('active',on);els.placeholder.hidden=on;els.overlay.hidden=!on;els.indicator.textContent=on?'RASTREAMENTO LOCAL':'CÂMERA DESLIGADA';els.calibrate.disabled=!on;els.cameraBtn.textContent=on?'Câmera ativa':'Ativar câmera';els.cameraBtn.disabled=on;els.cubeStage.classList.toggle('camera-live',on)}
async function startCamera(){
  if(tracker?.running)return;
  try{
    tracker=new HandTracker({video:els.video,canvas:els.canvas,onGesture:(move,direction)=>{const actual=resolveRelativeMove(move);els.gestureChip.textContent=`${direction} · ${move} → ${actual}`;els.gestureChip.hidden=false;applyMove(move,{relative:true});window.setTimeout(()=>els.gestureChip.hidden=true,1500)},onStatus:text=>{els.cameraNote.textContent=text},onPresence:present=>{els.cameraView.classList.toggle('hand-found',present);if(!present)els.cameraNote.textContent='Mão fora do enquadramento. Reposicione-a e aumente a iluminação se necessário.'},onFeedback:text=>{els.gestureChip.textContent=text;els.gestureChip.hidden=false;window.setTimeout(()=>els.gestureChip.hidden=true,1800)}});
    await tracker.start();
    setCameraUI(true);
    const stageVideo=$('stageVideo');if(stageVideo&&tracker.stream){stageVideo.srcObject=tracker.stream;stageVideo.play().catch(()=>{})}
    els.cameraNote.textContent='Rastreamento ativo no dispositivo. Palma aberta + deslize horizontal = um giro.';renderTutorial();
  }catch(error){tracker?.stop();tracker=null;setCameraUI(false);els.cameraNote.textContent=error.message;els.indicator.textContent='CÂMERA INDISPONÍVEL';announce('A câmera não foi iniciada. Os controles manuais continuam disponíveis.');renderTutorial();}
}
function stopCamera(){if(tracker){tracker.stop();tracker=null}const stageVideo=$('stageVideo');if(stageVideo){stageVideo.pause();stageVideo.srcObject=null}els.video.pause();els.video.srcObject=null;els.cameraNote.textContent='Câmera desligada. Nenhum vídeo foi gravado ou enviado.';setCameraUI(false);}
function enterLab(withCamera){document.body.classList.remove('consent-mode');appShell.inert=false;els.consent.hidden=true;els.shuffle.focus();if(withCamera)startCamera();else{els.cameraNote.textContent='Você está no modo manual. Ative a câmera apenas se quiser usar gestos.';announce('Modo manual ativo. Use os botões ou teclas U R F D L B.')}}
const tutorialPages=[
  {title:'Prepare o espaço',text:'Escolha um lugar bem iluminado, deixe o fundo simples e mantenha a mão inteira visível. A câmera só será ativada se você apertar “Ativar câmera”; o vídeo é processado neste dispositivo.',tip:'Uma luz vindo de frente ajuda o rastreamento. Evite contraluz forte.'},
  {title:'Enquadre a palma',text:'Com a câmera ativa, fique a cerca de um braço da lente. Mostre a palma aberta, dedos separados, aproximadamente no centro da prévia.',tip:'Se a mão sair do quadro, pare e reposicione-a. O aplicativo avisa e não deve registrar um gesto sem rastreamento.'},
  {title:'Escolha a face',text:'Selecione a face e ajuste a sensibilidade. O referencial visual acompanha o cubo: F indica a face mais voltada para você; gire o palco e observe o rótulo mudar com estabilidade.',tip:'Comece com sensibilidade média. Se pequenos movimentos acionarem giros, mova o controle para “menos sensível”.'},
  {title:'Calibre e pratique',text:'Com a câmera ativa, comece a calibração, mantenha a palma aberta e faça um deslize horizontal deliberado. Aguarde a indicação na tela e faça uma pausa antes do próximo gesto.',tip:'Direita aplica o giro horário da face selecionada; esquerda aplica o inverso. Se o gesto falhar, ajuste a sensibilidade e tente de novo.'}
];
let tutorialIndex=0;
function renderTutorial(){
  if(!els.tutorialDialog)return;
  const page=tutorialPages[tutorialIndex];els.tutorialStep.textContent=`PASSO ${tutorialIndex+1} DE ${tutorialPages.length}`;els.tutorialTitle.textContent=page.title;els.tutorialText.textContent=page.text;els.tutorialTip.textContent=page.tip;els.tutorialProgress.style.width=`${((tutorialIndex+1)/tutorialPages.length)*100}%`;els.tutorialBack.disabled=tutorialIndex===0;
  const last=tutorialIndex===tutorialPages.length-1;els.tutorialNext.textContent=last?(tracker?.running?'Começar calibração':'Ativar câmera'):'Próximo';
}
els.tutorial.addEventListener('click',()=>{tutorialIndex=0;renderTutorial();els.tutorialDialog.showModal();els.tutorialNext.focus()});
els.tutorialClose.addEventListener('click',()=>els.tutorialDialog.close());
els.tutorialDialog.addEventListener('close',()=>els.tutorial.focus());
els.tutorialBack.addEventListener('click',()=>{if(tutorialIndex>0){tutorialIndex--;renderTutorial()}});
els.tutorialNext.addEventListener('click',async()=>{
  if(tutorialIndex<tutorialPages.length-1){tutorialIndex++;renderTutorial();return}
  if(!tracker?.running){await startCamera();renderTutorial();if(!tracker?.running)return}
  tracker.calibrate();els.cameraNote.textContent='Calibração iniciada. Mantenha a palma aberta e faça um deslize horizontal.';els.tutorialDialog.close();els.calibrate.focus();
});
function setZoomControl(value){const zoom=Math.max(70,Math.min(145,Math.round(Number(value)/5)*5));els.zoomRange.value=String(zoom);els.zoomValue.textContent=`${zoom}%`;renderer?.setZoom(zoom/100)}
els.zoomRange.addEventListener('input',()=>setZoomControl(els.zoomRange.value));
els.zoomOut.addEventListener('click',()=>setZoomControl(Number(els.zoomRange.value)-5));
els.zoomIn.addEventListener('click',()=>setZoomControl(Number(els.zoomRange.value)+5));
els.zoomReset.addEventListener('click',()=>setZoomControl(100));setZoomControl(100);
els.consent.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();enterLab(false);return}if(e.key==='Tab'){const focusable=[els.allow,els.skip];const index=focusable.indexOf(document.activeElement);if(e.shiftKey&&index===0){e.preventDefault();focusable.at(-1).focus()}else if(!e.shiftKey&&index===focusable.length-1){e.preventDefault();focusable[0].focus()}}});
queueMicrotask(()=>els.allow.focus());
els.allow.addEventListener('click',()=>enterLab(true));els.skip.addEventListener('click',()=>enterLab(false));els.cameraBtn.addEventListener('click',startCamera);els.cameraOff.addEventListener('click',stopCamera);
els.calibrate.addEventListener('click',()=>tracker?.calibrate());els.face.addEventListener('change',()=>tracker?.setFace(els.face.value));
els.sensitivity.addEventListener('input',()=>{const value=Number(els.sensitivity.value);els.sensitivityValue.value=value<14?'ALTA':value<22?'MÉDIA':'BAIXA';tracker?.setSensitivity(value/100)});els.sensitivity.dispatchEvent(new Event('input'));
$('moveGrid').addEventListener('click',e=>{const button=e.target.closest('[data-move]');if(button)applyMove(button.dataset.move,{relative:true})});
$('inverseButtons').addEventListener('click',e=>{const button=e.target.closest('[data-inverse]');if(button)applyMove(button.dataset.inverse,{relative:true})});
els.undo.addEventListener('click',undo);els.reset.addEventListener('click',resetCube);els.shuffle.addEventListener('click',shuffleCube);
els.copySeed.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(els.seed.value);els.copySeed.textContent='COPIADO';setTimeout(()=>els.copySeed.textContent='COPIAR',1000)}catch{els.seed.select();document.execCommand('copy');els.copySeed.textContent='COPIADO';setTimeout(()=>els.copySeed.textContent='COPIAR',1000)}});
els.reduce.addEventListener('change',()=>{document.body.classList.toggle('reduce-motion',els.reduce.checked);try{localStorage.setItem(reducedKey,els.reduce.checked?'1':'0')}catch{}renderer?.setReducedMotion(els.reduce.checked)});
document.addEventListener('keydown',e=>{if(solutionBusy||solverBusy||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;const tag=e.target?.tagName;if(['INPUT','TEXTAREA','SELECT'].includes(tag)||e.target?.isContentEditable)return;const face=e.key.toUpperCase();if('URFDLB'.includes(face)&&face.length===1){e.preventDefault();applyMove(e.shiftKey?`${face}'`:face,{relative:true})}});
function setBusy(on){els.solve.disabled=on;els.shuffle.disabled=on;els.reset.disabled=on;els.undo.disabled=on||!history.canUndo;document.querySelectorAll('.move-key,#inverseButtons button').forEach(b=>b.disabled=on)}
els.solve.addEventListener('click',()=>requestSolution());
function requestSolution(){
  cancelPlayback();clearSolution();const start=stateString();solverBusy=true;setBusy(true);announce('Validando o estado e preparando a busca local…');
  try{if(!worker)worker=new Worker(new URL('./solver-worker.js',import.meta.url));}catch(error){solverBusy=false;setBusy(false);announce('O solucionador local não pôde ser iniciado. Abra o site por HTTPS ou localhost.');return}
  const requestId=Date.now();const onMessage=e=>{if(e.data?.id!==requestId)return;const data=e.data;if(data.type==='progress'){announce(data.message);return}worker.removeEventListener('message',onMessage);clearTimeout(solverTimer);solverBusy=false;setBusy(false);
    if(data.type==='error'){announce(`Solução não calculada: ${data.message}`);return}
    try{if(data.type!=='solution'||data.verified!==true)throw new Error('O solucionador não confirmou a verificação.');if(stateString()!==start)throw new Error('O estado do cubo mudou durante a busca; calcule novamente.');const checked=verifySolution(start,data.solution);if(!checked.valid)throw new Error('A sequência recebida não resolve este estado.');solution=checked.moves;showSolution();announce(solution.length?`Sequência validada · ${solution.length} movimentos.`:'O cubo já está resolvido.');}catch(error){solution=[];announce(`Solução não executada: ${error.message}`)}
  };
  worker.addEventListener('message',onMessage);worker.postMessage({id:requestId,type:'solve',facelets:start});
  solverTimer=setTimeout(()=>{worker.removeEventListener('message',onMessage);worker.terminate();worker=null;solverBusy=false;setBusy(false);announce('A busca excedeu o tempo disponível. Nenhum movimento foi executado; tente novamente em um dispositivo mais rápido.')},90000);
  worker.onerror=()=>{clearTimeout(solverTimer);solverBusy=false;setBusy(false);announce('Falha no solucionador local. Nada foi executado.');worker?.terminate();worker=null};
}
function showSolution(){els.result.hidden=false;els.steps.replaceChildren();els.count.textContent=`${solution.length} ${solution.length===1?'MOVIMENTO':'MOVIMENTOS'} · VALIDADA`;if(!solution.length){els.play.disabled=true;return}for(const move of solution){const li=document.createElement('li');li.textContent=move;els.steps.appendChild(li)}els.play.disabled=false}
els.play.addEventListener('click',()=>{
  if(solutionBusy||!solution.length)return;
  const expectedStart=stateString();let check;try{check=verifySolution(expectedStart,solution.join(' '))}catch(error){announce(`Execução cancelada: ${error.message}`);return}
  if(!check.valid){announce('A posição mudou desde o cálculo. Calcule a solução novamente.');clearSolution();return}
  solutionBusy=true;playIndex=0;els.play.disabled=true;setBusy(true);els.solve.disabled=true;
  const tick=()=>{if(playIndex>=solution.length){const solved=isExactlySolved(stateString())&&current.isSolved();solutionBusy=false;setBusy(false);els.play.disabled=true;document.querySelectorAll('#solutionSteps li').forEach(li=>li.classList.remove('current'));announce(solved?'Conferido: o estado final está resolvido.':'Estado final divergente. A execução foi interrompida e não será declarada como resolvida.');return}
    document.querySelectorAll('#solutionSteps li').forEach((li,i)=>li.classList.toggle('current',i===playIndex));const move=solution[playIndex];history.apply(move);current=makeCube(history.current);updateUI();playIndex++;announce(`Executando ${move} · ${playIndex} de ${solution.length}`);playTimer=setTimeout(tick,els.reduce.checked?20:340)};
  tick();
});
// O mapa de câmera do palco só recebe a mesma stream após autorização explícita.
if(!els.seed.value)els.seed.value=String(cryptoSeed());
updateUI();
window.CuboVivo={getState:stateString,move:applyMove,shuffle:shuffleCube,undo,reset:resetCube,validate:verifySolution,getReference:currentReference,resolveRelativeMove};
