if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function(registrations) {
    for(let registration of registrations) { registration.unregister(); }
  });
}

const NAMES = {
  wood:'Древесина', stone:'Камень', wheat:'Пшеница', carrot:'Морковь',
  berries:'Ягоды', apple:'Яблоко', bread:'Хлеб',
  carrot_pie:'Морковный пирог', apple_pie:'Яблочный пирог', berry_pie:'Ягодный пирог',
  cabbage:'Капуста', tomato:'Помидор', cucumber:'Огурец',
  salad:'Овощной салат', vitamin_salad:'Витаминный салат',
  seeds_wheat:'Семена пшеницы', seeds_carrot:'Семена моркови',
  seeds_cabbage:'Семена капусты', seeds_tomato:'Семена помидора', seeds_cucumber:'Семена огурца'
};
const EMO = {
  wood:'🪵', stone:'🪨', wheat:'🌾', carrot:'🥕', berries:'🫐',
  apple:'🍎', bread:'🍞', carrot_pie:'🥧', apple_pie:'🥧', berry_pie:'🥧',
  cabbage:'🥬', tomato:'🍅', cucumber:'🥒',
  salad:'🥗', vitamin_salad:'🥗',
  seeds_wheat:'🌾', seeds_carrot:'🥕', seeds_cabbage:'🥬', seeds_tomato:'🍅', seeds_cucumber:'🥒'
};
const CROPS = {
  wheat:    { name:'Пшеница', seed:'seeds_wheat',    days:3, out:['wheat',5],    emoji:'🌾', color:0xd4b85a, sproutColor:0x4a8a2a, headScale:[1,1,1] },
  carrot:   { name:'Морковь', seed:'seeds_carrot',   days:2, out:['carrot',3],   emoji:'🥕', color:0xe07830, sproutColor:0x3a7a20, headScale:[1,1,1] },
  cabbage:  { name:'Капуста', seed:'seeds_cabbage',  days:3, out:['cabbage',3],  emoji:'🥬', color:0x8fbf6a, sproutColor:0x3a6a20, headScale:[1.3,1,1.3] },
  tomato:   { name:'Помидор', seed:'seeds_tomato',   days:2, out:['tomato',3],   emoji:'🍅', color:0xd42a2a, sproutColor:0x3a7a20, headScale:[1,1,1] },
  cucumber: { name:'Огурец',  seed:'seeds_cucumber', days:2, out:['cucumber',3], emoji:'🥒', color:0x3a8a2a, sproutColor:0x3a7a20, headScale:[0.7,0.7,1.9] }
};
const FOOD = { bread:45, carrot_pie:55, apple_pie:65, berry_pie:60, salad:30, vitamin_salad:35, carrot:18, apple:12, berries:10, cabbage:15, tomato:12, cucumber:10 };
const PRICES = {
  wood:{sell:2}, stone:{sell:2}, wheat:{sell:6}, carrot:{sell:7},
  berries:{sell:3}, apple:{sell:4}, bread:{sell:20}, carrot_pie:{sell:28},
  apple_pie:{sell:35}, berry_pie:{sell:32},
  cabbage:{sell:6}, tomato:{sell:5}, cucumber:{sell:5},
  salad:{sell:25}, vitamin_salad:{sell:30},
  seeds_wheat:{buy:5}, seeds_carrot:{buy:8},
  seeds_cabbage:{buy:6}, seeds_tomato:{buy:5}, seeds_cucumber:{buy:5}
};
const TOOLS_CRAFT = [
  { id:'axe', name:'Топор', emoji:'🪓', cost:{wood:3,stone:2}, desc:'+1 дерево за удар' },
  { id:'pickaxe', name:'Кирка', emoji:'⛏️', cost:{wood:2,stone:3}, desc:'+1 камень за удар' },
  { id:'basket', name:'Корзина', emoji:'🧺', cost:{wood:4}, desc:'+1 ягода при сборе' }
];
const BAKE_RECIPES = {
  bake_bread:     { name:'Хлеб', emoji:'🍞', out:'bread',      cost:{wheat:3},           energy:1 },
  bake_pie:       { name:'Морковный пирог', emoji:'🥧', out:'carrot_pie', cost:{carrot:2, wheat:1}, energy:1 },
  bake_apple_pie: { name:'Яблочный пирог',  emoji:'🥧', out:'apple_pie',  cost:{apple:2,  wheat:2}, energy:1 },
  bake_berry_pie: { name:'Ягодный пирог',   emoji:'🥧', out:'berry_pie',  cost:{berries:3, wheat:2}, energy:1 }
};
const SALAD_RECIPES = {
  make_salad:   { name:'Овощной салат',    emoji:'🥗', out:'salad',         cost:{cabbage:1, tomato:1, cucumber:1}, energy:1 },
  make_vitamin: { name:'Витаминный салат', emoji:'🥗', out:'vitamin_salad', cost:{carrot:1, cabbage:1, tomato:1},  energy:1 }
};
const GOAL = 300, PLOT_PRICE = 40, FREE_PLOTS = 3;
let IDLE_THRESHOLD = 30; // 30 секунд до появления тени

let S = null, gameStarted = false;
let idleTime = 0, silhouette = null, silhouetteActive = false, silhouetteTimer = 0, idleBreathTime = 0;
let inHouse = false;
let outsidePosition = new THREE.Vector3();
let ovenMesh3D = null, kitchenBarrier = null;

function newGame() {
  S = { day:1, energy:12, maxEnergy:12, hp:100, hunger:100, gold:20,
        inv:{wood:0,stone:0,wheat:0,carrot:0,berries:0,apple:0,bread:1,carrot_pie:0,apple_pie:0,berry_pie:0,
             cabbage:0,tomato:0,cucumber:0,salad:0,vitamin_salad:0,
             seeds_wheat:3,seeds_carrot:0,seeds_cabbage:0,seeds_tomato:0,seeds_cucumber:0},
        tools:{axe:false,pickaxe:false,basket:false,oven:false}, prices:{}, shopStock:{}, won:false, over:false };
  rollPrices();
  rollShopStock();
}

function rollPrices() {
  for (const k in PRICES) {
    const p = PRICES[k];
    S.prices[k] = {
      sell: p.sell ? Math.max(1, Math.round(p.sell * (0.8 + Math.random()*0.4))) : null,
      buy:  p.buy  ? Math.max(1, Math.round(p.buy  * (0.9 + Math.random()*0.2))) : null
    };
  }
}

// Генерация случайного ассортимента семян на день
function rollShopStock() {
  const seedKeys = ['seeds_wheat', 'seeds_carrot', 'seeds_cabbage', 'seeds_tomato', 'seeds_cucumber'];
  const shuffled = [...seedKeys].sort(() => Math.random() - 0.5);
  const count = Math.floor(Math.random() * 2) + 2; // 2 или 3 вида семян
  S.shopStock = {};
  for (let i = 0; i < count; i++) {
    S.shopStock[shuffled[i]] = 5 + Math.floor(Math.random() * 11); // от 5 до 15 штук
  }
}

let scene, camera, renderer, sun, player, playerParts;
let plots = [], interactables = [];
let walkPhase = 0, playerAngle = 0;
const clock = new THREE.Clock();
const particles = [];

function initScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ed0e8);
  scene.fog = new THREE.Fog(0x9ed0e8, 50, 110);
  camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, 0.1, 300);
  camera.position.set(0, 12, 22);
  renderer = new THREE.WebGLRenderer({ antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x557744, 0.75));
  sun = new THREE.DirectionalLight(0xffffff, 0.95);
  sun.position.set(20, 32, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left=-35; sun.shadow.camera.right=35;
  sun.shadow.camera.top=35; sun.shadow.camera.bottom=-35;
  sun.shadow.camera.far=90; sun.shadow.bias=-0.0004;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200,200),
    new THREE.MeshStandardMaterial({ color:0x5a9a4a, roughness:0.95 }));
  ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(4,40),
    new THREE.MeshStandardMaterial({ color:0xa89070, roughness:1 }));
  path.rotation.x = -Math.PI/2; path.position.set(0, 0.01, -5); path.receiveShadow = true; scene.add(path);

  createPlayer();
  createWorld();
  createInterior();
  scatterDecorations();

  addEventListener('resize', () => {
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

function createPlayer() {
  player = new THREE.Group(); player.position.set(0, 0, 10);
  const skin = new THREE.MeshStandardMaterial({ color:0xffd4a0, roughness:0.85 });
  const skinDk = new THREE.MeshStandardMaterial({ color:0xe0b080, roughness:0.85 });
  const shirt = new THREE.MeshStandardMaterial({ color:0x3a7ec4, roughness:0.7 });
  const shirtDk = new THREE.MeshStandardMaterial({ color:0x2a5ea4, roughness:0.7 });
  const pants = new THREE.MeshStandardMaterial({ color:0x3a3060, roughness:0.9 });
  const shoe = new THREE.MeshStandardMaterial({ color:0x2a1a10, roughness:0.9 });
  const hatM = new THREE.MeshStandardMaterial({ color:0xd4a760, roughness:0.85 });
  const band = new THREE.MeshStandardMaterial({ color:0x8a1a1a, roughness:0.8 });
  const hairM = new THREE.MeshStandardMaterial({ color:0x4a2a10, roughness:0.9 });
  const eyeM = new THREE.MeshStandardMaterial({ color:0x1a1a2a });
  const whiteM = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:0.5 });
  const mouthM = new THREE.MeshStandardMaterial({ color:0x8a3a3a });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.42,0.9,14), shirt);
  torso.position.y = 1.15; torso.castShadow = true; player.add(torso);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.37,0.37,0.09,14), shirtDk);
  collar.position.y = 1.6; player.add(collar);
  for (let i=0;i<3;i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035,8,8), hatM); b.position.set(0, 1.42-i*0.17, 0.37); player.add(b); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.13,0.14,10), skin);
  neck.position.y = 1.68; neck.castShadow = true; player.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3,22,22), skin);
  head.position.y = 1.94; head.scale.set(1,1.06,0.96); head.castShadow = true; player.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.305,16,16,0,Math.PI*2,Math.PI*0.36,Math.PI*0.4), hairM);
  hair.position.y = 1.96; hair.scale.set(1.02,1.05,0.98); player.add(hair);
  const earGeo = new THREE.SphereGeometry(0.07,10,10);
  const earL = new THREE.Mesh(earGeo, skinDk); earL.position.set(-0.30,1.94,0); earL.scale.set(0.7,1,1); player.add(earL);
  const earR = earL.clone(); earR.position.x = 0.30; player.add(earR);
  const wL = new THREE.Mesh(new THREE.SphereGeometry(0.055,10,10), whiteM); wL.position.set(-0.11,1.98,0.25); player.add(wL);
  const wR = wL.clone(); wR.position.x = 0.11; player.add(wR);
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.03,8,8), eyeM); eL.position.set(-0.11,1.98,0.30); player.add(eL);
  const eR = eL.clone(); eR.position.x = 0.11; player.add(eR);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045,0.11,8), skinDk);
  nose.position.set(0,1.92,0.30); nose.rotation.x = Math.PI/2; player.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11,0.025,0.02), mouthM);
  mouth.position.set(0,1.85,0.285); player.add(mouth);
  const hat = new THREE.Group();
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.28,0.24,16), hatM); hatTop.position.y = 0.14; hatTop.castShadow = true;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.285,0.285,0.06,16), band); hatBand.position.y = 0.04;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.5,0.04,22), hatM); hatBrim.castShadow = true;
  hat.add(hatTop, hatBand, hatBrim); hat.position.y = 2.19; player.add(hat);
  const armGeo = new THREE.CylinderGeometry(0.085,0.075,0.6,10);
  const handGeo = new THREE.SphereGeometry(0.095,10,10);
  const armL = new THREE.Group(); armL.position.set(-0.42,1.5,0);
  const aLM = new THREE.Mesh(armGeo, shirt); aLM.position.y = -0.3; aLM.castShadow = true; armL.add(aLM);
  const hL = new THREE.Mesh(handGeo, skin); hL.position.y = -0.66; hL.castShadow = true; armL.add(hL);
  player.add(armL);
  const armR = armL.clone(); armR.position.x = 0.42; player.add(armR);
  const legGeo = new THREE.CylinderGeometry(0.105,0.09,0.6,10);
  const shoeGeo = new THREE.BoxGeometry(0.19,0.13,0.3);
  const legL = new THREE.Group(); legL.position.set(-0.16,0.7,0);
  const lLM = new THREE.Mesh(legGeo, pants); lLM.position.y = -0.3; lLM.castShadow = true; legL.add(lLM);
  const sL = new THREE.Mesh(shoeGeo, shoe); sL.position.set(0,-0.65,0.06); sL.castShadow = true; legL.add(sL);
  player.add(legL);
  const legR = legL.clone(); legR.position.x = 0.16; player.add(legR);
  playerParts = { armL, armR, legL, legR, head, torso };
  scene.add(player);
}

function createWorld() {
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -12 - col * 4;
      const z = 8 + row * 3;
      plots.push(createPlot(x, z, plots.length));
    }
  }
  const trees = [[-26,5],[-24,-5],[-15,-12],[16,5],[18,-5],[15,-12],[-20,16],[20,14],[-22,0],[22,0],[-8,18],[10,18],[0,18]];
  for (const [x,z] of trees) createTree(x, z);
  const rocks = [[12,8],[13,10],[14,11],[16,8],[17,10],[18,11]];
  for (const [x,z] of rocks) createRock(x, z);
  const bushes = [[-6,15],[6,15],[-24,-8],[14,-2],[0,15]];
  for (const [x,z] of bushes) createBush(x, z);
  createHouse(0, -14);
  createShop(12, -10);
}

