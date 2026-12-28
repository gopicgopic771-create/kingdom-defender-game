import * as THREE from 'three';
import { EnemyType, TowerType } from './constants';
import { ProceduralTextureSet } from './textures';

export interface SharedMaterials {
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  roofBlue: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  crystalMagic: THREE.MeshPhysicalMaterial;
  crystalIce: THREE.MeshPhysicalMaterial;
  flame: THREE.MeshBasicMaterial;
  bannerP1: THREE.MeshStandardMaterial;
  bannerP2: THREE.MeshStandardMaterial;
  portalCore: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextureSet): SharedMaterials {
  const stone = new THREE.MeshStandardMaterial({
    map: tex.stoneMap,
    bumpMap: tex.stoneBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.05,
    color: 0xe6dfd0,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    map: tex.stoneMap,
    bumpMap: tex.stoneBump,
    bumpScale: 0.1,
    roughness: 0.9,
    metalness: 0.08,
    color: 0x767a84,
  });
  const roofBlue = new THREE.MeshStandardMaterial({
    map: tex.roofMap,
    roughness: 0.56,
    metalness: 0.15,
    color: 0x3b6ca8,
  });
  const roofRed = new THREE.MeshStandardMaterial({
    map: tex.roofMap,
    roughness: 0.56,
    metalness: 0.14,
    color: 0x8f3434,
  });
  const wood = new THREE.MeshStandardMaterial({
    map: tex.woodMap,
    roughness: 0.82,
    metalness: 0.02,
    color: 0x9b6b43,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x303640,
    roughness: 0.34,
    metalness: 0.85,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe4b550,
    roughness: 0.22,
    metalness: 0.92,
  });
  const crystalMagic = new THREE.MeshPhysicalMaterial({
    color: 0xa875ff,
    emissive: 0x6c2de8,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const crystalIce = new THREE.MeshPhysicalMaterial({
    color: 0x8ae6ff,
    emissive: 0x2698c9,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const flame = new THREE.MeshBasicMaterial({
    color: 0xffaa38,
  });
  const bannerP1 = new THREE.MeshStandardMaterial({
    color: 0xdfb154,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const bannerP2 = new THREE.MeshStandardMaterial({
    color: 0x4ca6e8,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.MeshBasicMaterial({
    color: 0x8c3cf2,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const contactShadow = new THREE.MeshBasicMaterial({
    map: tex.shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });

  return {
    stone,
    stoneDark,
    roofBlue,
    roofRed,
    wood,
    iron,
    gold,
    crystalMagic,
    crystalIce,
    flame,
    bannerP1,
    bannerP2,
    portalCore,
    contactShadow,
    dispose: () => {
      [
        stone,
        stoneDark,
        roofBlue,
        roofRed,
        wood,
        iron,
        gold,
        crystalMagic,
        crystalIce,
        flame,
        bannerP1,
        bannerP2,
        portalCore,
        contactShadow,
      ].forEach((m) => m.dispose());
    },
  };
}

export interface CastleRig {
  group: THREE.Group;
  banners: THREE.Mesh[];
  flames: THREE.Mesh[];
  gateFlash: THREE.MeshBasicMaterial;
}

export function buildMedievalCastle(mat: SharedMaterials): CastleRig {
  const group = new THREE.Group();
  const banners: THREE.Mesh[] = [];
  const flames: THREE.Mesh[] = [];

  // Raised stone terrace plinth grounded at y=0
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.8, 10.6), mat.stoneDark);
  plinth.position.set(0.6, 0.4, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Outer curtain walls
  const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 0.9), mat.stone);
  wallNorth.position.set(0.5, 2.45, -4.1);
  wallNorth.castShadow = true;
  wallNorth.receiveShadow = true;
  group.add(wallNorth);

  const wallSouth = wallNorth.clone();
  wallSouth.position.z = 4.1;
  group.add(wallSouth);

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.6, 8.8), mat.stone);
  wallBack.position.set(3.8, 2.6, 0);
  wallBack.castShadow = true;
  wallBack.receiveShadow = true;
  group.add(wallBack);

  const wallFrontL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.3, 2.9), mat.stone);
  wallFrontL.position.set(-2.9, 2.45, -2.8);
  wallFrontL.castShadow = true;
  wallFrontL.receiveShadow = true;
  group.add(wallFrontL);

  const wallFrontR = wallFrontL.clone();
  wallFrontR.position.z = 2.8;
  group.add(wallFrontR);

  // Crenellations along curtain walls
  const merlonGeo = new THREE.BoxGeometry(0.55, 0.58, 0.55);
  for (let i = -2; i <= 3; i++) {
    const m1 = new THREE.Mesh(merlonGeo, mat.stone);
    m1.position.set(i * 1.1, 4.35, -4.1);
    m1.castShadow = true;
    group.add(m1);
    const m2 = m1.clone();
    m2.position.z = 4.1;
    group.add(m2);
  }

  // Gatehouse arch facing the winding road (-X)
  const gateTowerL = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.16, 4.8, 12), mat.stone);
  gateTowerL.position.set(-3.1, 3.2, -1.9);
  gateTowerL.castShadow = true;
  gateTowerL.receiveShadow = true;
  group.add(gateTowerL);

  const gateTowerR = gateTowerL.clone();
  gateTowerR.position.z = 1.9;
  group.add(gateTowerR);

  const gateRoofGeo = new THREE.ConeGeometry(1.38, 2.4, 12);
  for (const zPos of [-1.9, 1.9]) {
    const roof = new THREE.Mesh(gateRoofGeo, mat.roofBlue);
    roof.position.set(-3.1, 6.8, zPos);
    roof.castShadow = true;
    group.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mat.gold);
    finial.position.set(-3.1, 8.05, zPos);
    group.add(finial);
  }

  const gateBridge = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 2.6), mat.stone);
  gateBridge.position.set(-3.05, 3.7, 0);
  gateBridge.castShadow = true;
  group.add(gateBridge);

  // Dark portcullis opening with warm inner glow
  const gateFlash = new THREE.MeshBasicMaterial({ color: 0x3b2316 });
  const gateInner = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.35, 1.85), gateFlash);
  gateInner.position.set(-2.95, 1.95, 0);
  group.add(gateInner);

  const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6);
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(barGeo, mat.iron);
    bar.position.set(-3.15, 1.95, i * 0.34);
    group.add(bar);
  }

  // Timber drawbridge spanning across moat toward -X
  const drawbridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 2.6), mat.wood);
  drawbridge.position.set(-4.1, 0.32, 0);
  drawbridge.receiveShadow = true;
  drawbridge.castShadow = true;
  group.add(drawbridge);

  for (const zSide of [-1.2, 1.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.25, 0.14), mat.wood);
    rail.position.set(-4.1, 0.72, zSide);
    rail.castShadow = true;
    group.add(rail);
  }

  // Braziers flanking gatehouse
  const brazierGeo = new THREE.CylinderGeometry(0.3, 0.18, 0.55, 8);
  const flameGeo = new THREE.ConeGeometry(0.22, 0.52, 7);
  for (const zPos of [-1.85, 1.85]) {
    const bowl = new THREE.Mesh(brazierGeo, mat.iron);
    bowl.position.set(-4.2, 0.95, zPos);
    bowl.castShadow = true;
    group.add(bowl);
    const fl = new THREE.Mesh(flameGeo, mat.flame);
    fl.position.set(-4.2, 1.4, zPos);
    group.add(fl);
    flames.push(fl);
  }

  // Four corner fortress towers
  const cornerCoords: Array<[number, number, number]> = [
    [3.6, -4.1, 6.2],
    [3.6, 4.1, 6.2],
    [-2.7, -4.2, 5.2],
    [-2.7, 4.2, 5.2],
  ];
  for (const [cx, cz, ch] of cornerCoords) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, ch, 12), mat.stone);
    tower.position.set(cx, ch * 0.5 + 0.6, cz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.22, 0.55, 12), mat.stoneDark);
    collar.position.set(cx, ch + 0.6, cz);
    collar.castShadow = true;
    group.add(collar);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.56, 2.7, 12), mat.roofBlue);
    cone.position.set(cx, ch + 2.22, cz);
    cone.castShadow = true;
    group.add(cone);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mat.gold);
    tip.position.set(cx, ch + 3.65, cz);
    group.add(tip);
  }

  // Grand central royal keep
  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7.6, 4.6), mat.stone);
  keepBase.position.set(1.2, 4.4, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  group.add(keepBase);

  const keepTrim = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.55, 4.95), mat.stoneDark);
  keepTrim.position.set(1.2, 8.2, 0);
  keepTrim.castShadow = true;
  group.add(keepTrim);

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 3.8, 4), mat.roofBlue);
  keepRoof.position.set(1.2, 10.35, 0);
  keepRoof.rotation.y = Math.PI / 4;
  keepRoof.castShadow = true;
  group.add(keepRoof);

  // Stained warm lit windows on keep
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd584 });
  for (const wy of [4.8, 6.7]) {
    for (const wz of [-1.0, 1.0]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.52), winMat);
      win.position.set(-1.02, wy, wz);
      group.add(win);
    }
  }

  // Flagpole & royal waving banners
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6), mat.iron);
  pole.position.set(1.2, 13.0, 0);
  group.add(pole);

  const flagGeo = new THREE.PlaneGeometry(1.9, 0.95, 5, 1);
  const royalFlag = new THREE.Mesh(flagGeo, mat.bannerP1);
  royalFlag.position.set(2.1, 13.7, 0);
  group.add(royalFlag);
  banners.push(royalFlag);

  const sideFlagGeo = new THREE.PlaneGeometry(1.0, 0.55, 3, 1);
  for (const [bx, by, bz] of [
    [-3.1, 7.6, -1.9],
    [-3.1, 7.6, 1.9],
  ]) {
    const sf = new THREE.Mesh(sideFlagGeo, mat.bannerP1);
    sf.position.set(bx + 0.55, by + 0.55, bz);
    group.add(sf);
    banners.push(sf);
  }

  return { group, banners, flames, gateFlash };
}

