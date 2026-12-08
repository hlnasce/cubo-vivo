importScripts('../vendor/cube.js','../vendor/solve.js');
let initialized=false;
self.onmessage=(event)=>{
  const {id,type,facelets}=event.data||{};
  try{
    if(type!=='solve')return;
    if(typeof facelets!=='string'||facelets.length!==54)throw new Error('Estado do cubo inválido.');
    if([...facelets].some(c=>!'URFDLB'.includes(c))||[...'URFDLB'].some(c=>[...facelets].filter(x=>x===c).length!==9))throw new Error('A contagem de cores do cubo é inválida.');
    if([4,13,22,31,40,49].map(i=>facelets[i]).join('')!=='URFDLB')throw new Error('Os centros não estão na orientação padrão.');
    const cube=Cube.fromString(facelets);
    if(cube.asString()!==facelets)throw new Error('Estado impossível: as peças não podem resultar de giros legais.');
    if(facelets==='U'.repeat(9)+'R'.repeat(9)+'F'.repeat(9)+'D'.repeat(9)+'L'.repeat(9)+'B'.repeat(9)){self.postMessage({id,type:'solution',solution:'',verified:true});return;}
    const state=cube.toJSON();
    if(new Set(state.cp).size!==8||new Set(state.ep).size!==12||state.co.reduce((a,b)=>a+b,0)%3||state.eo.reduce((a,b)=>a+b,0)%2||cube.cornerParity()!==cube.edgeParity())throw new Error('Estado impossível: orientação ou paridade inconsistente.');
    if(!initialized){self.postMessage({id,type:'progress',message:'Preparando tabelas de busca locais…'});Cube.initSolver();initialized=true;}
    const solution=cube.solve(22);
    if(solution===null||typeof solution!=='string')throw new Error('Não foi encontrada uma solução dentro do limite de busca.');
    const check=Cube.fromString(facelets);check.move(solution);
    const target='U'.repeat(9)+'R'.repeat(9)+'F'.repeat(9)+'D'.repeat(9)+'L'.repeat(9)+'B'.repeat(9);
    if(check.asString()!==target||!check.isSolved())throw new Error('A verificação independente da solução falhou; nada foi executado.');
    self.postMessage({id,type:'solution',solution,verified:true});
  }catch(error){self.postMessage({id,type:'error',message:error?.message||'A solução não pôde ser calculada.'});}
};