function createPlot(x, z, idx) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const border = new THREE.Mesh(new THREE.BoxGeometry(2.7,0.15,2.7),
    new THREE.MeshStandardMaterial({ color:0x8b6a3a, roughness:0.9 }));
  border.position.y = 0.08; border.receiveShadow = true; border.castShadow = true; g.add(border);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.4,0.25,2.4),
    new THREE.MeshStandardMaterial({ color:0x6b4423, roughness:0.95 }));
  soil.position.y = 0.15; soil.receiveShadow = true; g.add(soil);
  const cropGroup = new THREE.Group(); cropGroup.position.y = 0.28; g.add(cropGroup);
  const state = { crop:null, days:0, locked: idx >= FREE_PLOTS };
  g.userData = { idx, cropGroup, state };
  if (state.locked) {
    const lb = new THREE.Mesh(new THREE.BoxGeometry(2.5,0.35,2.5),
      new THREE.MeshStandardMaterial({ color:0x3a3a3a, transparent:true, opacity:0.45 }));
    lb.position.y = 0.35; g.add(lb); g.userData.lockBox = lb;
  }
  scene.add(g);
  interactables.push({ object:g, type:'plot', data:state, radius:2.2, plotGroup:g });
  return g;
}

function createTree(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.45,2.5,6),
    new THREE.MeshStandardMaterial({ color:0x6b4a2a, roughness:0.9 }));
  trunk.position.y = 1.25; trunk.castShadow = true; g.add(trunk);
  const fMat = new THREE.MeshStandardMaterial({ color:0x2d6a1f, roughness:0.9, flatShading:true });
  for (const [px,py,pz,r] of [[0,3.1,0,1.6],[0.55,3.7,0.3,1.25],[-0.45,3.9,-0.4,1.05]]) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(r,0), fMat);
    f.position.set(px,py,pz); f.castShadow = true; g.add(f);
  }
  g.userData = { shake:0 };
  scene.add(g);
  interactables.push({ object:g, type:'tree', data:g.userData, radius:2.6, group:g });
}

function createRock(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const m = new THREE.MeshStandardMaterial({ color:0x8a8a8a, roughness:0.95, flatShading:true });
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9,0), m);
  r1.position.y = 0.7; r1.rotation.set(Math.random(),Math.random(),Math.random()); r1.castShadow = true; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55,0), m);
  r2.position.set(0.85,0.4,0.3); r2.rotation.set(Math.random(),Math.random(),Math.random()); r2.castShadow = true; g.add(r2);
  g.userData = { shake:0 };
  scene.add(g);
  interactables.push({ object:g, type:'rock', data:g.userData, radius:2.6, group:g });
}

function createBush(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const bM = new THREE.MeshStandardMaterial({ color:0x3a7a30, roughness:0.9 });
  const b1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9,0), bM); b1.position.y = 0.7; b1.castShadow = true; g.add(b1);
  const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7,0), bM); b2.position.set(0.7,0.6,0.2); b2.castShadow = true; g.add(b2);
  const berryGroup = new THREE.Group();
  const berryM = new THREE.MeshStandardMaterial({ color:0x6a1a8a });
  for (let i=0;i<6;i++) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.11,8,8), berryM);
    berry.position.set((Math.random()-0.5)*1.4, 0.6+Math.random()*0.7, (Math.random()-0.5)*1.4);
    berryGroup.add(berry);
  }
  g.add(berryGroup);
  g.userData = { picked:false, berryGroup };
  scene.add(g);
  interactables.push({ object:g, type:'bush', data:g.userData, radius:2.4, group:g });
}

function createHouse(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(6,4,5),
    new THREE.MeshStandardMaterial({ color:0xc8a878, roughness:0.9 }));
  walls.position.y = 2; walls.castShadow = true; walls.receiveShadow = true; g.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5,2.5,4),
    new THREE.MeshStandardMaterial({ color:0x8b3a1f, roughness:0.85 }));
  roof.position.y = 5.25; roof.rotation.y = Math.PI/4; roof.castShadow = true; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2,2.2,0.1),
    new THREE.MeshStandardMaterial({ color:0x4a2a15, roughness:0.9 }));
  door.position.set(0,1.1,2.55); g.add(door);
  const wMat = new THREE.MeshStandardMaterial({ color:0x88ccee, emissive:0x224466, emissiveIntensity:0.5 });
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.2,1,0.1), wMat); w1.position.set(-2,2.5,2.55); g.add(w1);
  const w2 = w1.clone(); w2.position.x = 2; g.add(w2);
  scene.add(g);
  const enterZone = new THREE.Object3D(); enterZone.position.set(x, 0, z+5); scene.add(enterZone);
  interactables.push({ object:enterZone, type:'house-enter', data:{}, radius:3.0, group:g });
}

function createOvenMesh(x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const sM = new THREE.MeshStandardMaterial({ color:0x8a8a7a, roughness:0.95 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8,1.3,1.8), sM);
  base.position.y = 0.65; base.castShadow = true; g.add(base);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95,14,8,0,Math.PI*2,0,Math.PI/2), sM);
  dome.position.y = 1.3; dome.castShadow = true; g.add(dome);
  const dark = new THREE.Mesh(new THREE.BoxGeometry(0.8,0.6,0.15),
    new THREE.MeshStandardMaterial({ color:0x1a1a1a, roughness:1 }));
  dark.position.set(0,0.7,0.9); g.add(dark);
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.65,0.42),
    new THREE.MeshStandardMaterial({ color:0xff6b20, emissive:0xff6b20, emissiveIntensity:0.9 }));
  fire.position.set(0,0.65,0.92); g.add(fire);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.28,1.3,8), sM);
  chim.position.set(0.45,2.15,0); g.add(chim);
  return g;
}

function createShop(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const wood = new THREE.MeshStandardMaterial({ color:0x8a6a3a, roughness:0.9 });
  const roofM = new THREE.MeshStandardMaterial({ color:0x9a5a2a, roughness:0.85 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.5,1.2,1), wood);
  counter.position.y = 0.6; counter.castShadow = true; g.add(counter);
  for (const dx of [-1.6,1.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2,3,0.2), wood); p.position.set(dx,1.5,0); p.castShadow = true; g.add(p); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2,0.18,1.9), roofM);
  roof.position.y = 3.1; roof.castShadow = true; g.add(roof);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2,0.55,0.06),
    new THREE.MeshStandardMaterial({ color:0xe8c05a, emissive:0x8a6a20, emissiveIntensity:0.3 }));
  sign.position.set(0,2.55,0.9); g.add(sign);
  scene.add(g);
  const zone = new THREE.Object3D(); zone.position.set(x, 0, z+2.5); scene.add(zone);
  interactables.push({ object:zone, type:'shop', data:{}, radius:3.2, group:g });
}

function addBox(parent, x, y, z, w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  return m;
}