export function buildSpawnPortal(mat: SharedMaterials): { group: THREE.Group; core: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 4.4), mat.stoneDark);
  base.position.y = 0.22;
  base.receiveShadow = true;
  group.add(base);

  const pillarGeo = new THREE.BoxGeometry(1.15, 4.8, 1.05);
  const pL = new THREE.Mesh(pillarGeo, mat.stoneDark);
  pL.position.set(0, 2.5, -1.65);
  pL.castShadow = true;
  group.add(pL);

  const pR = pL.clone();
  pR.position.z = 1.65;
  group.add(pR);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.46, 8, 18, Math.PI), mat.stoneDark);
  arch.position.set(0, 3.6, 0);
  arch.rotation.y = Math.PI / 2;
  arch.castShadow = true;
  group.add(arch);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 8, 22), mat.crystalMagic);
  ring.position.set(0.18, 2.6, 0);
  ring.rotation.y = Math.PI / 2;
  group.add(ring);

  const core = new THREE.Mesh(new THREE.CircleGeometry(1.42, 20), mat.portalCore);
  core.position.set(0.22, 2.6, 0);
  core.rotation.y = Math.PI / 2;
  group.add(core);

  return { group, core, ring };
}

export interface TowerRig {
  group: THREE.Group;
  turret: THREE.Group;
  muzzleOffset: THREE.Vector3;
  crystal?: THREE.Mesh;
  ring?: THREE.Mesh;
}

