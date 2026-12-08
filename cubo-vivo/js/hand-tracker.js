const SWIPE_LEFT='ESQUERDA · INVERSO';
const SWIPE_RIGHT='DIREITA · HORÁRIO';
export class HandTracker{
  constructor({video,canvas,onGesture,onStatus,onPresence,onFeedback}){this.video=video;this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onGesture=onGesture;this.onStatus=onStatus;this.onPresence=onPresence;this.onFeedback=onFeedback;this.landmarker=null;this.stream=null;this.running=false;this.raf=0;this.lastFrame=0;this.lastMoveAt=0;this.history=[];this.armed=false;this.threshold=.17;this.face='R';this.openSince=0;this.missingAt=0;this.lastTimestamp=0;this.lastNoHandMessageAt=0;this.lastErrorMessageAt=0;}
  async start(){
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Este navegador não oferece acesso seguro à câmera. Use HTTPS ou localhost, ou continue sem câmera.');
    this.onStatus('Pedindo permissão da câmera…');
    this.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}});
    this.video.srcObject=this.stream;await this.video.play();
    this.onStatus('Carregando o modelo de mãos para processamento local…');
    const {FilesetResolver,HandLandmarker}=await import('../vendor/vision/vision_bundle.mjs');
    const localWasm=new URL('../vendor/vision/wasm/',import.meta.url).href;
    const localModel=new URL('../models/hand_landmarker.task',import.meta.url).href;
    const remoteWasm='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
    const remoteModel='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
    const options=modelAssetPath=>({baseOptions:{modelAssetPath,delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.62,minHandPresenceConfidence:.55,minTrackingConfidence:.55});
    try{const vision=await FilesetResolver.forVisionTasks(localWasm);this.landmarker=await HandLandmarker.createFromOptions(vision,options(localModel))}
    catch(localError){this.onStatus('Baixando os recursos de visão; os frames continuam só neste dispositivo…');const vision=await FilesetResolver.forVisionTasks(remoteWasm);this.landmarker=await HandLandmarker.createFromOptions(vision,options(remoteModel))}
    this.running=true;this.lastFrame=0;this.onStatus('Mostre a palma aberta à câmera.');this.tick();
  }
  setSensitivity(value){this.threshold=Math.max(.10,Math.min(.28,Number(value)||.17))}
  setFace(face){this.face=face}
  calibrate(){this.history=[];this.armed=true;this.openSince=0;this.lastMoveAt=0;this.onFeedback('Calibração ativa · palma aberta para armar');}
  fingersOpen(lm){let n=0;for(const [tip,pip] of [[8,6],[12,10],[16,14],[20,18]])if(lm[tip].y<lm[pip].y-.018)n++;return n>=3}
  sizeCanvas(){const w=this.video.videoWidth||640,h=this.video.videoHeight||480;if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}}
  tick(){if(!this.running)return;this.raf=requestAnimationFrame(now=>{this.tick();if(now-this.lastFrame<66)return;this.lastFrame=now;if(this.video.readyState<2)return;this.process(now)})}
  process(now){
    this.sizeCanvas();let result;try{const stamp=Math.max(now,this.lastTimestamp+1);this.lastTimestamp=stamp;result=this.landmarker.detectForVideo(this.video,stamp)}catch(err){if(now-this.lastErrorMessageAt>1800){this.lastErrorMessageAt=now;this.onStatus('Rastreamento pausado. Reposicione a mão e tente novamente.')}return}
    const lm=result?.landmarks?.[0];const ctx=this.ctx;ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    if(!lm){this.history=[];this.openSince=0;if(!this.missingAt)this.missingAt=now;if(now-this.missingAt>900)this.onPresence(false);if(now-this.lastNoHandMessageAt>1800){this.lastNoHandMessageAt=now;this.onStatus('Mão não detectada. Deixe a palma aberta, centralizada e bem iluminada.')}return}
    this.missingAt=0;this.onPresence(true);this.drawLandmarks(lm);
    if(!this.fingersOpen(lm)){this.history=[];this.openSince=0;this.onStatus(this.armed?'Abra a mão e faça um deslize deliberado.':'Calibre para começar.');return}
    if(!this.openSince)this.openSince=now;
    if(!this.armed){this.onStatus('Palma reconhecida. Toque em “Calibrar gestos”.');return}
    const x=1-lm[0].x;this.history.push({x,t:now});this.history=this.history.filter(p=>now-p.t<650);
    if(now-this.lastMoveAt<1050)return;
    const first=this.history[0];if(!first||this.history.length<4)return;
    const dx=x-first.x;
    if(Math.abs(dx)>=this.threshold){
      const move=dx<0?`${this.face}'`:this.face;
      this.lastMoveAt=now;this.history=[];this.armed=false;
      this.onGesture(move,dx<0?SWIPE_LEFT:SWIPE_RIGHT);this.onFeedback(`Gesto reconhecido · ${move}`);this.onStatus('Giro registrado. Abra a mão em repouso para rearmar.');
      window.setTimeout(()=>{if(this.running){this.armed=true;this.history=[];this.openSince=0;this.onStatus('Pronto. Pausa detectada — pode fazer outro gesto.')}},650);
    }else this.onStatus('Palma aberta · deslize horizontal para girar.');
  }
  drawLandmarks(lm){const c=this.ctx,w=this.canvas.width,h=this.canvas.height;c.lineWidth=Math.max(2,w/300);c.strokeStyle='rgba(103,215,190,.8)';c.fillStyle='#f0b44a';const bones=[[0,1,2,3,4],[0,5,6,7,8],[0,9,10,11,12],[0,13,14,15,16],[0,17,18,19,20],[5,9,13,17]];for(const chain of bones){c.beginPath();chain.forEach((idx,i)=>{const p=lm[idx];i?c.lineTo(p.x*w,p.y*h):c.moveTo(p.x*w,p.y*h)});c.stroke()}for(const i of [0,4,8,12,16,20]){const p=lm[i];c.beginPath();c.arc(p.x*w,p.y*h,Math.max(3,w/95),0,Math.PI*2);c.fill()}}
  stop(){this.running=false;cancelAnimationFrame(this.raf);this.landmarker?.close();this.landmarker=null;if(this.stream){for(const track of this.stream.getTracks())track.stop();this.stream=null}this.video.pause();this.video.srcObject=null;this.ctx?.clearRect(0,0,this.canvas.width,this.canvas.height);this.history=[];this.armed=false;this.onPresence(false);}
}