function createInterior() {
  const wallMat = new THREE.MeshStandardMaterial({ color:0xd8c0a0, roughness:0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ color:0x9a7a4a, roughness:0.9 });
  const H = 4, T = 0.3;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 30), floorMat);
  floor.position.set(500, 0.1, 505); floor.receiveShadow = true; scene.add(floor);

  addBox(scene, 490, H/2, 505, T, H, 30, wallMat);
  addBox(scene, 510, H/2, 505, T, H, 30, wallMat);
  addBox(scene, 500, H/2, 490, 20, H, T, wallMat);
  addBox(scene, 492, H/2, 520, 4, H, T, wallMat);
  addBox(scene, 503, H/2, 520, 14, H, T, wallMat);
  addBox(scene, 495, 3.4, 520, 2, 1.2, T, wallMat);
  
  const doorBack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.05),
    new THREE.MeshStandardMaterial({ color:0x4a2a15 }));
  doorBack.position.set(495, 1.4, 519.8); scene.add(doorBack);

  addBox(scene, 500, H/2, 496, T, H, 12, wallMat);
  addBox(scene, 500, H/2, 513, T, H, 14, wallMat);
  addBox(scene, 500, 3.4, 504, T, 1.2, 4, wallMat);

  // Спальня
  const bedMat = new THREE.MeshStandardMaterial({ color:0xc85050 });
  addBox(scene, 494, 0.35, 495, 2, 0.5, 3, bedMat);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.6),
    new THREE.MeshStandardMaterial({ color:0xffffff }));
  pillow.position.set(494, 0.7, 493.8); scene.add(pillow);
  
  // Декор: Ковер
  const rugMat = new THREE.MeshStandardMaterial({ color:0xaa3333 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), rugMat);
  rug.rotation.x = -Math.PI/2; rug.position.set(495, 0.06, 506); scene.add(rug);

  // Декор: Камин
  addBox(scene, 494, 0.8, 515, 2, 1.6, 1, wallMat);
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8),
    new THREE.MeshBasicMaterial({ color: 0xff6600 }));
  fire.position.set(494, 0.6, 515.6); scene.add(fire);
  const fLight = new THREE.PointLight(0xff6600, 1, 10);
  fLight.position.set(494, 1, 514); scene.add(fLight);

  // Кухня
  ovenMesh3D = createOvenMesh(506, 0, 495);
  ovenMesh3D.visible = false; scene.add(ovenMesh3D);

  const cMat = new THREE.MeshStandardMaterial({ color:0x8a6a3a });
  addBox(scene, 506, 0.5, 512, 2.5, 1, 1.5, cMat);
  const topMat = new THREE.MeshStandardMaterial({ color:0x5a9a3a });
  addBox(scene, 506, 1.05, 512, 2.6, 0.1, 1.6, topMat);

  kitchenBarrier = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 3, 4),
    new THREE.MeshStandardMaterial({ color:0x8a0050, transparent:true, opacity:0.6, emissive:0x8a0050, emissiveIntensity:0.4 })
  );
  kitchenBarrier.position.set(500, 1.5, 504); scene.add(kitchenBarrier);

  const l1 = new THREE.PointLight(0xfff0d0, 1.4, 25); l1.position.set(494, 3.5, 505); scene.add(l1);
  const l2 = new THREE.PointLight(0xfff0d0, 1.4, 25); l2.position.set(506, 3.5, 505); scene.add(l2);

  // Зоны
  const bedZone = new THREE.Object3D(); bedZone.position.set(494, 0, 496); scene.add(bedZone);
  interactables.push({ object:bedZone, type:'bed', radius:2.0 });

  const exitZone = new THREE.Object3D(); exitZone.position.set(495, 0, 518); scene.add(exitZone);
  interactables.push({ object:exitZone, type:'house-exit', radius:1.8 });

  const kDoor = new THREE.Object3D(); kDoor.position.set(499, 0, 504); scene.add(kDoor);
  interactables.push({ object:kDoor, type:'kitchen-door', radius:2.5 });

  const ovenZ = new THREE.Object3D(); ovenZ.position.set(506, 0, 497); scene.add(ovenZ);
  interactables.push({ object:ovenZ, type:'oven', radius:2.2 });

  const saladZ = new THREE.Object3D(); saladZ.position.set(506, 0, 510); scene.add(saladZ);
  interactables.push({ object:saladZ, type:'salad', radius:2.2 });
}

function scatterDecorations() {
  const gM = new THREE.MeshStandardMaterial({ color:0x4a9a3a, roughness:0.9 });
  const colors = [0xff6b9d, 0xffd93d, 0x6bcbff, 0xff9d6b, 0xc86bff];
  for (let i=0;i<90;i++) {
    const x = (Math.random()-0.5)*60, z = (Math.random()-0.5)*60;
    if (Math.abs(x)<12 && Math.abs(z)<8) continue;
    if (x > -30 && x < -5 && z > 5 && z < 15) continue;
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.12,0.35,4), gM);
    t.position.set(x, 0.17, z); t.rotation.y = Math.random()*Math.PI; scene.add(t);
  }
  for (let i=0;i<45;i++) {
    const x = (Math.random()-0.5)*60, z = (Math.random()-0.5)*60;
    if (Math.abs(x)<12 && Math.abs(z)<8) continue;
    if (x > -30 && x < -5 && z > 5 && z < 15) continue;
    const col = colors[Math.floor(Math.random()*colors.length)];
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.3,4), gM);
    stem.position.set(x, 0.15, z); scene.add(stem);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.1,6,6),
      new THREE.MeshStandardMaterial({ color:col, emissive:col, emissiveIntensity:0.25 }));
    bl.position.set(x, 0.32, z); scene.add(bl);
  }
}

function updatePlotMesh(g) {
  const { cropGroup, state, lockBox } = g.userData;
  while (cropGroup.children.length) cropGroup.remove(cropGroup.children[0]);
  if (lockBox) lockBox.visible = state.locked;
  if (!state.crop || state.locked) return;
  const crop = CROPS[state.crop];
  const prog = Math.min(1, state.days / crop.days);
  const sc = 0.4 + prog*1.1;
  const sMat = new THREE.MeshStandardMaterial({ color:crop.sproutColor, roughness:0.85 });
  const hMat = new THREE.MeshStandardMaterial({ color:crop.color, roughness:0.7 });
  for (const dx of [-0.6,0.6]) for (const dz of [-0.6,0.6]) {
    const plant = new THREE.Group(); plant.position.set(dx, 0, dz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.06,0.65*sc,6), sMat);
    stem.position.y = 0.32*sc; stem.castShadow = true; plant.add(stem);
    if (prog >= 0.65) {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19*sc,8,8), hMat);
      if (crop.headScale) head.scale.set(...crop.headScale);
      head.position.y = 0.62*sc; head.castShadow = true; plant.add(head);
    } else {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16*sc,6,6), sMat);
      leaf.position.y = 0.6*sc; plant.add(leaf);
    }
    cropGroup.add(plant);
  }
}

function spawnParticles(pos, color, count=8) {
  for (let i=0;i<count;i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.13,0.13,0.13),
      new THREE.MeshBasicMaterial({ color }));
    m.position.copy(pos);
    m.userData.vel = new THREE.Vector3((Math.random()-0.5)*5, Math.random()*5+2, (Math.random()-0.5)*5);
    m.userData.life = 1;
    scene.add(m); particles.push(m);
  }
}