export function buildTowerModel(
  type: TowerType,
  level: number,
  ownerSeat: 1 | 2,
  mat: SharedMaterials,
): TowerRig {
  const group = new THREE.Group();
  const turret = new THREE.Group();
  const accentMat = ownerSeat === 1 ? mat.bannerP1 : mat.bannerP2;
  const lvlScale = 1 + (level - 1) * 0.08;

  // Owner trim collar on the ground pad so players clearly see whose tower it is
  const ownerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.08, 6, 20),
    accentMat,
  );
  ownerRing.rotation.x = Math.PI / 2;
  ownerRing.position.y = 0.08;
  group.add(ownerRing);

  let muzzleOffset = new THREE.Vector3(0, 2.9, 0);
  let crystal: THREE.Mesh | undefined;
  let ring: THREE.Mesh | undefined;

  if (type === 'archer') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.08, 1.55, 8), mat.stone);
    base.position.y = 0.78;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.92, 0.42, 8),
      mat.wood,
    );
    deck.position.y = 1.72;
    deck.castShadow = true;
    group.add(deck);

    // 4 timber corner posts
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.15, 6);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const post = new THREE.Mesh(postGeo, mat.wood);
      post.position.set(Math.cos(a) * 0.72, 2.45, Math.sin(a) * 0.72);
      post.castShadow = true;
      group.add(post);
    }

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.25, 1.05 + (level - 1) * 0.2, 8),
      level >= 3 ? mat.roofRed : mat.roofBlue,
    );
    roof.position.y = 3.45 + (level - 1) * 0.1;
    roof.castShadow = true;
    group.add(roof);

    // Gold pennant at higher levels
    if (level >= 2) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat.gold);
      fin.position.y = 4.1 + (level - 1) * 0.1;
      group.add(fin);
    }

    // Rotating ballista / crossbow turret
    turret.position.y = 2.38;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.1), mat.wood);
    stock.castShadow = true;
    turret.add(stock);
    const prod = new THREE.Mesh(
      new THREE.BoxGeometry(1.05 + level * 0.15, 0.1, 0.14),
      level >= 3 ? mat.gold : mat.iron,
    );
    prod.position.z = 0.35;
    turret.add(prod);
    if (level >= 3) {
      const prod2 = prod.clone();
      prod2.position.y = 0.14;
      turret.add(prod2);
    }
    group.add(turret);
    muzzleOffset = new THREE.Vector3(0, 2.5, 0);
  } else if (type === 'cannon') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.18, 1.25, 8), mat.stoneDark);
    base.position.y = 0.62;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.0, 0.55, 8), mat.stone);
    upper.position.y = 1.48;
    upper.castShadow = true;
    group.add(upper);

    // Iron reinforcement band
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.08, 6, 16), mat.iron);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.3;
    group.add(band);

    // Stacked cannonballs accent
    const ballGeo = new THREE.SphereGeometry(0.16, 8, 8);
    for (const [bx, bz] of [
      [-0.55, -0.52],
      [-0.3, -0.62],
      [-0.44, -0.35],
    ]) {
      const b = new THREE.Mesh(ballGeo, mat.iron);
      b.position.set(bx, 1.9, bz);
      group.add(b);
    }

    turret.position.y = 2.02;
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.92), mat.wood);
    carriage.castShadow = true;
    turret.add(carriage);

    const barrelCount = level >= 3 ? 2 : 1;
    for (let i = 0; i < barrelCount; i++) {
      const ox = barrelCount === 2 ? (i === 0 ? -0.24 : 0.24) : 0;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2 + level * 0.025, 0.27 + level * 0.025, 1.25 + level * 0.1, 10),
        mat.iron,
      );
      barrel.rotation.x = Math.PI / 2 - 0.18;
      barrel.position.set(ox, 0.22, 0.46);
      barrel.castShadow = true;
      turret.add(barrel);

      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.22 + level * 0.025, 0.055, 6, 12),
        mat.gold,
      );
      muzzleRing.position.set(ox, 0.34, 1.04 + level * 0.05);
      muzzleRing.rotation.x = -0.18;
      turret.add(muzzleRing);
    }
    group.add(turret);
    muzzleOffset = new THREE.Vector3(0, 2.55, 0);
  } else if (type === 'magic') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.08, 2.05, 6), mat.stone);
    base.position.y = 1.02;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.72, 0.42, 6), mat.stoneDark);
    collar.position.y = 2.15;
    collar.castShadow = true;
    group.add(collar);

    // Flying buttress fins
    const finGeo = new THREE.BoxGeometry(0.18, 1.4, 0.38);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(finGeo, mat.stoneDark);
      fin.position.set(Math.cos(a) * 0.78, 1.6, Math.sin(a) * 0.78);
      fin.rotation.y = -a + Math.PI / 2;
      fin.rotation.x = -0.22;
      fin.castShadow = true;
      group.add(fin);
    }

    crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42 + level * 0.08, 0),
      mat.crystalMagic,
    );
    crystal.scale.set(0.85, 1.45, 0.85);
    crystal.position.y = 3.25;
    crystal.castShadow = true;
    group.add(crystal);

    ring = new THREE.Mesh(new THREE.TorusGeometry(0.68 + level * 0.08, 0.055, 6, 20), mat.gold);
    ring.position.y = 3.25;
    ring.rotation.x = Math.PI / 3;
    group.add(ring);

    if (level >= 2) {
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.045, 6, 20), mat.crystalMagic);
      ring2.position.y = 3.25;
      ring2.rotation.x = -Math.PI / 3;
      group.add(ring2);
    }

    muzzleOffset = new THREE.Vector3(0, 3.25, 0);
  } else {
    // Ice Spire
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.9, 6), mat.stoneDark);
    plinth.position.y = 0.45;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const coreSpire = new THREE.Mesh(
      new THREE.ConeGeometry(0.62 + level * 0.05, 2.7 + level * 0.25, 6),
      mat.crystalIce,
    );
    coreSpire.position.y = 2.05;
    coreSpire.castShadow = true;
    group.add(coreSpire);
    crystal = coreSpire;

    const shardCount = 3 + level;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 5), mat.crystalIce);
      shard.position.set(Math.cos(a) * 0.65, 1.32, Math.sin(a) * 0.65);
      shard.rotation.z = -Math.cos(a) * 0.34;
      shard.rotation.x = Math.sin(a) * 0.34;
      shard.castShadow = true;
      group.add(shard);
    }

    ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.055, 6, 20), mat.crystalIce);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.45;
    group.add(ring);

    muzzleOffset = new THREE.Vector3(0, 2.8, 0);
  }

  group.scale.setScalar(lvlScale);
  return { group, turret, muzzleOffset, crystal, ring };
}

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  leftWing?: THREE.Mesh;
  rightWing?: THREE.Mesh;
  hpBg: THREE.Sprite;
  hpFill: THREE.Sprite;
  hpFillMat: THREE.SpriteMaterial;
  tintMeshes: THREE.Mesh[];
  baseColors: number[];
  hpBarHeight: number;
}

