const FACE_ORDER = 'URFDLB';
export const SOLVED = FACE_ORDER.split('').map(face => face.repeat(9)).join('');
export const FACES = ['U','R','F','D','L','B'];
const MOVE_RE = /^[URFDLB](?:2|')?$/;

function cubeCtor(){
  const Cube = globalThis.Cube;
  if(!Cube) throw new Error('O núcleo de regras do cubo não foi carregado.');
  return Cube;
}
export function makeCube(facelets = SOLVED){
  validateFacelets(facelets);
  return cubeCtor().fromString(facelets);
}
export function faceletsOf(cube){ return cube.asString(); }
export function parseMoves(algorithm){
  if(Array.isArray(algorithm)) return algorithm.map(normalizeMove);
  if(typeof algorithm !== 'string') throw new TypeError('A sequência precisa ser texto.');
  const parts = algorithm.trim() ? algorithm.trim().split(/\s+/) : [];
  return parts.map(normalizeMove);
}
function normalizeMove(move){
  if(typeof move !== 'string' || !MOVE_RE.test(move)) throw new Error(`Movimento inválido: ${move}`);
  return move;
}
export function inverseMove(move){
  normalizeMove(move);
  if(move.endsWith('2')) return move;
  return move.endsWith("'") ? move[0] : `${move[0]}'`;
}
export function inverseAlgorithm(algorithm){return parseMoves(algorithm).reverse().map(inverseMove).join(' ')}
export function applyAlgorithm(facelets, algorithm){
  const moves=parseMoves(algorithm);
  const cube=makeCube(facelets); cube.move(moves.join(' ')); return cube.asString();
}
export function validateFacelets(facelets){
  if(typeof facelets !== 'string' || facelets.length !== 54) throw new Error('Estado inválido: são necessárias 54 peças.');
  for(const face of FACE_ORDER){ const n=[...facelets].filter(c=>c===face).length; if(n!==9) throw new Error(`Estado inválido: a cor ${face} aparece ${n} vezes; deveria aparecer 9.`); }
  if([...facelets].some(c=>!FACE_ORDER.includes(c))) throw new Error('Estado inválido: há uma cor desconhecida.');
  const centerIndexes=[4,13,22,31,40,49];
  if(centerIndexes.map(i=>facelets[i]).join('')!==FACE_ORDER) throw new Error('Centros fora da orientação convencional U-R-F-D-L-B.');
  const Cube=cubeCtor();
  const cube=Cube.fromString(facelets);
  if(cube.asString()!==facelets) throw new Error('Estado impossível: as peças não formam um cubo alcançável por giros legais.');
  const state=cube.toJSON();
  const isPerm=(arr,size)=>arr.length===size && new Set(arr).size===size && arr.every(x=>Number.isInteger(x)&&x>=0&&x<size);
  if(!isPerm(state.cp,8)||!isPerm(state.ep,12)) throw new Error('Estado impossível: uma peça está ausente ou duplicada.');
  if(state.co.reduce((a,b)=>a+b,0)%3!==0) throw new Error('Estado impossível: orientação de canto inconsistente.');
  if(state.eo.reduce((a,b)=>a+b,0)%2!==0) throw new Error('Estado impossível: orientação de aresta inconsistente.');
  if(cube.cornerParity()!==cube.edgeParity()) throw new Error('Estado impossível: paridade das peças inconsistente.');
  return true;
}
export function verifySolution(startFacelets, algorithm){
  validateFacelets(startFacelets);
  const moves=parseMoves(algorithm);
  const result=applyAlgorithm(startFacelets,moves);
  return {valid:result===SOLVED,moves,result};
}
export function seededScramble(seed, length=20){
  let state=(Number(seed)>>>0)||0x6d2b79f5;
  const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296};
  const suffix=['',"'",'2']; const out=[]; let lastFace='';
  while(out.length<length){
    const face=FACES[Math.floor(rand()*FACES.length)];
    if(face===lastFace) continue;
    out.push(face+suffix[Math.floor(rand()*3)]);lastFace=face;
  }
  const algorithm=out.join(' ');
  const result=applyAlgorithm(SOLVED,algorithm);
  validateFacelets(result);
  return {seed:(Number(seed)>>>0),algorithm,result};
}
export class CubeHistory{
  constructor(start=SOLVED){validateFacelets(start);this.current=start;this.stack=[]}
  apply(move){const next=applyAlgorithm(this.current,move);this.stack.push(this.current);this.current=next;return next}
  replace(facelets){validateFacelets(facelets);this.stack.push(this.current);this.current=facelets;return this.current}
  undo(){if(!this.stack.length)return null;this.current=this.stack.pop();return this.current}
  reset(){this.stack=[];this.current=SOLVED;return this.current}
  get canUndo(){return this.stack.length>0}
}
export function isExactlySolved(facelets){return facelets===SOLVED}