function createSilhouette() {
  const g = new THREE.Group();
  const fwd = new THREE.Vector3(Math.sin(playerAngle), 0, Math.cos(playerAngle));
  g.position.copy(player.position).addScaledVector(fwd, 3.2); g.position.y = 0;
  const mat = new THREE.MeshStandardMaterial({ color:0x050008, emissive:0x1a0030, emissiveIntensity:0.8, transparent:true, opacity:0, roughness:1 });
  const eyeM = new THREE.MeshBasicMaterial({ color:0xff0044, transparent:true, opacity:0 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.65,1.7,12), mat); torso.position.y = 1.7; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36,16,16), mat); head.position.y = 2.85; head.scale.set(1,1.15,0.95); g.add(head);
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.055,10,10), eyeM); eL.position.set(-0.13,2.9,0.32); g.add(eL);
  const eR = new THREE.Mesh(new THREE.SphereGeometry(0.055,10,10), eyeM); eR.position.set(0.13,2.9,0.32); g.add(eR);
  const armGeo = new THREE.CylinderGeometry(0.1,0.16,1.5,10);
  const aL = new THREE.Mesh(armGeo, mat); aL.position.set(-0.72,1.65,0.05); aL.rotation.z = 0.22; g.add(aL);
  const aR = new THREE.Mesh(armGeo, mat); aR.position.set(0.72,1.65,0.05); aR.rotation.z = -0.22; g.add(aR);
  const base = new THREE.Mesh(new THREE.ConeGeometry(0.85,1.2,10), mat); base.position.y = 0.6; g.add(base);
  g.userData = { mat, eyeM };
  return g;
}

function triggerSilhouette() {
  if (silhouetteActive) return;
  silhouette = createSilhouette();
  scene.add(silhouette);
  silhouetteActive = true; silhouetteTimer = 0;
  document.getElementById('shadow-bubble').style.display = 'block';
  log('🌑 В воздухе повеяло холодом...');
}

function updateShadowBubblePos() {
  const b = document.getElementById('shadow-bubble');
  if (!silhouette || !b) { if (b) b.style.display = 'none'; return; }
  const v = silhouette.position.clone(); v.y = 3.9; v.project(camera);
  if (v.z > 1) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  b.style.left = ((v.x*0.5+0.5)*innerWidth) + 'px';
  b.style.top  = ((-v.y*0.5+0.5)*innerHeight) + 'px';
}

function updateSilhouette(dt) {
  if (!silhouetteActive || !silhouette) return;
  silhouetteTimer += dt;
  let target = 0;
  if (silhouetteTimer < 2) target = silhouetteTimer/2;
  else if (silhouetteTimer < 15) target = 1;
  else if (silhouetteTimer < 17) target = 1 - (silhouetteTimer-15)/2;
  silhouette.userData.mat.opacity = target*0.92;
  silhouette.userData.eyeM.opacity = target;
  silhouette.position.y = Math.sin(performance.now()*0.002)*0.08;
  const dx = player.position.x - silhouette.position.x;
  const dz = player.position.z - silhouette.position.z;
  silhouette.rotation.y = Math.atan2(dx, dz);
  updateShadowBubblePos();
  if (silhouetteTimer >= 17) {
    scene.remove(silhouette);
    silhouette.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    silhouette = null; silhouetteActive = false; silhouetteTimer = 0; idleTime = 0;
    document.getElementById('shadow-bubble').style.display = 'none';
  }
}

const keys = {};
let joystickVec = { x:0, y:0 };
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'e') tryInteract();
  if (e.key.toLowerCase() === 'i') togglePanel('inv-panel');
  if (e.key === 'Escape') closeAllPanels();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

const joystickEl = document.getElementById('joystick');
const knobEl = document.getElementById('joystick-knob');
let joyActive = false, joyStart = { x:0, y:0 };
joystickEl.addEventListener('touchstart', e => {
  e.preventDefault(); joyActive = true;
  const r = joystickEl.getBoundingClientRect();
  joyStart = { x: r.left + r.width/2, y: r.top + r.height/2 };
  moveKnob(e.touches[0]);
}, { passive:false });
joystickEl.addEventListener('touchmove', e => { e.preventDefault(); if (joyActive) moveKnob(e.touches[0]); }, { passive:false });
joystickEl.addEventListener('touchend', e => {
  e.preventDefault(); joyActive = false; joystickVec = { x:0, y:0 };
  knobEl.style.transform = 'translate(-50%,-50%)';
}, { passive:false });
function moveKnob(t) {
  const r = joystickEl.getBoundingClientRect();
  const maxR = r.width/2 - 25;
  let dx = t.clientX - joyStart.x, dy = t.clientY - joyStart.y;
  const d = Math.hypot(dx, dy);
  if (d > maxR) { dx = dx/d*maxR; dy = dy/d*maxR; }
  knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joystickVec = { x: dx/maxR, y: dy/maxR };
}
document.getElementById('interact-btn').addEventListener('click', tryInteract);

function isValidInteriorPosition(x, z) {
  if (x < 490.6 || x > 509.4) return false;
  if (z < 490.6 || z > 519.4) return false;
  const inDoorway = z > 502 && z < 506;
  if (!inDoorway && x > 499.4 && x < 500.6) return false;
  if (!S.tools.oven && inDoorway && x > 499.4) return false;
  return true;
}

function updatePlayer(dt) {
  if (!gameStarted) return;
  let mx = 0, mz = 0, moving = false;
  if (!anyPanelOpen()) {
    if (keys['w'] || keys['arrowup']) mz -= 1;
    if (keys['s'] || keys['arrowdown']) mz += 1;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;
    mx += joystickVec.x; mz += joystickVec.y;
    const len = Math.hypot(mx, mz);
    if (len > 0.1) {
      moving = true;
      const mag = Math.min(1, len);
      const nx = mx/len, nz = mz/len;
      const speed = 6*dt;
      const newX = player.position.x + nx*mag*speed;
      const newZ = player.position.z + nz*mag*speed;
      if (!inHouse) {
        if (newX > -28 && newX < 28) player.position.x = newX;
        if (newZ > -28 && newZ < 28) player.position.z = newZ;
      } else {
        if (isValidInteriorPosition(newX, newZ)) { player.position.x = newX; player.position.z = newZ; }
        else if (isValidInteriorPosition(newX, player.position.z)) player.position.x = newX;
        else if (isValidInteriorPosition(player.position.x, newZ)) player.position.z = newZ;
      }
      const targetA = Math.atan2(nx, nz);
      let diff = targetA - playerAngle;
      while (diff > Math.PI) diff -= Math.PI*2;
      while (diff < -Math.PI) diff += Math.PI*2;
      playerAngle += diff*Math.min(1, dt*12);
      player.rotation.y = playerAngle;
      walkPhase += dt*10;
    }
  }

  if (moving) {
    idleTime = 0;
    if (silhouetteActive && silhouetteTimer > 2 && silhouetteTimer < 15) silhouetteTimer = 15;
  } else if (!anyPanelOpen() && !inHouse) {
    idleTime += dt;
    if (!silhouetteActive && idleTime >= IDLE_THRESHOLD) triggerSilhouette();
  }

  const swing = moving ? Math.sin(walkPhase)*0.6 : 0;
  playerParts.legL.rotation.x = swing; playerParts.legR.rotation.x = -swing;
  playerParts.armL.rotation.x = -swing; playerParts.armR.rotation.x = swing;
  if (moving) {
    player.position.y = Math.abs(Math.sin(walkPhase))*0.06;
    playerParts.armL.rotation.z = 0; playerParts.armR.rotation.z = 0;
  } else {
    idleBreathTime += dt;
    player.position.y = Math.sin(idleBreathTime*1.8)*0.018;
    playerParts.armL.rotation.z = Math.sin(idleBreathTime*1.5)*0.03;
    playerParts.armR.rotation.z = -Math.sin(idleBreathTime*1.5)*0.03;
  }
  const camTarget = new THREE.Vector3(player.position.x, player.position.y+10, player.position.z+12);
  camera.position.lerp(camTarget, Math.min(1, dt*4));
  camera.lookAt(player.position.x, player.position.y+1.5, player.position.z);
}

