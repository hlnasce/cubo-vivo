import * as THREE from '../vendor/three.module.min.js';
const COLORS={U:'#f4f2eb',R:'#cf3f35',F:'#2da56a',D:'#f2ca3b',L:'#f18a36',B:'#3279c5',X:'#10161c'};
const MAT_FACE_ORDER=['R','L','U','D','F','B'];
const STICKER_MAP=[];
for(let r=0;r<3;r++)for(let c=0;c<3;c++){
  STICKER_MAP.push({face:'U',index:r*3+c,x:c-1,y:1,z:r-1});
}
for(let r=0;r<3;r++)for(let c=0;c<3;c++) STICKER_MAP.push({face:'R',index:9+r*3+c,x:1,y:1-r,z:1-c});
for(let r=0;r<3;r++)for(let c=0;c<3;c++) STICKER_MAP.push({face:'F',index:18+r*3+c,x:c-1,y:1-r,z:1});
for(let r=0;r<3;r++)for(let c=0;c<3;c++) STICKER_MAP.push({face:'D',index:27+r*3+c,x:1-c,y:-1,z:1-r});
for(let r=0;r<3;r++)for(let c=0;c<3;c++) STICKER_MAP.push({face:'L',index:36+r*3+c,x:-1,y:1-r,z:-1+c});
for(let r=0;r<3;r++)for(let c=0;c<3;c++) STICKER_MAP.push({face:'B',index:45+r*3+c,x:1-c,y:1-r,z:-1});
const key=(x,y,z,f)=>`${x},${y},${z}:${f}`;
export class CubeRenderer{
  constructor(host,onYaw=()=>{}){
    this.host=host;this.onYaw=onYaw;this.faceMap=new Map();
    this.scene=new THREE.Scene();this.scene.background=null;
    this.camera=new THREE.PerspectiveCamera(42,1,.1,100);this.camera.position.set(4.2,3.3,5.3);this.camera.lookAt(0,0,0);
    try{this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch(err){throw new Error('A renderização 3D não está disponível neste navegador.');}
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
    this.renderer.domElement.setAttribute('role','img');this.renderer.domElement.setAttribute('aria-label','Cubo mágico 3D. Arraste para orbitar; use os botões para girar faces.');this.host.appendChild(this.renderer.domElement);
    this.root=new THREE.Group();this.scene.add(this.root);
    this.scene.add(new THREE.HemisphereLight(0xc9e7f2,0x17212b,2.25));
    const keyLight=new THREE.DirectionalLight(0xfff0d6,3.2);keyLight.position.set(4,6,5);this.scene.add(keyLight);
    const fill=new THREE.DirectionalLight(0x6edbc6,1.25);fill.position.set(-4,1,3);this.scene.add(fill);
    this.faceMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.48,metalness:.015});
    this.cubies=[];this.update('U'.repeat(9)+'R'.repeat(9)+'F'.repeat(9)+'D'.repeat(9)+'L'.repeat(9)+'B'.repeat(9));
    this.root.rotation.set(-.12,.16,.02);this.pendingReference=null;this.pendingReferenceSince=0;this.viewReference=this.computeViewReference().reference;this.zoom=1;this.bindOrbit();
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(host);this.resize();
    this.animate=()=>{this.renderer.render(this.scene,this.camera);this.raf=requestAnimationFrame(this.animate)};this.animate();
  }
  resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);if(!this.raf)this.renderer.render(this.scene,this.camera);}
  update(facelets){
    this.faceMap.clear();for(const s of STICKER_MAP)this.faceMap.set(key(s.x,s.y,s.z,s.face),facelets[s.index]);
    for(const obj of this.cubies){this.root.remove(obj);obj.geometry.dispose();for(const m of obj.material)m.dispose()};this.cubies=[];
    const geom=new THREE.BoxGeometry(.94,.94,.94);
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
      if(x===0&&y===0&&z===0)continue;
      const sideColor={R:x===1?this.faceMap.get(key(x,y,z,'R')):'X',L:x===-1?this.faceMap.get(key(x,y,z,'L')):'X',U:y===1?this.faceMap.get(key(x,y,z,'U')):'X',D:y===-1?this.faceMap.get(key(x,y,z,'D')):'X',F:z===1?this.faceMap.get(key(x,y,z,'F')):'X',B:z===-1?this.faceMap.get(key(x,y,z,'B')):'X'};
      const materials=MAT_FACE_ORDER.map(f=>new THREE.MeshStandardMaterial({color:COLORS[sideColor[f]]||COLORS.X,roughness:.38,metalness:.01}));
      const mesh=new THREE.Mesh(geom,materials);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.root.add(mesh);this.cubies.push(mesh);
    }
    if(!this.raf)this.renderer.render(this.scene,this.camera);
  }
  bindOrbit(){let active=null;this.renderer.domElement.addEventListener('pointerdown',e=>{active={x:e.clientX,y:e.clientY,id:e.pointerId};this.renderer.domElement.setPointerCapture(e.pointerId)});this.renderer.domElement.addEventListener('pointermove',e=>{if(!active)return;const dx=e.clientX-active.x,dy=e.clientY-active.y;active={...active,x:e.clientX,y:e.clientY};this.root.rotation.y+=dx*.008;this.root.rotation.x=Math.max(-1.15,Math.min(1.15,this.root.rotation.x+dy*.006));const reference=this.updateViewReference(performance.now());this.onYaw(Math.round(((this.root.rotation.y*180/Math.PI)%360+360)%360),reference);if(!this.raf)this.renderer.render(this.scene,this.camera)});for(const name of ['pointerup','pointercancel','lostpointercapture'])this.renderer.domElement.addEventListener(name,()=>active=null)}
  computeViewReference(){
    this.camera.updateMatrixWorld(true);this.root.updateMatrixWorld(true);
    const inverse=this.root.quaternion.clone().invert(),cameraRotation=this.camera.getWorldQuaternion(new THREE.Quaternion());
    const front=this.camera.position.clone().normalize().applyQuaternion(inverse);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(cameraRotation).applyQuaternion(inverse).normalize();
    const up=new THREE.Vector3(0,1,0).applyQuaternion(cameraRotation).applyQuaternion(inverse).normalize();
    const faces=[['R',new THREE.Vector3(1,0,0)],['L',new THREE.Vector3(-1,0,0)],['U',new THREE.Vector3(0,1,0)],['D',new THREE.Vector3(0,-1,0)],['F',new THREE.Vector3(0,0,1)],['B',new THREE.Vector3(0,0,-1)]];
    let best=null;
    for(const [r,rv] of faces)for(const [u,uv] of faces)if(Math.abs(rv.dot(uv))<.1)for(const [f,fv] of faces){
      if(rv.clone().cross(uv).dot(fv)<.9)continue;
      const score=rv.dot(right)+uv.dot(up)+fv.dot(front);
      if(!best||score>best.score)best={reference:{R:r,U:u,F:f,L:({R:'L',L:'R',U:'D',D:'U',F:'B',B:'F'}[r]),D:({R:'L',L:'R',U:'D',D:'U',F:'B',B:'F'}[u]),B:({R:'L',L:'R',U:'D',D:'U',F:'B',B:'F'}[f])},score};
    }
    return best||{reference:{U:'U',R:'R',F:'F',D:'D',L:'L',B:'B'},score:0};
  }
  updateViewReference(now){
    const candidate=this.computeViewReference();
    if(!this.viewReference){this.viewReference=candidate.reference;return this.viewReference}
    const same=Object.keys(candidate.reference).every(key=>candidate.reference[key]===this.viewReference[key]);
    if(same){this.pendingReference=null;this.pendingReferenceSince=0;return this.viewReference}
    const currentScore=this.scoreReference(this.viewReference);
    if(candidate.score<currentScore+.22){this.pendingReference=null;this.pendingReferenceSince=0;return this.viewReference}
    const key=Object.keys(candidate.reference).map(k=>candidate.reference[k]).join('');
    if(this.pendingReference?.key!==key){this.pendingReference={key,reference:candidate.reference};this.pendingReferenceSince=now;return this.viewReference}
    if(now-this.pendingReferenceSince>=220){this.viewReference=this.pendingReference.reference;this.pendingReference=null;this.pendingReferenceSince=0}
    return this.viewReference;
  }
  scoreReference(reference){
    const inverse=this.root.quaternion.clone().invert(),cameraRotation=this.camera.getWorldQuaternion(new THREE.Quaternion());
    const front=this.camera.position.clone().normalize().applyQuaternion(inverse),right=new THREE.Vector3(1,0,0).applyQuaternion(cameraRotation).applyQuaternion(inverse).normalize(),up=new THREE.Vector3(0,1,0).applyQuaternion(cameraRotation).applyQuaternion(inverse).normalize();
    const vector={R:new THREE.Vector3(1,0,0),L:new THREE.Vector3(-1,0,0),U:new THREE.Vector3(0,1,0),D:new THREE.Vector3(0,-1,0),F:new THREE.Vector3(0,0,1),B:new THREE.Vector3(0,0,-1)};
    return vector[reference.R].dot(right)+vector[reference.U].dot(up)+vector[reference.F].dot(front);
  }
  getViewReference(){return {...this.viewReference}}
  setZoom(value){this.zoom=Math.max(.7,Math.min(1.45,Number(value)||1));this.camera.fov=Math.max(22,Math.min(60,42/this.zoom));this.camera.updateProjectionMatrix();if(!this.raf)this.renderer.render(this.scene,this.camera);return this.zoom;}
  setReducedMotion(on){if(on&&this.raf){cancelAnimationFrame(this.raf);this.renderer.render(this.scene,this.camera);this.raf=null}else if(!on&&!this.raf)this.animate()}
  dispose(){if(this.raf)cancelAnimationFrame(this.raf);this.ro.disconnect();this.renderer.dispose();}
}
export function drawFlatNet(host,facelets){
  host.innerHTML='';const net=document.createElement('div');net.className='flat-net';const starts={U:0,R:9,F:18,D:27,L:36,B:45};
  for(const face of ['U','L','F','R','B','D']){const panel=document.createElement('div');panel.className=`net-face ${face.toLowerCase()}`;panel.setAttribute('aria-label',`Face ${face}`);for(let i=starts[face];i<starts[face]+9;i++){const cell=document.createElement('span');cell.className='net-cell';cell.style.backgroundColor=COLORS[facelets[i]]||COLORS.X;cell.setAttribute('aria-hidden','true');panel.appendChild(cell)}net.appendChild(panel)}host.appendChild(net);
}
