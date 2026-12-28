import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  BUILD_PADS,
  ENEMY_DEFS,
  EnemyType,
  GAME_CONSTANTS,
  getTotalTowerSpent,
  getUpgradeCost,
  getWaveEnemyHpScale,
  PATH_WAYPOINTS,
  TOWER_DEFS,
  TowerType,
  WAVE_DEFS,
} from './constants';
import {
  buildEnemyModel,
  buildMedievalCastle,
  buildSpawnPortal,
  buildTowerModel,
  CastleRig,
  createSharedMaterials,
  EnemyRig,
  SharedMaterials,
  TowerRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { EnemySnapshot, GameMode, RoomTower } from '../multiplayer/types';

// Reusable math helpers outside the render loop (zero GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _up = new THREE.Vector3(0, 1, 0);

export interface SelectedPadInfo {
  padId: number;
  x: number;
  z: number;
  tower?: {
    type: TowerType;
    level: 1 | 2 | 3;
    ownerSeat: 1 | 2;
    ownerUid: string;
    spent: number;
    refund: number;
    upgradeCost: number | null;
    damage: number;
    range: number;
    fireRate: number;
    nextDamage?: number;
    nextRange?: number;
  };
}

export interface HudSnapshot {
  screenState: 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';
  mode: GameMode;
  wave: number;
  maxWaves: number;
  waveActive: boolean;
  waveTitle: string;
  castleHp: number;
  maxCastleHp: number;
  coins: number;
  partnerCoins: number;
  activeSeat: 1 | 2;
  score: number;
  enemiesRemaining: number;
  enemiesSlain: number;
  towersBuilt: number;
  speed: 1 | 2;
  nextWaveCountdown: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bannerText: string;
  bannerIsBoss: boolean;
  selectedPad: SelectedPadInfo | null;
  toastText: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOnlineStatePush?: (payload: {
    wave: number;
    castleHp: number;
    score: number;
    waveActive: boolean;
    speed: 1 | 2;
    enemiesRemaining: number;
    enemiesSlain: number;
    nextWaveCountdown: number;
    bossName: string;
    bossHp: number;
    bossMaxHp: number;
    enemies: Record<string, EnemySnapshot>;
    coinsP1: number;
    coinsP2: number;
    killsP1: number;
    killsP2: number;
    status: 'playing' | 'paused' | 'victory' | 'defeat';
  }) => void;
  onOnlineTowerMutate?: (action: {
    kind: 'build' | 'upgrade' | 'sell';
    padId: number;
    type?: TowerType;
  }) => void;
  onOnlineHostTowerCommit?: (tower: RoomTower | null, padId: number) => void;
}

interface TowerEntity {
  padId: number;
  type: TowerType;
  level: 1 | 2 | 3;
  ownerSeat: 1 | 2;
  ownerUid: string;
  spent: number;
  x: number;
  z: number;
  cooldown: number;
  rig: TowerRig;
  recoil: number;
}

interface EnemyEntity {
  id: string;
  type: EnemyType;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  reward: number;
  castleDamage: number;
  scoreValue: number;
  isBoss: boolean;
  progress: number;
  laneOffset: number;
  slowTimer: number;
  slowFactor: number;
  hitFlashTimer: number;
  bobPhase: number;
  flyHeight: number;
  targetProgress: number; // for smooth guest interpolation
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
}

interface ProjectileEntity {
  type: TowerType;
  mesh: THREE.Mesh;
  startX: number;
  startY: number;
  startZ: number;
  x: number;
  y: number;
  z: number;
  targetId: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  speed: number;
  progress: number;
  arcHeight: number;
  damage: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  ownerSeat: 1 | 2;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  startScale: number;
  endScale: number;
}

interface ShockRingEntity {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface SpawnQueueItem {
  type: EnemyType;
  spawnAt: number; // elapsed wave time
  laneOffset: number;
}

interface PadVisual {
  id: number;
  x: number;
  z: number;
  baseMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param) ?? '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class KingdomDefenderEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private mats!: SharedMaterials;
  private castle!: CastleRig;
  private portal!: { group: THREE.Group; core: THREE.Mesh; ring: THREE.Mesh };
  private pathCurve!: THREE.CatmullRomCurve3;
  private pathLength = 1;
  private waterMesh!: THREE.Mesh;

  private padVisuals: PadVisual[] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private rangeRing!: THREE.Mesh;
  private rangeRingMat!: THREE.MeshBasicMaterial;

  // Game entities
  private towers = new Map<number, TowerEntity>();
  private enemies = new Map<string, EnemyEntity>();
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private shockRings: ShockRingEntity[] = [];

  // Shared projectile & particle geometries
  private arrowGeo!: THREE.CylinderGeometry;
  private cannonballGeo!: THREE.SphereGeometry;
  private magicBoltGeo!: THREE.OctahedronGeometry;
  private iceShardGeo!: THREE.ConeGeometry;
  private particleGeo!: THREE.BoxGeometry;
  private ringGeo!: THREE.RingGeometry;
  private arrowMat!: THREE.MeshStandardMaterial;
  private cannonballMat!: THREE.MeshStandardMaterial;
  private magicBoltMat!: THREE.MeshBasicMaterial;
  private iceShardMat!: THREE.MeshBasicMaterial;
  private particleMatCache = new Map<number, THREE.MeshBasicMaterial>();

  // Simulation state
  private screenState: 'menu' | 'playing' | 'paused' | 'victory' | 'defeat' = 'menu';
  private mode: GameMode = 'solo';
  private isHost = true;
  private localSeat: 1 | 2 = 1;
  private activeSeat: 1 | 2 = 1;
  private localUid = 'local-p1';
  private hostUid = 'local-p1';
  private guestUid = 'local-p2';

  private wave = 1;
  private waveActive = false;
  private waveElapsed = 0;
  private spawnQueue: SpawnQueueItem[] = [];
  private castleHp = GAME_CONSTANTS.MAX_CASTLE_HP;
  private coinsP1 = GAME_CONSTANTS.INITIAL_SOLO_COINS;
  private coinsP2 = GAME_CONSTANTS.INITIAL_COOP_COINS;
  private killsP1 = 0;
  private killsP2 = 0;
  private score = 0;
  private enemiesSlain = 0;
  private speed: 1 | 2 = 1;
  private nextWaveCountdown = 0;
  private enemyIdCounter = 1;
  private castleFlashTimer = 0;
  private bannerText = '';
  private bannerIsBoss = false;
  private bannerTimer = 0;
  private toastText = '';
  private toastTimer = 0;
  private selectedPadId: number | null = null;
  private pendingBuildType: TowerType | null = null;

  // Camera orbit/pan/zoom state (damped)
  private camYaw = 0.08;
  private camPitch = 0.88;
  private camDist = 34;
  private targetYaw = 0.08;
  private targetPitch = 0.88;
  private targetDist = 34;
  private camFocus = new THREE.Vector3(0.5, 0, 0.5);
  private targetFocus = new THREE.Vector3(0.5, 0, 0.5);
  private shakeStrength = 0;

  // Input tracking
  private activePointers = new Map<number, { x: number; y: number }>();
  private pointerDownPos: { x: number; y: number } | null = null;
  private isDragging = false;
  private lastPinchDist = 0;

  // Loop & timing
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private animTime = 0;
  private hudEmitTimer = 0;
  private netSyncTimer = 0;
  private contextLost = false;

  // Bound event handlers
  private handleResizeBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleWheelBound: (e: WheelEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.handleResizeBound = this.handleResize.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleWheelBound = this.onWheel.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
      this.lastTime = performance.now();
    };

    this.initScene();
    this.buildWorld();
    this.bindEvents();
    this.resetCameraForViewport();
    this.emitHudSnapshot();

    this.lastTime = performance.now();
    this.tick();
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9dfef);
    this.scene.fog = new THREE.FogExp2(0xc9dfef, 0.0085);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 220);

    // Mandatory studio environment map for metallic & crystal reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm golden-hour key light + cool sky / mossy ground fill + subtle rim backlight
    const hemi = new THREE.HemisphereLight(0xcce6ff, 0x5d7240, 0.92);
    hemi.position.set(0, 50, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe6bd, 1.95);
    sun.position.set(22, 34, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 95;
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 32;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x9bc7ff, 0.55);
    rim.position.set(-28, 18, -22);
    this.scene.add(rim);

    // Procedural textures & shared materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = createSharedMaterials(this.textures);

    // Shared projectile & effect assets
    this.arrowGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.85, 5);
    this.arrowGeo.rotateX(Math.PI / 2);
    this.cannonballGeo = new THREE.SphereGeometry(0.24, 8, 8);
    this.magicBoltGeo = new THREE.OctahedronGeometry(0.22, 0);
    this.iceShardGeo = new THREE.ConeGeometry(0.16, 0.72, 5);
    this.iceShardGeo.rotateX(Math.PI / 2);
    this.particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    this.ringGeo = new THREE.RingGeometry(0.84, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.arrowMat = new THREE.MeshStandardMaterial({ color: 0xf0e1b9, roughness: 0.5 });
    this.cannonballMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.35, metalness: 0.8 });
    this.magicBoltMat = new THREE.MeshBasicMaterial({ color: 0xc298ff });
    this.iceShardMat = new THREE.MeshBasicMaterial({ color: 0x8be9ff });

    // Ground selection range ring
    this.rangeRingMat = new THREE.MeshBasicMaterial({
      color: 0xf0ca7b,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.0, 48),
      this.rangeRingMat,
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.09;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);
  }

  private buildWorld(): void {
    // 1. Extended rolling valley ground (stretches far into fog so no floating box void)
    const groundGeo = new THREE.PlaneGeometry(210, 210, 32, 32);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i);
      const gz = posAttr.getZ(i);
      // Keep playable valley completely flat, raise gentle rolling hills outside
      const edgeDistX = Math.max(0, Math.abs(gx) - 29);
      const edgeDistZ = Math.max(0, Math.abs(gz) - 17);
      const edge = Math.sqrt(edgeDistX * edgeDistX + edgeDistZ * edgeDistZ);
      if (edge > 0.1) {
        const wave = Math.sin(gx * 0.09) * Math.cos(gz * 0.09) * 2.2;
        const h = Math.min(20, edge * 0.24 + wave * Math.min(1, edge / 12));
        posAttr.setY(i, Math.max(0, h));
      }
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.06,
      roughness: 0.94,
      metalness: 0.02,
      color: 0xd9e8c8,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 2. Winding cobblestone path ribbon built from CatmullRomCurve3
    const curvePoints = PATH_WAYPOINTS.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.pathCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.45);
    this.pathLength = this.pathCurve.getLength();

    const segments = 140;
    const hw = GAME_CONSTANTS.PATH_HALF_WIDTH;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const curbPositions: number[] = [];
    const curbIndices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      this.pathCurve.getPointAt(t, _v1);
      this.pathCurve.getTangentAt(t, _v2).normalize();
      _v3.crossVectors(_v2, _up).normalize(); // right perpendicular

      const lx = _v1.x - _v3.x * hw;
      const lz = _v1.z - _v3.z * hw;
      const rx = _v1.x + _v3.x * hw;
      const rz = _v1.z + _v3.z * hw;

      positions.push(lx, 0.06, lz, rx, 0.06, rz);
      uvs.push(t, 0, t, 1);

      const cw = hw + 0.28;
      curbPositions.push(
        _v1.x - _v3.x * cw, 0.03, _v1.z - _v3.z * cw,
        _v1.x + _v3.x * cw, 0.03, _v1.z + _v3.z * cw,
      );

      if (i < segments) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
        curbIndices.push(a, c, b, b, c, d);
      }
    }

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
    curbGeo.setIndex(curbIndices);
    curbGeo.computeVertexNormals();
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x625341,
      roughness: 0.96,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.receiveShadow = true;
    this.scene.add(curbMesh);

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadMap,
      bumpMap: this.textures.roadBump,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.04,
      color: 0xe8dcc4,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // 3. Sparkling castle moat river along the east side (drawbridge crosses over it)
    const waterGeo = new THREE.PlaneGeometry(3.4, 72);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterMap,
      roughness: 0.16,
      metalness: 0.28,
      color: 0x5ab9dc,
      transparent: true,
      opacity: 0.92,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(GAME_CONSTANTS.MOAT_X - 0.8, 0.02, 0);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Stone moat banks
    const bankGeo = new THREE.BoxGeometry(0.45, 0.24, 72);
    for (const bx of [GAME_CONSTANTS.MOAT_X - 2.55, GAME_CONSTANTS.MOAT_X + 0.95]) {
      const bank = new THREE.Mesh(bankGeo, this.mats.stoneDark);
      bank.position.set(bx, 0.12, 0);
      bank.receiveShadow = true;
      this.scene.add(bank);
    }

    // 4. Medieval Castle & West Spawn Portal
    this.castle = buildMedievalCastle(this.mats);
    this.castle.group.position.set(GAME_CONSTANTS.CASTLE_POS.x, 0, GAME_CONSTANTS.CASTLE_POS.z);
    this.scene.add(this.castle.group);

    this.portal = buildSpawnPortal(this.mats);
    this.portal.group.position.set(GAME_CONSTANTS.PORTAL_POS.x, 0, GAME_CONSTANTS.PORTAL_POS.z);
    this.scene.add(this.portal.group);

    // 5. Interactive Build Pads (14 strategic positions)
    const padBaseGeo = new THREE.CylinderGeometry(
      GAME_CONSTANTS.PAD_RADIUS * 0.96,
      GAME_CONSTANTS.PAD_RADIUS * 1.08,
      0.22,
      8,
    );
    const padRingGeo = new THREE.RingGeometry(0.86, 1.06, 20);
    padRingGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.CylinderGeometry(1.55, 1.55, 3.2, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (const pad of BUILD_PADS) {
      const baseMesh = new THREE.Mesh(padBaseGeo, this.mats.stone);
      baseMesh.position.set(pad.x, 0.11, pad.z);
      baseMesh.receiveShadow = true;
      baseMesh.castShadow = true;
      this.scene.add(baseMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xe6c16d,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(padRingGeo, ringMat);
      ringMesh.position.set(pad.x, 0.24, pad.z);
      this.scene.add(ringMesh);

      // Simplified invisible hitbox on layer 1 for effortless mobile tap raycasting
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(pad.x, 1.4, pad.z);
      hitMesh.userData.padId = pad.id;
      hitMesh.layers.set(1);
      this.scene.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.padVisuals.push({
        id: pad.id,
        x: pad.x,
        z: pad.z,
        baseMesh,
        ringMesh,
        ringMat,
        hitMesh,
      });
    }

    // 6. Instanced Pine & Oak Forests + Rocks + Snow-capped Mountains
    this.buildInstancedForestAndRocks();
    this.buildMountainRing();
    this.buildRoadLanterns();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildInstancedForestAndRocks(): void {
    const isClear = (x: number, z: number): boolean => {
      if (x > 16.0 && Math.abs(z) < 9.5) return false; // Castle clearance
      if (x < -19.5 && Math.abs(z + 5.2) < 5.0) return false; // Portal clearance
      if (Math.abs(x - (GAME_CONSTANTS.MOAT_X - 0.8)) < 3.6) return false; // Moat clearance
      for (const pad of BUILD_PADS) {
        if (Math.hypot(x - pad.x, z - pad.z) < 3.2) return false;
      }
      // Check against road curve samples
      for (let i = 0; i <= 50; i++) {
        this.pathCurve.getPointAt(i / 50, _v1);
        if (Math.hypot(x - _v1.x, z - _v1.z) < 3.0) return false;
      }
      return true;
    };

    const treePositions: Array<{ x: number; z: number; s: number; rot: number; tint: number }> = [];
    const rockPositions: Array<{ x: number; z: number; s: number; rot: number }> = [];

    let seed = 4242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let attempt = 0; attempt < 550 && treePositions.length < 130; attempt++) {
      const x = (rand() - 0.5) * 68;
      const z = (rand() - 0.5) * 44;
      // Keep inside natural valley perimeter & away from foreground camera center
      if (Math.hypot(x, z) < 22 && Math.abs(z) < 12.2 && !isClear(x, z)) continue;
      if (!isClear(x, z)) continue;
      if (Math.abs(z) < 13 && Math.abs(x) < 24 && rand() < 0.55) continue; // keep sightline airy
      treePositions.push({
        x,
        z,
        s: 0.84 + rand() * 0.42,
        rot: rand() * Math.PI * 2,
        tint: rand(),
      });
    }

    for (let attempt = 0; attempt < 120 && rockPositions.length < 28; attempt++) {
      const x = (rand() - 0.5) * 64;
      const z = (rand() - 0.5) * 40;
      if (!isClear(x, z)) continue;
      rockPositions.push({ x, z, s: 0.5 + rand() * 0.9, rot: rand() * Math.PI });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
    const crown1Geo = new THREE.ConeGeometry(1.18, 2.3, 7);
    const crown2Geo = new THREE.ConeGeometry(0.86, 1.9, 7);
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns1 = new THREE.InstancedMesh(crown1Geo, foliageMat, treePositions.length);
    const crowns2 = new THREE.InstancedMesh(crown2Geo, foliageMat, treePositions.length);
    trunks.castShadow = true;
    crowns1.castShadow = true;
    crowns2.castShadow = true;
    trunks.receiveShadow = true;
    crowns1.receiveShadow = true;

    const palette = [0x2e6432, 0x3b7738, 0x2a5730, 0x4b8038, 0x356b3a];
    treePositions.forEach((t, i) => {
      // Slightly lift trees sitting on outer hills
      const edgeDistX = Math.max(0, Math.abs(t.x) - 29);
      const edgeDistZ = Math.max(0, Math.abs(t.z) - 17);
      const edge = Math.sqrt(edgeDistX * edgeDistX + edgeDistZ * edgeDistZ);
      const groundY =
        edge > 0.1
          ? Math.max(0, Math.min(20, edge * 0.24 + Math.sin(t.x * 0.09) * Math.cos(t.z * 0.09) * 2.2 * Math.min(1, edge / 12)))
          : 0;

      _euler.set(0, t.rot, 0);
      _quat.setFromEuler(_euler);

      _v1.set(t.x, groundY + 0.65 * t.s, t.z);
      _scale.setScalar(t.s);
      _mat4.compose(_v1, _quat, _scale);
      trunks.setMatrixAt(i, _mat4);

      _v1.set(t.x, groundY + 1.8 * t.s, t.z);
      _mat4.compose(_v1, _quat, _scale);
      crowns1.setMatrixAt(i, _mat4);

      _v1.set(t.x, groundY + 2.95 * t.s, t.z);
      _mat4.compose(_v1, _quat, _scale);
      crowns2.setMatrixAt(i, _mat4);

      _color.setHex(palette[Math.floor(t.tint * palette.length)]);
      crowns1.setColorAt(i, _color);
      _color.offsetHSL(0, 0.02, 0.04);
      crowns2.setColorAt(i, _color);
    });

    trunks.instanceMatrix.needsUpdate = true;
    crowns1.instanceMatrix.needsUpdate = true;
    crowns2.instanceMatrix.needsUpdate = true;
    if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
    if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns1.computeBoundingSphere();
    crowns2.computeBoundingSphere();
    this.scene.add(trunks, crowns1, crowns2);

    // Instanced boulders
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.05 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    rockPositions.forEach((r, i) => {
      _euler.set(r.rot * 0.4, r.rot, 0.1);
      _quat.setFromEuler(_euler);
      _v1.set(r.x, r.s * 0.32, r.z);
      _scale.set(r.s * 1.15, r.s * 0.68, r.s * 0.95);
      _mat4.compose(_v1, _quat, _scale);
      rocks.setMatrixAt(i, _mat4);
      const tone = 0.5 + (i % 4) * 0.06;
      _color.setRGB(tone, tone * 0.98, tone * 0.94);
      rocks.setColorAt(i, _color);
    });
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
  }

  private buildMountainRing(): void {
    const peakGeo = new THREE.ConeGeometry(11, 24, 6);
    const snowGeo = new THREE.ConeGeometry(4.5, 9.2, 6);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x626c78, roughness: 0.94, metalness: 0.04 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.72, metalness: 0.02 });

    const peaks: Array<[number, number, number]> = [
      [-48, -32, 1.15],
      [-28, -38, 1.35],
      [-6, -42, 1.25],
      [18, -38, 1.4],
      [42, -30, 1.2],
      [52, -8, 1.05],
      [50, 16, 1.1],
      [-48, -6, 1.12],
      [-46, 20, 1.0],
    ];
    for (const [mx, mz, ms] of peaks) {
      const mGroup = new THREE.Group();
      const base = new THREE.Mesh(peakGeo, rockMat);
      base.position.y = 10 * ms;
      base.scale.set(ms * 1.1, ms, ms);
      base.rotation.y = mx * 0.2;
      mGroup.add(base);

      const cap = new THREE.Mesh(snowGeo, snowMat);
      cap.position.y = 18.2 * ms;
      cap.scale.set(ms * 1.08, ms, ms);
      cap.rotation.y = mx * 0.2;
      mGroup.add(cap);

      mGroup.position.set(mx, 0, mz);
      this.scene.add(mGroup);
    }
  }

  private buildRoadLanterns(): void {
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.45, 6);
    const lampGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd177 });

    const tPositions = [0.12, 0.34, 0.56, 0.78];
    for (const t of tPositions) {
      this.pathCurve.getPointAt(t, _v1);
      this.pathCurve.getTangentAt(t, _v2).normalize();
      _v3.crossVectors(_v2, _up).normalize();
      const px = _v1.x + _v3.x * 2.0;
      const pz = _v1.z + _v3.z * 2.0;

      const post = new THREE.Mesh(postGeo, this.mats.wood);
      post.position.set(px, 0.72, pz);
      post.castShadow = true;
      this.scene.add(post);

      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(px, 1.5, pz);
      this.scene.add(lamp);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResizeBound);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDownBound);
    el.addEventListener('pointermove', this.handlePointerMoveBound);
    el.addEventListener('pointerup', this.handlePointerUpBound);
    el.addEventListener('pointercancel', this.handlePointerUpBound);
    el.addEventListener('wheel', this.handleWheelBound, { passive: false });
    el.addEventListener('webglcontextlost', this.handleContextLostBound);
    el.addEventListener('webglcontextrestored', this.handleContextRestoredBound);
  }

  public resetCameraForViewport(): void {
    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    this.targetYaw = 0.02;
    this.targetPitch = aspect < 1.1 ? 0.96 : 0.84;
    this.targetDist = aspect < 1.1 ? 46 : 33.5;
    this.targetFocus.set(0.5, 0, 0.4);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  // -------------------- Touch / Pointer Input --------------------
  private onPointerDown(e: PointerEvent): void {
    soundEngine.unlock();
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.isDragging = false;
    } else if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.isDragging = true;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    const prev = this.activePointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.screenState !== 'playing') return;

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const delta = this.lastPinchDist - dist;
      this.lastPinchDist = dist;
      this.targetDist = THREE.MathUtils.clamp(this.targetDist + delta * 0.06, 18, 52);
      return;
    }

    if (this.pointerDownPos) {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 8) {
        this.isDragging = true;
      }
    }

    if (this.isDragging) {
      // Smooth intuitive pan + gentle orbit
      if (e.buttons === 2 || e.shiftKey) {
        this.targetYaw -= dx * 0.006;
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.005, 0.48, 1.28);
      } else {
        const panSpeed = this.targetDist * 0.0014;
        const cosY = Math.cos(this.camYaw);
        const sinY = Math.sin(this.camYaw);
        this.targetFocus.x = THREE.MathUtils.clamp(
          this.targetFocus.x - (dx * cosY - dy * sinY) * panSpeed,
          -14,
          16,
        );
        this.targetFocus.z = THREE.MathUtils.clamp(
          this.targetFocus.z - (dx * sinY + dy * cosY) * panSpeed,
          -10,
          10,
        );
      }
    }
  }

  private onPointerUp(e: PointerEvent): void {
    const wasTap = !this.isDragging && this.activePointers.size === 1 && this.screenState === 'playing';
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.pointerDownPos = null;
      this.isDragging = false;
    }
    if (wasTap) {
      this.handleTap(e.clientX, e.clientY);
    }
  }

  private onWheel(e: WheelEvent): void {
    if (this.screenState !== 'playing') return;
    e.preventDefault();
    this.targetDist = THREE.MathUtils.clamp(this.targetDist + e.deltaY * 0.02, 18, 52);
  }

  private handleTap(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointer, this.camera);
    _raycaster.layers.set(1);
    const hits = _raycaster.intersectObjects(this.hitMeshes, false);

    if (hits.length > 0) {
      const padId = Number(hits[0].object.userData.padId);
      const existingTower = this.towers.get(padId);

      // Quick-build when user has picked a tower type from the bottom dock
      if (this.pendingBuildType && !existingTower) {
        this.buildTower(padId, this.pendingBuildType);
        return;
      }

      this.selectedPadId = padId;
      this.pendingBuildType = null;
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
    } else {
      this.selectedPadId = null;
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
    }
  }

  // -------------------- Public Game API --------------------
  public startGame(options: {
    mode: GameMode;
    isHost?: boolean;
    localUid?: string;
    hostUid?: string;
    guestUid?: string;
    localSeat?: 1 | 2;
  }): void {
    this.mode = options.mode;
    this.isHost = options.isHost ?? true;
    this.localUid = options.localUid ?? 'local-p1';
    this.hostUid = options.hostUid ?? 'local-p1';
    this.guestUid = options.guestUid ?? 'local-p2';
    this.localSeat = options.localSeat ?? 1;
    this.activeSeat = this.mode === 'local-demo' ? 1 : this.localSeat;

    this.clearDynamicEntities();
    this.wave = 1;
    this.waveActive = false;
    this.waveElapsed = 0;
    this.spawnQueue = [];
    this.castleHp = GAME_CONSTANTS.MAX_CASTLE_HP;
    const startCoins =
      this.mode === 'solo' ? GAME_CONSTANTS.INITIAL_SOLO_COINS : GAME_CONSTANTS.INITIAL_COOP_COINS;
    this.coinsP1 = startCoins;
    this.coinsP2 = startCoins;
    this.killsP1 = 0;
    this.killsP2 = 0;
    this.score = 0;
    this.enemiesSlain = 0;
    this.speed = 1;
    this.nextWaveCountdown = 8.0;
    this.selectedPadId = null;
    this.pendingBuildType = null;
    this.screenState = 'playing';
    this.showBanner('Prepare Your Defenses', false, 2.8);
    this.resetCameraForViewport();
    this.updateSelectionVisuals();
    this.emitHudSnapshot();
    this.pushOnlineStateIfHost(true);
  }

  public setMenuState(): void {
    this.screenState = 'menu';
    this.selectedPadId = null;
    this.pendingBuildType = null;
    this.updateSelectionVisuals();
    this.emitHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    if (this.screenState !== 'playing' && this.screenState !== 'paused') return;
    this.screenState = paused ? 'paused' : 'playing';
    this.emitHudSnapshot();
    this.pushOnlineStateIfHost(true);
  }

  public setSpeed(speed: 1 | 2): void {
    this.speed = speed;
    this.emitHudSnapshot();
    this.pushOnlineStateIfHost(true);
  }

  public setActiveDemoSeat(seat: 1 | 2): void {
    if (this.mode !== 'local-demo') return;
    this.activeSeat = seat;
    this.emitHudSnapshot();
  }

  public selectBuildType(type: TowerType | null): void {
    this.pendingBuildType = type;
    if (type && this.selectedPadId !== null && !this.towers.has(this.selectedPadId)) {
      this.buildTower(this.selectedPadId, type);
      return;
    }
    if (type) {
      this.showToast(`Tap a stone pad to build ${TOWER_DEFS[type].name}`);
    }
    this.emitHudSnapshot();
  }

  public clearSelection(): void {
    this.selectedPadId = null;
    this.pendingBuildType = null;
    this.updateSelectionVisuals();
    this.emitHudSnapshot();
  }

  public triggerNextWave(): void {
    if (this.screenState !== 'playing') return;
    if (this.mode === 'online' && !this.isHost) return;
    if (this.waveActive || this.wave > GAME_CONSTANTS.MAX_WAVES) return;

    const waveDef = WAVE_DEFS[this.wave - 1];
    if (!waveDef) return;

    this.spawnQueue = [];
    this.waveElapsed = 0;
    this.waveActive = true;
    this.nextWaveCountdown = 0;

    let laneCounter = 0;
    for (const group of waveDef.groups) {
      const delay = group.delay ?? 0;
      for (let i = 0; i < group.count; i++) {
        const laneOffset = ((laneCounter % 3) - 1) * 0.42;
        laneCounter++;
        this.spawnQueue.push({
          type: group.type,
          spawnAt: delay + i * group.interval,
          laneOffset,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.spawnAt - b.spawnAt);

    soundEngine.playWaveHorn(Boolean(waveDef.bossWave));
    this.showBanner(`Wave ${waveDef.wave} · ${waveDef.title}`, Boolean(waveDef.bossWave), 3.1);
    this.emitHudSnapshot();
    this.pushOnlineStateIfHost(true);
  }

  public getCoinsForSeat(seat: 1 | 2): number {
    return seat === 1 ? this.coinsP1 : this.coinsP2;
  }

  private setCoinsForSeat(seat: 1 | 2, val: number): void {
    const clean = Math.max(0, Math.round(val));
    if (seat === 1) this.coinsP1 = clean;
    else this.coinsP2 = clean;
  }

  public buildTower(padId: number, type: TowerType): boolean {
    if (this.screenState !== 'playing') return false;
    if (this.towers.has(padId)) return false;

    const cost = TOWER_DEFS[type].cost;
    const seat = this.mode === 'local-demo' ? this.activeSeat : this.localSeat;
    if (this.getCoinsForSeat(seat) < cost) {
      this.showToast(`Need ${cost} gold for ${TOWER_DEFS[type].name}`);
      return false;
    }

    if (this.mode === 'online' && !this.isHost) {
      this.callbacks.onOnlineTowerMutate?.({ kind: 'build', padId, type });
      this.pendingBuildType = null;
      this.selectedPadId = padId;
      this.showToast(`Building ${TOWER_DEFS[type].name}…`);
      this.emitHudSnapshot();
      return true;
    }

    const ok = this.commitTowerBuild(padId, type, seat, seat === 1 ? this.hostUid : this.guestUid);
    if (ok) {
      this.pendingBuildType = null;
      this.selectedPadId = padId;
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
      this.pushOnlineStateIfHost(true);
    }
    return ok;
  }

  public commitTowerBuild(
    padId: number,
    type: TowerType,
    seat: 1 | 2,
    ownerUid: string,
  ): boolean {
    if (this.towers.has(padId)) return false;
    const pad = BUILD_PADS.find((p) => p.id === padId);
    if (!pad) return false;
    const cost = TOWER_DEFS[type].cost;
    if (this.getCoinsForSeat(seat) < cost) return false;

    this.setCoinsForSeat(seat, this.getCoinsForSeat(seat) - cost);
    this.mountTowerEntity(padId, type, 1, seat, ownerUid, cost);
    soundEngine.playBuild();
    this.spawnBurst(pad.x, 0.7, pad.z, 0xe8d5a8, 10, 3.2);

    if (this.mode === 'online' && this.isHost) {
      this.callbacks.onOnlineHostTowerCommit?.(
        {
          padId,
          type,
          level: 1,
          ownerUid,
          ownerSeat: seat,
          spent: cost,
          updatedAt: Date.now(),
        },
        padId,
      );
    }
    return true;
  }

  public upgradeTower(padId: number): boolean {
    if (this.screenState !== 'playing') return false;
    const tower = this.towers.get(padId);
    if (!tower) return false;
    const seat = this.mode === 'local-demo' ? this.activeSeat : this.localSeat;

    if (this.mode === 'online' && !this.isHost) {
      if (tower.ownerSeat !== this.localSeat) {
        this.showToast('Only the tower owner can upgrade it');
        return false;
      }
      this.callbacks.onOnlineTowerMutate?.({ kind: 'upgrade', padId });
      return true;
    }

    if (this.mode === 'local-demo' && tower.ownerSeat !== seat) {
      this.showToast(`Switch to P${tower.ownerSeat} to upgrade their tower`);
      return false;
    }

    const ok = this.commitTowerUpgrade(padId, seat);
    if (ok) {
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
      this.pushOnlineStateIfHost(true);
    }
    return ok;
  }

  public commitTowerUpgrade(padId: number, requesterSeat: 1 | 2): boolean {
    const tower = this.towers.get(padId);
    if (!tower || tower.level >= 3) return false;
    if (tower.ownerSeat !== requesterSeat && this.mode !== 'solo') return false;

    const cost = getUpgradeCost(tower.type, tower.level);
    if (cost === null) return false;
    if (this.getCoinsForSeat(tower.ownerSeat) < cost) {
      this.showToast(`Need ${cost} gold to upgrade`);
      return false;
    }

    this.setCoinsForSeat(tower.ownerSeat, this.getCoinsForSeat(tower.ownerSeat) - cost);
    const nextLevel = (tower.level + 1) as 2 | 3;
    const nextSpent = tower.spent + cost;

    this.scene.remove(tower.rig.group);
    const rig = buildTowerModel(tower.type, nextLevel, tower.ownerSeat, this.mats);
    rig.group.position.set(tower.x, 0.22, tower.z);
    this.scene.add(rig.group);

    tower.level = nextLevel;
    tower.spent = nextSpent;
    tower.rig = rig;

    soundEngine.playUpgrade();
    this.spawnBurst(tower.x, 1.8, tower.z, 0xf2c96b, 14, 4.0);

    if (this.mode === 'online' && this.isHost) {
      this.callbacks.onOnlineHostTowerCommit?.(
        {
          padId,
          type: tower.type,
          level: tower.level,
          ownerUid: tower.ownerUid,
          ownerSeat: tower.ownerSeat,
          spent: tower.spent,
          updatedAt: Date.now(),
        },
        padId,
      );
    }
    return true;
  }

  public sellTower(padId: number): boolean {
    if (this.screenState !== 'playing') return false;
    const tower = this.towers.get(padId);
    if (!tower) return false;
    const seat = this.mode === 'local-demo' ? this.activeSeat : this.localSeat;

    if (this.mode === 'online' && !this.isHost) {
      if (tower.ownerSeat !== this.localSeat) {
        this.showToast('Only the tower owner can sell it');
        return false;
      }
      this.callbacks.onOnlineTowerMutate?.({ kind: 'sell', padId });
      this.selectedPadId = null;
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
      return true;
    }

    if (this.mode === 'local-demo' && tower.ownerSeat !== seat) {
      this.showToast(`Switch to P${tower.ownerSeat} to sell their tower`);
      return false;
    }

    const ok = this.commitTowerSell(padId, seat);
    if (ok) {
      this.selectedPadId = null;
      this.updateSelectionVisuals();
      this.emitHudSnapshot();
      this.pushOnlineStateIfHost(true);
    }
    return ok;
  }

  public commitTowerSell(padId: number, requesterSeat: 1 | 2): boolean {
    const tower = this.towers.get(padId);
    if (!tower) return false;
    if (tower.ownerSeat !== requesterSeat && this.mode !== 'solo') return false;

    const refund = Math.round(tower.spent * GAME_CONSTANTS.SELL_REFUND_RATIO);
    this.setCoinsForSeat(tower.ownerSeat, this.getCoinsForSeat(tower.ownerSeat) + refund);
    this.scene.remove(tower.rig.group);
    this.towers.delete(padId);
    soundEngine.playCoin();
    this.spawnBurst(tower.x, 1.0, tower.z, 0xe8c468, 10, 3.0);

    if (this.mode === 'online' && this.isHost) {
      this.callbacks.onOnlineHostTowerCommit?.(null, padId);
    }
    return true;
  }

  private mountTowerEntity(
    padId: number,
    type: TowerType,
    level: 1 | 2 | 3,
    ownerSeat: 1 | 2,
    ownerUid: string,
    spent: number,
  ): void {
    const existing = this.towers.get(padId);
    if (existing) {
      this.scene.remove(existing.rig.group);
    }
    const pad = BUILD_PADS.find((p) => p.id === padId);
    if (!pad) return;
    const rig = buildTowerModel(type, level, ownerSeat, this.mats);
    rig.group.position.set(pad.x, 0.22, pad.z);
    this.scene.add(rig.group);
    this.towers.set(padId, {
      padId,
      type,
      level,
      ownerSeat,
      ownerUid,
      spent,
      x: pad.x,
      z: pad.z,
      cooldown: 0.15,
      rig,
      recoil: 0,
    });
  }

  // -------------------- Online Guest Reconciliation --------------------
  public applyRemoteTowers(remoteTowers: Record<string, RoomTower>): void {
    if (this.mode !== 'online' || this.isHost) return;
    const seen = new Set<number>();
    for (const key of Object.keys(remoteTowers)) {
      const rt = remoteTowers[key];
      if (!rt) continue;
      seen.add(rt.padId);
      const local = this.towers.get(rt.padId);
      if (!local || local.type !== rt.type || local.level !== rt.level || local.ownerSeat !== rt.ownerSeat) {
        this.mountTowerEntity(
          rt.padId,
          rt.type,
          rt.level,
          rt.ownerSeat,
          rt.ownerUid,
          rt.spent ?? getTotalTowerSpent(rt.type, rt.level),
        );
      }
    }
    for (const [padId, entity] of Array.from(this.towers.entries())) {
      if (!seen.has(padId)) {
        this.scene.remove(entity.rig.group);
        this.towers.delete(padId);
      }
    }
    this.updateSelectionVisuals();
  }

  public applyRemoteGameState(payload: {
    wave: number;
    castleHp: number;
    score: number;
    waveActive: boolean;
    speed: 1 | 2;
    enemiesSlain: number;
    nextWaveCountdown: number;
    coinsP1: number;
    coinsP2: number;
    enemies?: Record<string, EnemySnapshot>;
    status: 'lobby' | 'playing' | 'paused' | 'victory' | 'defeat';
  }): void {
    if (this.mode !== 'online' || this.isHost) return;

    this.wave = payload.wave;
    this.castleHp = payload.castleHp;
    this.score = payload.score;
    this.waveActive = payload.waveActive;
    this.speed = payload.speed;
    this.enemiesSlain = payload.enemiesSlain;
    this.nextWaveCountdown = payload.nextWaveCountdown;
    this.coinsP1 = payload.coinsP1;
    this.coinsP2 = payload.coinsP2;

    if (payload.status === 'paused' || payload.status === 'victory' || payload.status === 'defeat' || payload.status === 'playing') {
      this.screenState = payload.status;
    }

    // Reconcile enemies with smooth interpolation targets
    const remoteEnemies = payload.enemies ?? {};
    const seenIds = new Set<string>();
    for (const id of Object.keys(remoteEnemies)) {
      const snap = remoteEnemies[id];
      if (!snap) continue;
      seenIds.add(id);
      const existing = this.enemies.get(id);
      if (existing) {
        existing.hp = snap.hp;
        existing.maxHp = snap.maxHp;
        existing.targetProgress = snap.progress;
        existing.slowTimer = snap.slowed ? 0.5 : 0;
        existing.laneOffset = snap.laneOffset ?? 0;
      } else {
        const def = ENEMY_DEFS[snap.type];
        const rig = buildEnemyModel(snap.type, this.mats);
        rig.group.scale.setScalar(def.scale);
        this.scene.add(rig.group);
        this.enemies.set(id, {
          id,
          type: snap.type,
          hp: snap.hp,
          maxHp: snap.maxHp,
          baseSpeed: def.speed,
          reward: def.reward,
          castleDamage: def.castleDamage,
          scoreValue: def.scoreValue,
          isBoss: Boolean(def.isBoss),
          progress: snap.progress,
          targetProgress: snap.progress,
          laneOffset: snap.laneOffset ?? 0,
          slowTimer: snap.slowed ? 0.5 : 0,
          slowFactor: 0.5,
          hitFlashTimer: 0,
          bobPhase: Math.random() * Math.PI * 2,
          flyHeight: def.flyHeight ?? 0,
          rig,
          x: 0,
          y: 0,
          z: 0,
        });
      }
    }
    for (const [id, entity] of Array.from(this.enemies.entries())) {
      if (!seenIds.has(id)) {
        this.scene.remove(entity.rig.group);
        this.enemies.delete(id);
      }
    }

    this.emitHudSnapshot();
  }

  // -------------------- Simulation Update --------------------
  private updateSelectionVisuals(): void {
    for (const pv of this.padVisuals) {
      const hasTower = this.towers.has(pv.id);
      if (pv.id === this.selectedPadId) {
        pv.ringMat.color.setHex(0xf6d378);
        pv.ringMat.opacity = 0.92;
      } else if (this.pendingBuildType && !hasTower) {
        pv.ringMat.color.setHex(TOWER_DEFS[this.pendingBuildType].hex);
        pv.ringMat.opacity = 0.82;
      } else if (hasTower) {
        pv.ringMat.opacity = 0.1;
      } else {
        pv.ringMat.color.setHex(0xe6c16d);
        pv.ringMat.opacity = 0.42;
      }
    }

    if (this.selectedPadId !== null) {
      const tower = this.towers.get(this.selectedPadId);
      const pad = BUILD_PADS.find((p) => p.id === this.selectedPadId);
      if (tower && pad) {
        const range = TOWER_DEFS[tower.type].levels[tower.level - 1].range;
        this.rangeRing.position.set(pad.x, 0.1, pad.z);
        this.rangeRing.scale.setScalar(range);
        this.rangeRingMat.color.setHex(TOWER_DEFS[tower.type].hex);
        this.rangeRing.visible = true;
        return;
      }
      if (this.pendingBuildType && pad) {
        const range = TOWER_DEFS[this.pendingBuildType].levels[0].range;
        this.rangeRing.position.set(pad.x, 0.1, pad.z);
        this.rangeRing.scale.setScalar(range);
        this.rangeRingMat.color.setHex(TOWER_DEFS[this.pendingBuildType].hex);
        this.rangeRing.visible = true;
        return;
      }
    }
    this.rangeRing.visible = false;
  }

  private showBanner(text: string, isBoss: boolean, duration = 2.6): void {
    this.bannerText = text;
    this.bannerIsBoss = isBoss;
    this.bannerTimer = duration;
  }

  private showToast(text: string, duration = 2.1): void {
    this.toastText = text;
    this.toastTimer = duration;
    this.emitHudSnapshot();
  }

  private clearDynamicEntities(): void {
    for (const t of this.towers.values()) this.scene.remove(t.rig.group);
    this.towers.clear();
    for (const e of this.enemies.values()) this.scene.remove(e.rig.group);
    this.enemies.clear();
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    for (const sr of this.shockRings) {
      this.scene.remove(sr.mesh);
      sr.mat.dispose();
    }
    this.shockRings = [];
  }

  private spawnEnemy(type: EnemyType, laneOffset: number): void {
    const def = ENEMY_DEFS[type];
    const hpScale = getWaveEnemyHpScale(this.wave);
    const maxHp = Math.round(def.maxHp * hpScale);
    const id = `e${this.enemyIdCounter++}`;
    const rig = buildEnemyModel(type, this.mats);
    rig.group.scale.setScalar(def.scale);
    this.scene.add(rig.group);

    this.enemies.set(id, {
      id,
      type,
      hp: maxHp,
      maxHp,
      baseSpeed: def.speed,
      reward: def.reward,
      castleDamage: def.castleDamage,
      scoreValue: def.scoreValue,
      isBoss: Boolean(def.isBoss),
      progress: 0,
      targetProgress: 0,
      laneOffset,
      slowTimer: 0,
      slowFactor: 1,
      hitFlashTimer: 0,
      bobPhase: Math.random() * Math.PI * 2,
      flyHeight: def.flyHeight ?? 0,
      rig,
      x: GAME_CONSTANTS.PORTAL_POS.x,
      y: 0,
      z: GAME_CONSTANTS.PORTAL_POS.z,
    });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    let mat = this.particleMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMatCache.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 90) break;
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * speed * 0.9,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.32,
        gravity: 11.5,
        startScale: 0.55 + Math.random() * 0.6,
        endScale: 0.05,
      });
    }
  }

  private spawnShockRing(x: number, z: number, maxRadius: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, 0.14, z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.shockRings.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.42,
      maxRadius,
    });
  }

  private fireTower(tower: TowerEntity, target: EnemyEntity): void {
    const def = TOWER_DEFS[tower.type];
    const lvl = def.levels[tower.level - 1];
    const startX = tower.x + tower.rig.muzzleOffset.x;
    const startY = 0.22 + tower.rig.muzzleOffset.y;
    const startZ = tower.z + tower.rig.muzzleOffset.z;

    let geo: THREE.BufferGeometry = this.arrowGeo;
    let mat: THREE.Material = this.arrowMat;
    let arcHeight = 1.4;

    if (tower.type === 'cannon') {
      geo = this.cannonballGeo;
      mat = this.cannonballMat;
      arcHeight = 3.2;
      soundEngine.playCannon();
      this.spawnBurst(startX, startY, startZ, 0xffc873, 5, 2.2);
      tower.recoil = 0.28;
    } else if (tower.type === 'magic') {
      geo = this.magicBoltGeo;
      mat = this.magicBoltMat;
      arcHeight = 0.8;
      soundEngine.playMagic();
    } else if (tower.type === 'ice') {
      geo = this.iceShardGeo;
      mat = this.iceShardMat;
      arcHeight = 0.9;
      soundEngine.playIce();
    } else {
      soundEngine.playArrow();
      tower.recoil = 0.14;
    }

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    this.projectiles.push({
      type: tower.type,
      mesh,
      startX,
      startY,
      startZ,
      x: startX,
      y: startY,
      z: startZ,
      targetId: target.id,
      targetX: target.x,
      targetY: target.y + 0.9,
      targetZ: target.z,
      speed: def.projectileSpeed,
      progress: 0,
      arcHeight,
      damage: lvl.damage,
      splashRadius: lvl.splashRadius ?? 0,
      slowFactor: lvl.slowFactor ?? 1,
      slowDuration: lvl.slowDuration ?? 0,
      ownerSeat: tower.ownerSeat,
    });
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, ownerSeat: 1 | 2): void {
    if (enemy.hp <= 0) return;
    enemy.hp -= amount;
    enemy.hitFlashTimer = 0.12;

    if (enemy.hp <= 0) {
      this.enemies.delete(enemy.id);
      this.scene.remove(enemy.rig.group);
      this.enemiesSlain++;
      this.score += enemy.scoreValue;
      this.spawnBurst(
        enemy.x,
        enemy.y + 0.8,
        enemy.z,
        enemy.isBoss ? 0xffb347 : 0xf4dc7d,
        enemy.isBoss ? 22 : 8,
        enemy.isBoss ? 6.0 : 3.4,
      );
      soundEngine.playCoin();

      if (this.mode === 'solo') {
        this.coinsP1 += enemy.reward;
      } else {
        // Co-op shared reward: killer gets full reward, partner gets 45% assist bonus
        const assist = Math.max(4, Math.round(enemy.reward * 0.45));
        if (ownerSeat === 1) {
          this.coinsP1 += enemy.reward;
          this.coinsP2 += assist;
          this.killsP1++;
        } else {
          this.coinsP2 += enemy.reward;
          this.coinsP1 += assist;
          this.killsP2++;
        }
      }
      if (enemy.isBoss) {
        this.shakeStrength = Math.max(this.shakeStrength, 0.42);
      }
    }
  }

  private stepSimulation(dt: number): void {
    const simDt = dt * this.speed;

    // 1. Spawn queue & wave timer (host / solo / local-demo only)
    if (this.isHost || this.mode !== 'online') {
      if (this.waveActive) {
        this.waveElapsed += simDt;
        while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnAt <= this.waveElapsed) {
          const item = this.spawnQueue.shift()!;
          this.spawnEnemy(item.type, item.laneOffset);
        }
        // Check wave completion
        if (this.spawnQueue.length === 0 && this.enemies.size === 0 && this.castleHp > 0) {
          this.waveActive = false;
          const waveDef = WAVE_DEFS[this.wave - 1];
          const bonus = waveDef?.rewardBonus ?? 50;
          if (this.mode === 'solo') {
            this.coinsP1 += bonus;
          } else {
            const each = Math.round(bonus * 0.72);
            this.coinsP1 += each;
            this.coinsP2 += each;
          }
          this.score += bonus * 2;
          soundEngine.playUpgrade();

          if (this.wave >= GAME_CONSTANTS.MAX_WAVES) {
            this.screenState = 'victory';
            soundEngine.playVictory();
            this.emitHudSnapshot();
            this.pushOnlineStateIfHost(true);
            return;
          }
          this.wave++;
          this.nextWaveCountdown = 9.0;
          this.showBanner(`Wave Cleared! +${bonus}g`, false, 2.2);
          this.pushOnlineStateIfHost(true);
        }
      } else if (this.nextWaveCountdown > 0 && this.wave <= GAME_CONSTANTS.MAX_WAVES) {
        this.nextWaveCountdown = Math.max(0, this.nextWaveCountdown - dt);
        if (this.nextWaveCountdown <= 0) {
          this.triggerNextWave();
        }
      }
    }

    // 2. Move enemies along winding path
    for (const enemy of Array.from(this.enemies.values())) {
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - simDt);
        if (enemy.slowTimer <= 0) enemy.slowFactor = 1;
      }
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }

      if (this.isHost || this.mode !== 'online') {
        const effSpeed = enemy.baseSpeed * enemy.slowFactor;
        enemy.progress += (effSpeed / this.pathLength) * simDt;
        if (enemy.progress >= 1) {
          this.enemies.delete(enemy.id);
          this.scene.remove(enemy.rig.group);
          this.castleHp = Math.max(0, this.castleHp - enemy.castleDamage);
          this.castleFlashTimer = 0.28;
          this.shakeStrength = Math.max(this.shakeStrength, 0.35);
          soundEngine.playCastleHit();
          this.spawnBurst(GAME_CONSTANTS.CASTLE_POS.x - 3.2, 1.5, 0, 0xe85a4f, 12, 4.0);
          if (this.castleHp <= 0) {
            this.screenState = 'defeat';
            soundEngine.playDefeat();
            this.emitHudSnapshot();
            this.pushOnlineStateIfHost(true);
            return;
          }
          continue;
        }
      } else {
        // Guest smoothly interpolates toward authoritative host progress
        enemy.progress = THREE.MathUtils.damp(enemy.progress, enemy.targetProgress, 7, dt);
      }

      const clampedT = THREE.MathUtils.clamp(enemy.progress, 0, 1);
      this.pathCurve.getPointAt(clampedT, _v1);
      this.pathCurve.getTangentAt(clampedT, _v2).normalize();
      _v3.crossVectors(_v2, _up).normalize();

      enemy.x = _v1.x + _v3.x * enemy.laneOffset;
      enemy.z = _v1.z + _v3.z * enemy.laneOffset;
      enemy.bobPhase += simDt * (enemy.isBoss ? 4.2 : 9.0) * enemy.slowFactor;
      const bob = Math.abs(Math.sin(enemy.bobPhase)) * (enemy.flyHeight > 0 ? 0.24 : 0.14);
      enemy.y = enemy.flyHeight;

      enemy.rig.group.position.set(enemy.x, 0.06, enemy.z);
      enemy.rig.body.position.y = enemy.y + bob;
      enemy.rig.body.rotation.y = Math.atan2(_v2.x, _v2.z);

      if (enemy.rig.leftWing && enemy.rig.rightWing) {
        const flap = Math.sin(enemy.bobPhase * 1.4) * 0.45;
        enemy.rig.leftWing.rotation.z = flap;
        enemy.rig.rightWing.rotation.z = -flap;
      }

      // HP bar scaling & color
      const pct = THREE.MathUtils.clamp(enemy.hp / Math.max(1, enemy.maxHp), 0, 1);
      const maxBarW = enemy.isBoss ? 2.66 : 1.15;
      enemy.rig.hpFill.scale.x = Math.max(0.01, maxBarW * pct);
      enemy.rig.hpFillMat.color.setHex(
        enemy.isBoss ? 0xef4444 : pct > 0.55 ? 0x4ad674 : pct > 0.28 ? 0xf2bf4d : 0xe84d4d,
      );

      // Tint for hit flash or frost slow
      for (let i = 0; i < enemy.rig.tintMeshes.length; i++) {
        const m = enemy.rig.tintMeshes[i];
        const mMat = m.material as THREE.MeshStandardMaterial;
        if (enemy.hitFlashTimer > 0) {
          mMat.emissive.setHex(0xffffff);
          mMat.emissiveIntensity = 0.55;
        } else if (enemy.slowTimer > 0) {
          mMat.emissive.setHex(0x3ba8e0);
          mMat.emissiveIntensity = 0.38;
        } else {
          mMat.emissive.setHex(0x000000);
          mMat.emissiveIntensity = 0;
        }
      }
    }

    // 3. Towers aim & fire automatically
    for (const tower of this.towers.values()) {
      const def = TOWER_DEFS[tower.type];
      const lvl = def.levels[tower.level - 1];
      tower.cooldown = Math.max(0, tower.cooldown - simDt);

      if (tower.recoil > 0) {
        tower.recoil = THREE.MathUtils.damp(tower.recoil, 0, 14, dt);
        tower.rig.turret.position.y =
          (tower.type === 'cannon' ? 2.02 : 2.38) - tower.recoil * 0.2;
      }

      if (tower.rig.crystal) {
        tower.rig.crystal.rotation.y += dt * (tower.type === 'magic' ? 1.8 : 0.7);
        if (tower.type === 'magic') {
          tower.rig.crystal.position.y = 3.25 + Math.sin(this.animTime * 2.6 + tower.padId) * 0.14;
        }
      }
      if (tower.rig.ring) {
        tower.rig.ring.rotation.z += dt * 1.4;
      }

      // Target enemy furthest along the path inside range
      let best: EnemyEntity | null = null;
      let bestProg = -1;
      for (const e of this.enemies.values()) {
        const dist = Math.hypot(e.x - tower.x, e.z - tower.z);
        if (dist <= lvl.range && e.progress > bestProg) {
          best = e;
          bestProg = e.progress;
        }
      }

      if (best) {
        const aimAngle = Math.atan2(best.x - tower.x, best.z - tower.z);
        tower.rig.turret.rotation.y = aimAngle;
        if (tower.cooldown <= 0 && (this.isHost || this.mode !== 'online')) {
          tower.cooldown = 1 / lvl.fireRate;
          this.fireTower(tower, best);
        } else if (tower.cooldown <= 0 && this.mode === 'online' && !this.isHost) {
          // Purely visual projectile fire on guest clients (damage stays host-authoritative)
          tower.cooldown = 1 / lvl.fireRate;
          this.fireTower(tower, best);
        }
      }
    }

    // 4. Advance projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const liveTarget = this.enemies.get(p.targetId);
      if (liveTarget) {
        p.targetX = liveTarget.x;
        p.targetY = liveTarget.y + 0.85;
        p.targetZ = liveTarget.z;
      }

      const distTotal = Math.max(
        0.5,
        Math.hypot(p.targetX - p.startX, p.targetZ - p.startZ),
      );
      p.progress += (p.speed / distTotal) * simDt;

      if (p.progress >= 1) {
        // Impact!
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);

        if (p.type === 'cannon') {
          this.spawnBurst(p.targetX, p.targetY, p.targetZ, 0xff9b42, 10, 4.5);
          this.spawnShockRing(p.targetX, p.targetZ, p.splashRadius, 0xffa64d);
          this.shakeStrength = Math.max(this.shakeStrength, 0.08);
        } else if (p.type === 'ice') {
          this.spawnBurst(p.targetX, p.targetY, p.targetZ, 0x8be9ff, 7, 2.8);
          this.spawnShockRing(p.targetX, p.targetZ, p.splashRadius, 0x62d4ff);
        } else if (p.type === 'magic') {
          this.spawnBurst(p.targetX, p.targetY, p.targetZ, 0xb884ff, 6, 2.6);
        }

        if (this.isHost || this.mode !== 'online') {
          if (p.splashRadius > 0) {
            for (const e of Array.from(this.enemies.values())) {
              const d = Math.hypot(e.x - p.targetX, e.z - p.targetZ);
              if (d <= p.splashRadius) {
                if (p.slowDuration > 0) {
                  e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
                  e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
                }
                this.damageEnemy(e, p.damage, p.ownerSeat);
              }
            }
          } else if (liveTarget) {
            this.damageEnemy(liveTarget, p.damage, p.ownerSeat);
          }
        }
        continue;
      }

      const t = p.progress;
      p.x = THREE.MathUtils.lerp(p.startX, p.targetX, t);
      p.z = THREE.MathUtils.lerp(p.startZ, p.targetZ, t);
      p.y =
        THREE.MathUtils.lerp(p.startY, p.targetY, t) +
        4 * p.arcHeight * t * (1 - t);

      _v4.set(p.x - p.mesh.position.x, p.y - p.mesh.position.y, p.z - p.mesh.position.z);
      p.mesh.position.set(p.x, p.y, p.z);
      if (_v4.lengthSq() > 0.0001) {
        p.mesh.lookAt(p.x + _v4.x, p.y + _v4.y, p.z + _v4.z);
      }
    }

    // 5. Particles & shock rings
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += dt * 6;
      pt.mesh.rotation.y += dt * 4;
      const frac = pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(THREE.MathUtils.lerp(pt.startScale, pt.endScale, frac));
    }

    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const sr = this.shockRings[i];
      sr.life += dt;
      if (sr.life >= sr.maxLife) {
        this.scene.remove(sr.mesh);
        sr.mat.dispose();
        this.shockRings.splice(i, 1);
        continue;
      }
      const frac = sr.life / sr.maxLife;
      sr.mesh.scale.setScalar(THREE.MathUtils.lerp(0.25, sr.maxRadius, frac));
      sr.mat.opacity = 0.72 * (1 - frac);
    }
  }

  private animateAmbientWorld(dt: number): void {
    this.animTime += dt;

    // Gentle scrolling moat water
    this.textures.waterMap.offset.y -= dt * 0.12;

    // Waving castle banners & flickering gatehouse braziers
    for (let i = 0; i < this.castle.banners.length; i++) {
      const b = this.castle.banners[i];
      b.rotation.y = Math.sin(this.animTime * 2.8 + i) * 0.18;
    }
    for (let i = 0; i < this.castle.flames.length; i++) {
      const fl = this.castle.flames[i];
      const s = 0.88 + Math.sin(this.animTime * 11 + i * 2) * 0.16;
      fl.scale.set(1, s, 1);
    }

    // Castle hit red gate flash
    if (this.castleFlashTimer > 0) {
      this.castleFlashTimer = Math.max(0, this.castleFlashTimer - dt);
      this.castle.gateFlash.color.setHex(this.castleFlashTimer > 0 ? 0xff4538 : 0x3b2316);
    }

    // Swirling spawn portal ring
    this.portal.ring.rotation.z += dt * 1.1;
    const pulse = 0.94 + Math.sin(this.animTime * 3.0) * 0.06;
    this.portal.core.scale.setScalar(pulse);

    // Subtle banner & toast timers
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = '';
    }
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastText = '';
    }
  }

  private updateCamera(dt: number): void {
    if (this.screenState === 'menu') {
      // Majestic sweeping showcase orbit around the medieval valley on main menu
      this.targetYaw = Math.sin(this.animTime * 0.14) * 0.36;
      this.targetPitch = 0.62 + Math.sin(this.animTime * 0.1) * 0.06;
      this.targetDist = 33.5;
      this.targetFocus.set(3.0, 0.8, 0.0);
    }

    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.targetYaw, 6, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, this.targetPitch, 6, dt);
    this.camDist = THREE.MathUtils.damp(this.camDist, this.targetDist, 6, dt);
    this.camFocus.x = THREE.MathUtils.damp(this.camFocus.x, this.targetFocus.x, 7, dt);
    this.camFocus.y = THREE.MathUtils.damp(this.camFocus.y, this.targetFocus.y, 7, dt);
    this.camFocus.z = THREE.MathUtils.damp(this.camFocus.z, this.targetFocus.z, 7, dt);

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeStrength > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeStrength * 1.4;
      shakeY = (Math.random() - 0.5) * this.shakeStrength * 1.4;
      this.shakeStrength = THREE.MathUtils.damp(this.shakeStrength, 0, 10, dt);
    } else {
      this.shakeStrength = 0;
    }

    this.camera.position.set(
      this.camFocus.x + Math.sin(this.camYaw) * horiz + shakeX,
      this.camFocus.y + vert + shakeY,
      this.camFocus.z + Math.cos(this.camYaw) * horiz,
    );
    this.camera.lookAt(this.camFocus);
  }

  private pushOnlineStateIfHost(force = false): void {
    if (this.mode !== 'online' || !this.isHost || !this.callbacks.onOnlineStatePush) return;
    if (!force && this.netSyncTimer < 0.28) return;
    this.netSyncTimer = 0;

    const enemiesPayload: Record<string, EnemySnapshot> = {};
    let bossName = '';
    let bossHp = 0;
    let bossMaxHp = 0;

    for (const e of this.enemies.values()) {
      enemiesPayload[e.id] = {
        id: e.id,
        type: e.type,
        progress: Number(e.progress.toFixed(4)),
        hp: Math.max(0, Math.round(e.hp)),
        maxHp: e.maxHp,
        slowed: e.slowTimer > 0,
        laneOffset: e.laneOffset,
      };
      if (e.isBoss && e.hp > bossHp) {
        bossName = ENEMY_DEFS[e.type].name;
        bossHp = Math.max(0, Math.round(e.hp));
        bossMaxHp = e.maxHp;
      }
    }

    this.callbacks.onOnlineStatePush({
      wave: this.wave,
      castleHp: this.castleHp,
      score: this.score,
      waveActive: this.waveActive,
      speed: this.speed,
      enemiesRemaining: this.enemies.size + this.spawnQueue.length,
      enemiesSlain: this.enemiesSlain,
      nextWaveCountdown: Math.round(this.nextWaveCountdown * 10) / 10,
      bossName,
      bossHp,
      bossMaxHp,
      enemies: enemiesPayload,
      coinsP1: this.coinsP1,
      coinsP2: this.coinsP2,
      killsP1: this.killsP1,
      killsP2: this.killsP2,
      status:
        this.screenState === 'paused' ||
        this.screenState === 'victory' ||
        this.screenState === 'defeat'
          ? this.screenState
          : 'playing',
    });
  }

  private emitHudSnapshot(): void {
    const waveDef = WAVE_DEFS[Math.min(WAVE_DEFS.length - 1, Math.max(0, this.wave - 1))];
    let bossName = '';
    let bossHp = 0;
    let bossMaxHp = 0;
    for (const e of this.enemies.values()) {
      if (e.isBoss && e.hp > bossHp) {
        bossName = ENEMY_DEFS[e.type].name;
        bossHp = Math.max(0, Math.round(e.hp));
        bossMaxHp = e.maxHp;
      }
    }

    let selectedPad: SelectedPadInfo | null = null;
    if (this.selectedPadId !== null) {
      const pad = BUILD_PADS.find((p) => p.id === this.selectedPadId);
      if (pad) {
        const tower = this.towers.get(pad.id);
        if (tower) {
          const def = TOWER_DEFS[tower.type];
          const curLvl = def.levels[tower.level - 1];
          const nextLvl =
            tower.level === 1 ? def.levels[1] : tower.level === 2 ? def.levels[2] : undefined;
          selectedPad = {
            padId: pad.id,
            x: pad.x,
            z: pad.z,
            tower: {
              type: tower.type,
              level: tower.level,
              ownerSeat: tower.ownerSeat,
              ownerUid: tower.ownerUid,
              spent: tower.spent,
              refund: Math.round(tower.spent * GAME_CONSTANTS.SELL_REFUND_RATIO),
              upgradeCost: getUpgradeCost(tower.type, tower.level),
              damage: curLvl.damage,
              range: curLvl.range,
              fireRate: curLvl.fireRate,
              nextDamage: nextLvl?.damage,
              nextRange: nextLvl?.range,
            },
          };
        } else {
          selectedPad = { padId: pad.id, x: pad.x, z: pad.z };
        }
      }
    }

    const mySeat = this.mode === 'local-demo' ? this.activeSeat : this.localSeat;
    const otherSeat: 1 | 2 = mySeat === 1 ? 2 : 1;

    this.callbacks.onHudUpdate({
      screenState: this.screenState,
      mode: this.mode,
      wave: this.wave,
      maxWaves: GAME_CONSTANTS.MAX_WAVES,
      waveActive: this.waveActive,
      waveTitle: waveDef?.title ?? '',
      castleHp: this.castleHp,
      maxCastleHp: GAME_CONSTANTS.MAX_CASTLE_HP,
      coins: this.getCoinsForSeat(mySeat),
      partnerCoins: this.getCoinsForSeat(otherSeat),
      activeSeat: mySeat,
      score: this.score,
      enemiesRemaining: this.enemies.size + this.spawnQueue.length,
      enemiesSlain: this.enemiesSlain,
      towersBuilt: this.towers.size,
      speed: this.speed,
      nextWaveCountdown: Math.ceil(this.nextWaveCountdown),
      bossName,
      bossHp,
      bossMaxHp,
      bannerText: this.bannerText,
      bannerIsBoss: this.bannerIsBoss,
      selectedPad,
      toastText: this.toastText,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.contextLost) {
      this.animateAmbientWorld(dt);
      if (this.screenState === 'playing') {
        this.stepSimulation(dt);
        this.netSyncTimer += dt;
        this.pushOnlineStateIfHost(false);
      }
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.12) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDownBound);
    el.removeEventListener('pointermove', this.handlePointerMoveBound);
    el.removeEventListener('pointerup', this.handlePointerUpBound);
    el.removeEventListener('pointercancel', this.handlePointerUpBound);
    el.removeEventListener('wheel', this.handleWheelBound);
    el.removeEventListener('webglcontextlost', this.handleContextLostBound);
    el.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.clearDynamicEntities();
    this.arrowGeo.dispose();
    this.cannonballGeo.dispose();
    this.magicBoltGeo.dispose();
    this.iceShardGeo.dispose();
    this.particleGeo.dispose();
    this.ringGeo.dispose();
    this.arrowMat.dispose();
    this.cannonballMat.dispose();
    this.magicBoltMat.dispose();
    this.iceShardMat.dispose();
    for (const m of this.particleMatCache.values()) m.dispose();
    this.textures.dispose();
    this.mats.dispose();
    this.renderer.dispose();
  }
}