let currentInteract = null;
function findNearestInteractable() {
  let best = null, bestD = Infinity;
  for (const it of interactables) {
    if (it.type === 'kitchen-door' && S.tools.oven) continue;
    if ((it.type === 'oven' || it.type === 'salad') && !S.tools.oven) continue;
    const p = it.object.position;
    if (!p) continue;
    const d = player.position.distanceTo(p);
    if (d < it.radius && d < bestD) { best = it; bestD = d; }
  }
  return best;
}

function getPromptText(it) {
  if (!it) return '';
  if (it.type === 'plot') {
    const st = it.data;
    if (st.locked) return `Расчистить грядку (${PLOT_PRICE} 💰)`;
    if (!st.crop) {
      const seeds = Object.keys(CROPS).filter(k => (S.inv[CROPS[k].seed]||0) > 0);
      return seeds.length ? 'Посадить' : 'Нет семян — купи в магазине';
    }
    const c = CROPS[st.crop];
    if (st.days >= c.days) return `Собрать ${c.emoji} ${c.name}`;
    return `${c.emoji} ${c.name} — ещё ${c.days - st.days} дн.`;
  }
  if (it.type === 'tree') return 'Рубить дерево (+1 🪵)';
  if (it.type === 'rock') return 'Добыть камень (+1 🪨)';
  if (it.type === 'bush') return it.data.picked ? 'Куст пуст' : 'Собрать ягоды (+2 🫐)';
  if (it.type === 'shop') return 'Торговать';
  if (it.type === 'house-enter') return '🏠 Войти в дом';
  if (it.type === 'house-exit') return '🚪 Выйти из дома';
  if (it.type === 'kitchen-door') return `Построить печь (20 🪨)`;
  if (it.type === 'oven') return '🔥 Выпечка';
  if (it.type === 'salad') return '🥗 Готовить салаты';
  if (it.type === 'bed') return '🛏️ Спать (следующий день)';
  return '';
}

function updatePrompt() {
  currentInteract = findNearestInteractable();
  const p = document.getElementById('prompt'), t = document.getElementById('prompt-text');
  if (currentInteract) {
    const txt = getPromptText(currentInteract);
    if (txt) { p.classList.add('show'); t.textContent = txt; }
    else p.classList.remove('show');
  } else p.classList.remove('show');
}

function tryInteract() {
  if (!currentInteract || !gameStarted || anyPanelOpen()) return;
  const it = currentInteract;
  if (it.type === 'plot') interactPlot(it);
  else if (it.type === 'tree') chopTree(it);
  else if (it.type === 'rock') mineRock(it);
  else if (it.type === 'bush') pickBush(it);
  else if (it.type === 'shop') openShop();
  else if (it.type === 'house-enter') enterHouse();
  else if (it.type === 'house-exit') exitHouse();
  else if (it.type === 'kitchen-door') buildOven();
  else if (it.type === 'oven') openOvenPanel();
  else if (it.type === 'salad') openSaladPanel();
  else if (it.type === 'bed') sleepInBed();
}

function enterHouse() {
  if (inHouse) return;
  outsidePosition.copy(player.position);
  player.position.set(495, 0, 508);
  playerAngle = Math.PI;
  player.rotation.y = playerAngle;
  inHouse = true;
  camera.position.set(495, 10, 520);
  closeAllPanels();
  log('🏠 Вы вошли в дом');
}

function exitHouse() {
  if (!inHouse) return;
  player.position.copy(outsidePosition);
  if (player.position.z < -4) player.position.z = -5;
  playerAngle = 0;
  player.rotation.y = 0;
  inHouse = false;
  camera.position.set(player.position.x, 10, player.position.z + 12);
  closeAllPanels();
  log('🚪 Вы вышли из дома');
}

function sleepInBed() {
  const fade = document.getElementById('fade');
  fade.classList.add('on');
  closeAllPanels();
  setTimeout(() => {
    advanceDay();
    fade.classList.remove('on');
  }, 800);
}

function buildOven() {
  if (S.tools.oven) return;
  if ((S.inv.stone || 0) < 20) { log(`🪨 Нужно 20 камня (есть ${S.inv.stone || 0})`); return; }
  S.inv.stone -= 20;
  S.tools.oven = true;
  if (ovenMesh3D) ovenMesh3D.visible = true;
  if (kitchenBarrier) kitchenBarrier.visible = false;
  spawnParticles(new THREE.Vector3(506, 1, 495), 0x8a8a7a, 12);
  log('🔥 Печь построена! Кухня открыта.');
  updateHUD();
}

function interactPlot(it) {
  const st = it.data, g = it.plotGroup;
  if (st.locked) {
    if (S.gold < PLOT_PRICE) { log('💰 Не хватает золота'); return; }
    S.gold -= PLOT_PRICE; st.locked = false;
    log(`🌱 Грядка расчищена! −${PLOT_PRICE} 💰`);
    updatePlotMesh(g); updateHUD();
    return;
  }
  if (!st.crop) { showPlantPanel(g); return; }
  const crop = CROPS[st.crop];
  if (st.days >= crop.days) {
    if (S.energy < 1) { log('😴 Сил не осталось'); return; }
    S.inv[crop.out[0]] = (S.inv[crop.out[0]]||0) + crop.out[1];
    st.crop = null; st.days = 0; S.energy--;
    log(`🧺 Собрано: ${NAMES[crop.out[0]]} ×${crop.out[1]}`);
    updatePlotMesh(g); updateHUD();
    spawnParticles(new THREE.Vector3(g.position.x, 0.5, g.position.z), crop.color, 8);
  } else log(`🌱 Ещё растёт: ${crop.days - st.days} дн.`);
}

function showPlantPanel(g) {
  const c = document.getElementById('plant-content');
  const seeds = Object.keys(CROPS).filter(k => (S.inv[CROPS[k].seed]||0) > 0);
  c.innerHTML = seeds.length ? seeds.map(k => {
    const cr = CROPS[k];
    return `<div class="shop-row"><span>${cr.emoji} ${cr.name} <small style="color:#9fb0a0">(×${S.inv[cr.seed]})</small></span><button onclick="plantSeed('${k}', ${g.userData.idx})">Посадить</button></div>`;
  }).join('') : '<p style="text-align:center;color:#9fb0a0;">Нет семян. Купи в магазине.</p>';
  document.getElementById('plant-panel').classList.add('show');
}

function plantSeed(cropKey, idx) {
  const g = plots[idx]; const st = g.userData.state;
  const crop = CROPS[cropKey];
  if ((S.inv[crop.seed]||0) < 1) return;
  S.inv[crop.seed]--; st.crop = cropKey; st.days = 0;
  log(`🌱 Посажено: ${crop.name}`);
  updatePlotMesh(g); updateHUD();
  spawnParticles(new THREE.Vector3(g.position.x, 0.4, g.position.z), 0x8a6a20, 6);
  closePanel('plant-panel');
}

