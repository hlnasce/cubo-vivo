const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../vendor/cube.js'),'utf8'),{filename:'vendor/cube.js'});
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../vendor/solve.js'),'utf8'),{filename:'vendor/solve.js'});
const Cube=global.Cube;
let api;
test('prepara os módulos compartilhados',async()=>{api=await import('../js/cube-state.js');assert.equal(api.SOLVED.length,54)});

test('cada giro básico altera o estado e o inverso restaura o cubo',()=>{
  for(const face of 'URFDLB')for(const suffix of ['',"'",'2']){
    const move=face+suffix;const changed=api.applyAlgorithm(api.SOLVED,move);assert.notEqual(changed,api.SOLVED,move);
    assert.equal(api.applyAlgorithm(changed,api.inverseMove(move)),api.SOLVED,move);
  }
});

test('quatro quartos de volta, giro duplo e inversos são consistentes',()=>{
  for(const face of 'URFDLB'){
    let c=api.makeCube();c.move(`${face} ${face} ${face} ${face}`);assert.equal(c.asString(),api.SOLVED);
    c=api.makeCube();c.move(`${face}2 ${face}2`);assert.equal(c.asString(),api.SOLVED);
    c=api.makeCube();c.move(`${face} ${face}'`);assert.equal(c.asString(),api.SOLVED);
  }
});

test('algoritmos e inversos restauram estados alcançáveis',()=>{
  const algorithms=["R U R' U' F2 D L' B U2",'F R2 D B\' U L2 F\' D2','U2 R F\' L D2 B R\' U'];
  for(const alg of algorithms)assert.equal(api.applyAlgorithm(api.applyAlgorithm(api.SOLVED,alg),api.inverseAlgorithm(alg)),api.SOLVED);
});

test('embaralhamento é válido, reproduzível e evita faces repetidas adjacentes',()=>{
  for(let seed=0;seed<40;seed++){
    const a=api.seededScramble(seed,20),b=api.seededScramble(seed,20);
    assert.equal(a.algorithm,b.algorithm);assert.equal(a.result,b.result);assert.equal(a.algorithm.split(' ').length,20);
    const moves=a.algorithm.split(' ');for(let i=1;i<moves.length;i++)assert.notEqual(moves[i][0],moves[i-1][0]);
    assert.equal(api.applyAlgorithm(a.result,api.inverseAlgorithm(a.algorithm)),api.SOLVED);
  }
});

test('desfazer e reiniciar restauram os snapshots corretos',()=>{
  const h=new api.CubeHistory();h.apply('R');h.apply('U');h.apply("F'");assert.equal(h.canUndo,true);
  assert.equal(h.undo(),api.applyAlgorithm(api.applyAlgorithm(api.SOLVED,'R'),'U'));
  assert.equal(h.undo(),api.applyAlgorithm(api.SOLVED,'R'));
  assert.equal(h.undo(),api.SOLVED);assert.equal(h.undo(),null);
  h.apply('B');assert.equal(h.reset(),api.SOLVED);assert.equal(h.canUndo,false);
});

test('rejeita uma aresta invertida isolada, um canto torcido e paridade impossível',()=>{
  let flipped=api.SOLVED.split('');[flipped[7],flipped[19]]=[flipped[19],flipped[7]];
  assert.throws(()=>api.validateFacelets(flipped.join('')),/orientação de aresta/);
  let twisted=api.SOLVED.split('');const corner=[8,9,20];[twisted[corner[0]],twisted[corner[1]],twisted[corner[2]]]=[twisted[corner[2]],twisted[corner[0]],twisted[corner[1]]];
  assert.throws(()=>api.validateFacelets(twisted.join('')),/orientação de canto/);
  let parity=api.SOLVED.split('');[parity[10],parity[19]]=[parity[19],parity[10]];
  assert.throws(()=>api.validateFacelets(parity.join('')),/paridade/);
});

test('a solução do Kociemba é verificada contra o estado final exato',()=>{
  Cube.initSolver();
  const start=api.applyAlgorithm(api.SOLVED,"R U R' U' F2");
  const solution=Cube.fromString(start).solve(22);
  assert.equal(typeof solution,'string');
  const checked=api.verifySolution(start,solution);assert.equal(checked.valid,true);assert.equal(checked.result,api.SOLVED);
});