function createHpBarSprites(isBoss: boolean): {
  hpBg: THREE.Sprite;
  hpFill: THREE.Sprite;
  hpFillMat: THREE.SpriteMaterial;
} {
  const bgMat = new THREE.SpriteMaterial({
    color: 0x10141c,
    depthTest: false,
    transparent: true,
    opacity: 0.85,
  });
  const hpBg = new THREE.Sprite(bgMat);
  hpBg.scale.set(isBoss ? 2.8 : 1.25, isBoss ? 0.28 : 0.17, 1);
  hpBg.renderOrder = 20;

  const hpFillMat = new THREE.SpriteMaterial({
    color: isBoss ? 0xe64848 : 0x52d16b,
    depthTest: false,
    transparent: true,
    opacity: 0.96,
  });
  const hpFill = new THREE.Sprite(hpFillMat);
  hpFill.scale.set(isBoss ? 2.66 : 1.15, isBoss ? 0.18 : 0.1, 1);
  hpFill.renderOrder = 21;

  return { hpBg, hpFill, hpFillMat };
}

export function buildEnemyModel(
  type: EnemyType,
  mat: SharedMaterials,
): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const tintMeshes: THREE.Mesh[] = [];
  const baseColors: number[] = [];

  const registerMesh = (mesh: THREE.Mesh, colorHex: number) => {
    tintMeshes.push(mesh);
    baseColors.push(colorHex);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  };

  // Contact shadow disc
  const isBoss = type === 'golem_boss' || type === 'dragon_boss';
  const shadowSize = isBoss ? 3.2 : 1.35;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize, shadowSize), mat.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  let leftWing: THREE.Mesh | undefined;
  let rightWing: THREE.Mesh | undefined;
  let hpBarHeight = 1.95;

  if (type === 'goblin') {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x5e9c38, roughness: 0.72 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.88 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.4), leatherMat);
    torso.position.y = 0.52;
    registerMesh(torso, 0x6b472a);
    body.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), skinMat);
    head.position.set(0, 1.0, 0.04);
    registerMesh(head, 0x5e9c38);
    body.add(head);

    const earGeo = new THREE.ConeGeometry(0.08, 0.28, 5);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(sx * 0.3, 1.02, -0.02);
      ear.rotation.z = -sx * 1.15;
      body.add(ear);
    }

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.14), mat.iron);
    blade.position.set(0.36, 0.68, 0.2);
    blade.rotation.x = 0.65;
    body.add(blade);
    hpBarHeight = 1.65;
  } else if (type === 'orc') {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4b7537, roughness: 0.74 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x4f433d, roughness: 0.6, metalness: 0.35 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.62), armorMat);
    torso.position.y = 0.74;
    registerMesh(torso, 0x4f433d);
    body.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), skinMat);
    head.position.y = 1.42;
    registerMesh(head, 0x4b7537);
    body.add(head);

    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mat.iron);
      pauldron.position.set(sx * 0.52, 1.08, 0);
      body.add(pauldron);
    }
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 1.1, 7), mat.wood);
    club.position.set(0.58, 0.85, 0.26);
    club.rotation.x = 0.75;
    club.castShadow = true;
    body.add(club);
    hpBarHeight = 2.15;
  } else if (type === 'knight') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4150, roughness: 0.32, metalness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x9e3232, roughness: 0.65 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.98, 0.55), steelMat);
    torso.position.y = 0.82;
    registerMesh(torso, 0x3b4150);
    body.add(torso);

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.48, 8), steelMat);
    helm.position.y = 1.54;
    registerMesh(helm, 0x3b4150);
    body.add(helm);

    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.46), trimMat);
    plume.position.set(0, 1.84, -0.05);
    body.add(plume);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.58), trimMat);
    shield.position.set(-0.48, 0.86, 0.14);
    shield.castShadow = true;
    body.add(shield);

    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.16), mat.iron);
    sword.position.set(0.5, 1.0, 0.22);
    sword.rotation.x = 0.45;
    body.add(sword);
    hpBarHeight = 2.4;
  } else if (type === 'wyrm') {
    const scaleMat = new THREE.MeshStandardMaterial({ color: 0xb04832, roughness: 0.5, metalness: 0.2 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x7c2920, roughness: 0.68, side: THREE.DoubleSide });
    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.25, 7), scaleMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.5;
    registerMesh(torso, 0xb04832);
    body.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.52), scaleMat);
    head.position.set(0, 0.56, 0.65);
    registerMesh(head, 0xb04832);
    body.add(head);

    const wingGeo = new THREE.BoxGeometry(1.15, 0.06, 0.56);
    leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-0.68, 0.62, 0.05);
    leftWing.castShadow = true;
    body.add(leftWing);

    rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.68, 0.62, 0.05);
    rightWing.castShadow = true;
    body.add(rightWing);
    hpBarHeight = 1.65;
  } else if (type === 'golem_boss') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5b63, roughness: 0.92, metalness: 0.1 });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff922b });

    const legs = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.72), rockMat);
    legs.position.y = 0.4;
    registerMesh(legs, 0x5c5b63);
    body.add(legs);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 1.08), rockMat);
    torso.position.y = 1.45;
    registerMesh(torso, 0x5c5b63);
    body.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), coreMat);
    core.position.set(0, 1.45, 0.54);
    body.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.72), rockMat);
    head.position.y = 2.42;
    registerMesh(head, 0x5c5b63);
    body.add(head);

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.55, 0.6), rockMat);
      arm.position.set(sx * 1.12, 1.42, 0.12);
      arm.castShadow = true;
      registerMesh(arm, 0x5c5b63);
      body.add(arm);
    }

    const eyeGeo = new THREE.BoxGeometry(0.16, 0.1, 0.08);
    for (const sx of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(eyeGeo, coreMat);
      eye.position.set(sx, 2.45, 0.36);
      body.add(eye);
    }
    hpBarHeight = 3.55;
  } else {
    // Shadow Dragon Lord boss
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x26222f,
      roughness: 0.36,
      metalness: 0.45,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x5c1a2e,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff4d3d });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 2.1), obsidianMat);
    torso.position.y = 1.2;
    registerMesh(torso, 0x26222f);
    body.add(torso);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), emberMat);
    chestCore.position.set(0, 1.25, 0.92);
    body.add(chestCore);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.68), obsidianMat);
    neck.position.set(0, 1.85, 1.05);
    neck.rotation.x = 0.35;
    registerMesh(neck, 0x26222f);
    body.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 1.12), obsidianMat);
    head.position.set(0, 2.38, 1.48);
    registerMesh(head, 0x26222f);
    body.add(head);

    const hornGeo = new THREE.ConeGeometry(0.14, 0.92, 6);
    for (const sx of [-0.32, 0.32]) {
      const horn = new THREE.Mesh(hornGeo, mat.gold);
      horn.position.set(sx, 2.86, 1.15);
      horn.rotation.x = -0.58;
      body.add(horn);
    }

    const wingGeo = new THREE.BoxGeometry(2.6, 0.1, 1.25);
    leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-1.75, 1.72, 0.1);
    leftWing.castShadow = true;
    body.add(leftWing);

    rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(1.75, 1.72, 0.1);
    rightWing.castShadow = true;
    body.add(rightWing);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.9, 6), obsidianMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.98, -1.78);
    body.add(tail);

    hpBarHeight = 3.95;
  }

  group.add(body);

  const { hpBg, hpFill, hpFillMat } = createHpBarSprites(isBoss);
  hpBg.position.y = hpBarHeight;
  hpFill.position.y = hpBarHeight;
  group.add(hpBg);
  group.add(hpFill);

  return {
    group,
    body,
    leftWing,
    rightWing,
    hpBg,
    hpFill,
    hpFillMat,
    tintMeshes,
    baseColors,
    hpBarHeight,
  };
}