function chopTree(it) {
  if (S.energy < 1) { log('😴 Сил не осталось'); return; }
  S.energy--; const amt = S.tools.axe ? 2 : 1;
  S.inv.wood += amt; it.group.userData.shake = 0.35;
  spawnParticles(new THREE.Vector3(it.object.position.x, 1.5, it.object.position.z), 0x8a5a2a, 7);
  log(`🪵 +${amt} древесина`); updateHUD();
}

function mineRock(it) {
  if (S.energy < 1) { log('😴 Сил не осталось'); return; }
  S.energy--; const amt = S.tools.pickaxe ? 2 : 1;
  S.inv.stone += amt; it.group.userData.shake = 0.35;
  spawnParticles(new THREE.Vector3(it.object.position.x, 0.8, it.object.position.z), 0x9a9a9a, 7);
  log(`🪨 +${amt} камень`); updateHUD();
}

function pickBush(it) {
  if (it.data.picked) { log('🫐 Куст пуст'); return; }
  if (S.energy < 1) { log('😴 Сил не осталось'); return; }
  S.energy--; const amt = S.tools.basket ? 3 : 2;
  S.inv.berries = (S.inv.berries||0) + amt; it.data.picked = true;
  it.data.berryGroup.visible = false;
  spawnParticles(new THREE.Vector3(it.object.position.x, 0.7, it.object.position.z), 0x6a1a8a, 6);
  log(`🫐 +${amt} ягоды`); updateHUD();
}

function openOvenPanel() { renderOven(); document.getElementById('oven-panel').classList.add('show'); }
function renderOven() {
  const c = document.getElementById('oven-content');
  let h = '<p style="color:#9fb0a0;font-size:12px;margin-bottom:8px;">Каждое блюдо стоит 1 ⚡.</p>';
  for (const id in BAKE_RECIPES) {
    const r = BAKE_RECIPES[id];
    const costStr = Object.keys(r.cost).map(k => `${EMO[k]}${r.cost[k]}`).join(' ');
    let ok = S.energy >= r.energy;
    for (const k in r.cost) if ((S.inv[k]||0) < r.cost[k]) ok = false;
    h += `<div class="shop-row"><span>${r.emoji} ${r.name}<br><small style="color:#9fb0a0">${costStr} · +${FOOD[r.out]} сытости</small></span><button onclick="bake('${id}')" ${ok?'':'disabled'}>Испечь</button></div>`;
  }
  c.innerHTML = h;
}

function bake(id) {
  const r = BAKE_RECIPES[id]; if (!r) return;
  if (S.energy < r.energy) { log('😴 Сил не осталось'); return; }
  for (const k in r.cost) if ((S.inv[k]||0) < r.cost[k]) return;
  for (const k in r.cost) S.inv[k] -= r.cost[k];
  S.inv[r.out] = (S.inv[r.out]||0) + 1; S.energy -= r.energy;
  log(`🍽️ Испечено: ${r.name}`); updateHUD(); renderOven();
}

function openSaladPanel() { renderSalad(); document.getElementById('salad-panel').classList.add('show'); }
function renderSalad() {
  const c = document.getElementById('salad-content');
  let h = '<p style="color:#9fb0a0;font-size:12px;margin-bottom:8px;">Каждый салат стоит 1 ⚡.</p>';
  for (const id in SALAD_RECIPES) {
    const r = SALAD_RECIPES[id];
    const costStr = Object.keys(r.cost).map(k => `${EMO[k]}${r.cost[k]}`).join(' ');
    let ok = S.energy >= r.energy;
    for (const k in r.cost) if ((S.inv[k]||0) < r.cost[k]) ok = false;
    h += `<div class="shop-row"><span>${r.emoji} ${r.name}<br><small style="color:#9fb0a0">${costStr} · +${FOOD[r.out]} сытости</small></span><button onclick="makeSalad('${id}')" ${ok?'':'disabled'}>Готовить</button></div>`;
  }
  c.innerHTML = h;
}

function makeSalad(id) {
  const r = SALAD_RECIPES[id]; if (!r) return;
  if (S.energy < r.energy) { log('😴 Сил не осталось'); return; }
  for (const k in r.cost) if ((S.inv[k]||0) < r.cost[k]) return;
  for (const k in r.cost) S.inv[k] -= r.cost[k];
  S.inv[r.out] = (S.inv[r.out]||0) + 1; S.energy -= r.energy;
  log(`🥗 Готово: ${r.name}`); updateHUD(); renderSalad();
}

function openShop() { renderShop(); document.getElementById('shop-panel').classList.add('show'); }

function renderShop() {
  const c = document.getElementById('shop-content');
  let h = '<h3>Купить семена</h3>';
  let anySeeds = false;
  
  for (const k of Object.keys(S.shopStock)) {
    const stock = S.shopStock[k];
    if (stock <= 0) continue;
    const p = S.prices[k]?.buy; if (!p) continue;
    
    anySeeds = true;
    let btns = '';
    for (let i = 1; i <= 5; i++) {
      if (stock >= i && S.gold >= p * i) {
        btns += `<button onclick="buyItem('${k}', ${i})" style="margin-left:2px; padding:4px 6px;">${i}</button>`;
      }
    }
    
    h += `<div class="shop-row">
      <span>${EMO[k]} ${NAMES[k]}<br><small style="color:#9fb0a0">В наличии: ${stock}</small></span>
      <span class="price">${p} 💰</span>
      <div style="min-width:100px; text-align:right;">${btns || '<small style="color:#d9534f">Нет 💰</small>'}</div>
    </div>`;
  }
  
  if (!anySeeds) h += '<p style="color:#9fb0a0;font-size:12px;">Семена на сегодня распроданы. Ждите следующий день!</p>';
  
  h += '<h3>Продать</h3>'; let any = false;
  for (const k in S.inv) if (S.inv[k] > 0 && S.prices[k]?.sell) {
    any = true;
    h += `<div class="shop-row"><span>${EMO[k]} ${NAMES[k]} <small style="color:#9fb0a0">×${S.inv[k]}</small></span><span class="price">${S.prices[k].sell} 💰</span><button class="ghost" onclick="sellItem('${k}')">Продать</button></div>`;
  }
  if (!any) h += '<p style="color:#9fb0a0;font-size:12px;">Нечего продавать</p>';
  c.innerHTML = h;
}

function buyItem(k, qty = 1) {
  const p = S.prices[k]?.buy;
  if (!p || S.gold < p * qty || S.shopStock[k] < qty) return;
  S.gold -= p * qty;
  S.inv[k] = (S.inv[k] || 0) + qty;
  S.shopStock[k] -= qty;
  log(`🛒 ${NAMES[k]} ×${qty} за ${p * qty} 💰`);
  updateHUD(); renderShop();
}

function sellItem(k) {
  if ((S.inv[k]||0) < 1) return;
  const p = S.prices[k]?.sell; if (!p) return;
  S.inv[k]--; S.gold += p;
  log(`💰 ${NAMES[k]} за ${p} 💰`); updateHUD(); renderShop(); checkWin();
}

function renderInventory() {
  const c = document.getElementById('inv-content');
  let h = '<h3 style="margin-top:0;">Предметы</h3>', any = false;
  for (const k in S.inv) if (S.inv[k] > 0) {
    any = true;
    const eat = FOOD[k] ? `<button onclick="eatItem('${k}')">Съесть +${FOOD[k]}</button>` : '';
    h += `<div class="inv-item"><span>${EMO[k]||''} ${NAMES[k]}</span><span><b>×${S.inv[k]}</b> ${eat}</span></div>`;
  }
  if (!any) h += '<p style="color:#9fb0a0;text-align:center;">Пусто</p>';
  const owned = TOOLS_CRAFT.filter(t => S.tools[t.id]);
  if (owned.length) {
    h += '<h3>Инструменты</h3>';
    for (const t of owned) h += `<div class="inv-item"><span>${t.emoji} ${t.name}</span><span style="color:#8fbf6a;font-weight:700;">✔</span></div>`;
  }
  h += '<h3>🔨 Крафт</h3>';
  const cr = TOOLS_CRAFT.filter(t => !S.tools[t.id]);
  if (!cr.length) h += '<p style="color:#8fbf6a;font-size:12px;text-align:center;">Все инструменты созданы ✔</p>';
  else for (const t of cr) {
    const costStr = Object.keys(t.cost).map(k => `${EMO[k]}${t.cost[k]}`).join(' ');
    let ok = true;
    for (const k in t.cost) if ((S.inv[k]||0) < t.cost[k]) ok = false;
    h += `<div class="inv-item"><span>${t.emoji} ${t.name}<br><small style="color:#9fb0a0">${t.desc}</small></span><span style="text-align:right;">${costStr}<br><button onclick="craftTool('${t.id}')" ${ok?'':'disabled'} style="margin-top:4px;">Создать</button></span></div>`;
  }
  c.innerHTML = h;
}

function craftTool(id) {
  const t = TOOLS_CRAFT.find(x => x.id === id);
  if (!t || S.tools[t.id]) return;
  for (const k in t.cost) if ((S.inv[k]||0) < t.cost[k]) return;
  for (const k in t.cost) S.inv[k] -= t.cost[k];
  S.tools[t.id] = true;
  log(`🔨 Создано: ${t.name}`); updateHUD(); renderInventory();
}

function eatItem(k) {
  if (!FOOD[k] || (S.inv[k]||0) < 1) return;
  S.inv[k]--; S.hunger = Math.min(100, S.hunger + FOOD[k]);
  log(`🍽️ ${NAMES[k]} (+${FOOD[k]} сытости)`); updateHUD(); renderInventory();
}

function advanceDay() {
  for (const g of plots) {
    const st = g.userData.state;
    if (st.crop && !st.locked) { st.days++; updatePlotMesh(g); }
  }
  for (const it of interactables) if (it.type === 'bush') {
    it.data.picked = false; it.data.berryGroup.visible = true;
  }
  S.day++;
  S.hunger -= 12 + Math.floor(S.day/5)*2;
  if (S.hunger <= 0) { S.hunger = 0; S.hp -= 15; log('😖 Голод -15 HP'); }
  if (S.hp <= 0) { S.hp = 0; S.over = true; showGameOver(false); return; }
  S.energy = S.maxEnergy;
  rollPrices();
  rollShopStock();
  const a = (S.day % 30)/30*Math.PI;
  sun.position.set(Math.cos(a)*25, 20+Math.sin(a)*15, Math.sin(a)*15);
  log(`🌄 День ${S.day}. Ассортимент магазина обновлен!`);
  updateHUD();
}

function updateHUD() {
  document.getElementById('ui-day').textContent = S.day;
  document.getElementById('ui-energy').textContent = S.energy;
  document.getElementById('ui-hp').textContent = S.hp;
  document.getElementById('ui-hunger').textContent = S.hunger;
  document.getElementById('ui-gold').textContent = S.gold;
  if (document.getElementById('shop-panel').classList.contains('show')) renderShop();
  if (document.getElementById('inv-panel').classList.contains('show')) renderInventory();
  if (document.getElementById('oven-panel').classList.contains('show')) renderOven();
  if (document.getElementById('salad-panel').classList.contains('show')) renderSalad();
}

function log(msg) {
  const l = document.getElementById('log');
  const item = document.createElement('div');
  item.className = 'log-item'; item.textContent = msg;
  l.prepend(item);
  while (l.children.length > 5) l.lastChild.remove();
  setTimeout(() => { item.style.transition = 'opacity 0.5s'; item.style.opacity = '0'; setTimeout(() => item.remove(), 500); }, 4000);
}

function togglePanel(id) {
  const el = document.getElementById(id);
  if (el.classList.contains('show')) { el.classList.remove('show'); return; }
  closeAllPanels();
  if (id === 'inv-panel') renderInventory();
  el.classList.add('show');
}
function closePanel(id) { document.getElementById(id).classList.remove('show'); }
function closeAllPanels() { document.querySelectorAll('.panel').forEach(p => p.classList.remove('show')); }
function anyPanelOpen() { return Array.from(document.querySelectorAll('.panel')).some(p => p.classList.contains('show')); }

function checkWin() { if (S.gold >= GOAL && !S.won) { S.won = true; showGameOver(true); } }

function showGameOver(won) {
  closeAllPanels();
  const t = document.getElementById('go-title'), x = document.getElementById('go-text');
  t.textContent = won ? '🏆 Победа!' : '💀 Хутор опустел';
  t.style.color = won ? '#e8c05a' : '#d9534f';
  x.innerHTML = won
    ? `Вы накопили <b>${S.gold} 💰</b> за <b>${S.day}</b> дней!`
    : `Вы продержались <b>${S.day}</b> дней и накопили <b>${S.gold} 💰</b>.`;
  document.getElementById('gameover').classList.add('show');
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, clock.getDelta());
  if (gameStarted) {
    updatePlayer(dt);
    updatePrompt();
    updateSilhouette(dt);
    
    for (const it of interactables) {
      if (it.group?.userData.shake > 0) {
        it.group.userData.shake -= dt;
        const s = Math.max(0, it.group.userData.shake);
        it.group.rotation.z = Math.sin(s*45)*s*0.35;
      } else if (it.group) it.group.rotation.z = 0;
    }
    for (let i = particles.length-1; i >= 0; i--) {
      const p = particles[i];
      p.userData.life -= dt*1.8;
      if (p.userData.life <= 0) {
        scene.remove(p); p.geometry.dispose(); p.material.dispose();
        particles.splice(i, 1); continue;
      }
      p.userData.vel.y -= 10*dt;
      p.position.addScaledVector(p.userData.vel, dt);
      if (p.position.y < 0.05) {
        p.position.y = 0.05;
        p.userData.vel.y *= -0.35;
        p.userData.vel.x *= 0.8; p.userData.vel.z *= 0.8;
      }
      p.scale.setScalar(Math.max(0.01, p.userData.life));
    }
  }
  renderer.render(scene, camera);
}

function startGame() {
  if (gameStarted) return;
  newGame(); initScene();
  document.getElementById('start-screen').style.display = 'none';
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.getElementById('joystick').style.display = 'block';
    document.getElementById('interact-btn').style.display = 'block';
  }
  for (const g of plots) updatePlotMesh(g);
  updateHUD(); gameStarted = true;
  log('🌅 День 1. Добро пожаловать!');
  log('💡 Ассортимент магазина меняется каждый день.');
  animate();
                                                  }
