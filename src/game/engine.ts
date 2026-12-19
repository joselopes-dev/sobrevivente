import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AmazonAudioEngine } from './audio';
import { CHAPTERS, DOCUMENTS, getChapterById, ITEMS, RECIPES } from './data';
import {
  createAnimalModel,
  createCampfire,
  createIndigenousVillage,
  createLegendEntity,
  createNpcElder,
  createPlaneWreck,
  createPlayerModel,
  createRadioTower,
  createRaft,
  createRescueHelicopter,
  createResearchStation,
  createResourceMesh,
  createRiversideTown,
  createShelter,
  createWaterfallCave,
  PlayerRig,
} from './models';
import { createInitialSave, loadSave, writeSave } from './persistence';
import { createTextureLibrary, TextureLibrary } from './textures';
import {
  AnimalSpecies,
  ChapterDef,
  ChapterPropPlacement,
  EquipmentId,
  GameScreen,
  GameSettings,
  HudSnapshot,
  ItemId,
  MinimapEntity,
  ObjectiveState,
  SaveData,
  WeatherType,
} from './types';

// Reusable math objects (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface WorldProp {
  id: string;
  def: ChapterPropPlacement;
  group: THREE.Group;
  beacon?: THREE.Mesh;
  active: boolean;
  interacted: boolean;
}

interface AnimalEntity {
  id: string;
  species: AnimalSpecies;
  group: THREE.Group;
  legs: THREE.Object3D[];
  tail: THREE.Object3D | null;
  head: THREE.Object3D | null;
  wings: THREE.Object3D[];
  segments: THREE.Object3D[];
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  patrolRadius: number;
  targetX: number;
  targetZ: number;
  aggressive: boolean;
  state: 'patrol' | 'chase' | 'flee' | 'swim' | 'fly';
  hp: number;
  speed: number;
  animPhase: number;
  attackCooldown: number;
  fleeTimer: number;
  alive: boolean;
}

interface PlacedStructure {
  kind: 'abrigo' | 'fogueira' | 'armadilha' | 'jangada';
  group: THREE.Group;
  x: number;
  z: number;
  y: number;
}

interface ArrowProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface ObstacleCollider {
  x: number;
  z: number;
  r: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class AmazonGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: TextureLibrary;
  private audio = new AmazonAudioEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private chapterGroup = new THREE.Group();
  private playerRig: PlayerRig;

  private save: SaveData;
  private screen: GameScreen = 'menu';
  private chapter: ChapterDef = CHAPTERS[0];
  private weather: WeatherType = 'clear';
  private hour = 16.5;

  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVelY = 0;
  private playerYaw = 0;
  private camYaw = Math.PI;
  private camPitch = 0.34;
  private camDist = 6.2;
  private isGrounded = true;
  private inWater = false;
  private onRaft = false;
  private isClimbing = false;
  private isCrouching = false;
  private isSprinting = false;
  private attackTimer = 0;
  private gatherTimer = 0;
  private footstepTimer = 0;
  private animTime = 0;
  private chapterElapsed = 0;
  private hudEmitTimer = 0;
  private autoSaveTimer = 0;
  private lightningTimer = 6;
  private lightningFlash = 0;
  private deathReason = '';
  private rescueProgress = 0;

  // Input state
  private keys = new Set<string>();
  private mobileMove = { x: 0, y: 0 };
  private mobileSprint = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // World entities
  private props: WorldProp[] = [];
  private animals: AnimalEntity[] = [];
  private structures: PlacedStructure[] = [];
  private colliders: ObstacleCollider[] = [];
  private arrows: ArrowProjectile[] = [];
  private objectiveStates: ObjectiveState[] = [];
  private waterMesh: THREE.Mesh | null = null;
  private rainPoints: THREE.Points | null = null;
  private fireflyPoints: THREE.Points | null = null;
  private legendEntity: THREE.Group | null = null;
  private legendTriggered = false;
  private legendTimer = 0;
  private helicopter: { group: THREE.Group; rotor: THREE.Object3D; tailRotor: THREE.Object3D } | null = null;
  private raftEntity: THREE.Group | null = null;
  private raftX = 0;
  private raftZ = 0;
  private raftYaw = 0;
  private smokeParticles: THREE.Mesh[] = [];
  private smokeOrigin = new THREE.Vector3();
  private hasSmoke = false;

  // Narrative / feedback
  private activeDialogueQueue: { speaker: string; text: string; kind: 'narracao' | 'dialogo' | 'documento' | 'lenda' }[] = [];
  private activeDialogueIndex = 0;
  private toast: { id: number; text: string; tone: 'info' | 'warn' | 'good' | 'myth' } | null = null;
  private toastTimer = 0;
  private toastCounter = 0;
  private dangerAlert: string | null = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private modalOpen = false;
  private rainCycleTimer = 45;
  private trapCooldown = 0;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareWebGL();

    const loaded = loadSave();
    this.save = loaded || createInitialSave();
    this.chapter = getChapterById(this.save.currentChapter);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.save.settings.graphicsQuality === 'alta' ? 2 : 1.35)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.save.settings.graphicsQuality !== 'leve';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(this.chapter.skyHorizon, this.chapter.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(this.chapter.skyHorizon);

    // Mandatory studio environment map for PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.tex = createTextureLibrary(maxAniso);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      260
    );

    // Balanced 3-point lighting rig (warm sun + cool sky/ground fill + rim)
    this.hemiLight = new THREE.HemisphereLight('#9ec7d9', '#3b4528', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffdfb0', 2.2);
    this.sunLight.position.set(36, 48, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 140;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#6b9cb0', 0.55);
    this.rimLight.position.set(-28, 18, -32);
    this.scene.add(this.rimLight);

    this.scene.add(this.chapterGroup);

    // Protagonist rig
    this.playerRig = createPlayerModel(this.tex);
    this.scene.add(this.playerRig.root);
    this.updateEquippedVisual();

    // Audio settings
    this.audio.setSettings(
      this.save.settings.audioEnabled,
      this.save.settings.musicVolume,
      this.save.settings.sfxVolume
    );

    // Build initial preview world (Chapter 1 or saved chapter)
    this.loadChapter(this.save.currentChapter, false);
    this.screen = 'menu';

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot();
    this.tick();
  }

  // ---------- TERRAIN HEIGHT FUNCTION ----------
  public groundHeightAt(x: number, z: number): number {
    const ch = this.chapter;
    // Keep dry land positively elevated so the river plane (y = -0.15) never floods inland props
    let h =
      1.05 +
      Math.sin(x * 0.045) * 0.48 +
      Math.cos(z * 0.04) * 0.48 +
      Math.sin((x + z) * 0.022) * 0.42;

    // Gentle flattening near spawn/landmarks
    const distCenter = Math.hypot(x, z);
    if (distCenter < 18) {
      h = THREE.MathUtils.lerp(0.65, h, THREE.MathUtils.smoothstep(distCenter, 6, 18));
    }

    // Ensure dry land never dips beneath the water level outside carved river channels
    h = Math.max(0.32, h);

    // Chapter 8 climbable waterfall trail elevation north
    if (ch.biome === 'cavern_trail' && z < -18) {
      h += Math.min(4.8, (-18 - z) * 0.24);
    }

    // River carving (strictly inside river channel + sloping banks)
    if (ch.riverConfig.enabled) {
      const coord = ch.riverConfig.direction === 'z' ? x : z;
      const dist = Math.abs(coord - ch.riverConfig.centerX);
      const halfW = ch.riverConfig.width * 0.5;
      if (dist < halfW + 5) {
        const bankT = THREE.MathUtils.smoothstep(dist, halfW * 0.52, halfW + 5);
        h = THREE.MathUtils.lerp(-ch.riverConfig.depth, h, bankT);
      }
    }

    // Outer perimeter natural hills (so outdoor world never drops off)
    const edgeDist = Math.hypot(x, z);
    const r = ch.worldRadius;
    if (edgeDist > r - 6) {
      h += (edgeDist - (r - 6)) * 0.48;
    }

    return h;
  }

  private isInWaterAt(x: number, z: number): boolean {
    const rc = this.chapter.riverConfig;
    if (!rc.enabled) return false;
    const coord = rc.direction === 'z' ? x : z;
    if (Math.abs(coord - rc.centerX) > rc.width * 0.62) return false;
    return this.groundHeightAt(x, z) < -0.18;
  }

  private isNearRiverEdge(x: number, z: number): boolean {
    const rc = this.chapter.riverConfig;
    if (!rc.enabled) return false;
    const coord = rc.direction === 'z' ? x : z;
    const d = Math.abs(coord - rc.centerX);
    return d >= rc.width * 0.3 && d <= rc.width * 0.72;
  }

  private disposeChapterGroup(): void {
    const sharedTexValues = new Set<object>(Object.values(this.tex));
    this.chapterGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const matAny = m as unknown as Record<string, unknown>;
          if (matAny.map && !sharedTexValues.has(matAny.map as object)) {
            (matAny.map as THREE.Texture).dispose?.();
          }
          m.dispose?.();
        });
      }
    });
    while (this.chapterGroup.children.length > 0) {
      this.chapterGroup.remove(this.chapterGroup.children[0]);
    }
  }

  // ---------- CHAPTER BUILDER ----------
  public loadChapter(chapterId: number, enterIntro = true): void {
    const ch = getChapterById(chapterId);
    this.chapter = ch;
    this.save.currentChapter = ch.id;
    this.weather = ch.weather;
    this.hour = ch.startHour;
    this.chapterElapsed = 0;
    this.deathReason = '';
    this.rescueProgress = 0;
    this.legendTriggered = false;
    this.legendTimer = 0;
    this.rainCycleTimer = 42;
    this.trapCooldown = 0;
    this.keys.clear();
    this.mobileMove.x = 0;
    this.mobileMove.y = 0;
    this.mobileSprint = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.inWater = false;
    this.isClimbing = false;
    this.isGrounded = true;
    this.playerVelY = 0;
    this.attackTimer = 0;
    this.gatherTimer = 0;
    this.dangerAlert = null;
    this.activeDialogueQueue = [];
    this.activeDialogueIndex = 0;

    // Properly dispose previous chapter GPU resources before clearing
    this.disposeChapterGroup();
    this.props = [];
    this.animals = [];
    this.structures = [];
    this.colliders = [];
    this.arrows = [];
    this.smokeParticles = [];
    this.hasSmoke = false;
    this.waterMesh = null;
    this.rainPoints = null;
    this.fireflyPoints = null;
    this.legendEntity = null;
    this.helicopter = null;
    this.raftEntity = null;
    this.onRaft = false;

    this.fog.density = ch.fogDensity;
    this.fog.color.set(ch.skyHorizon);
    this.scene.background = new THREE.Color(ch.skyHorizon);

    // 1. Extended Terrain Mesh
    const size = ch.worldRadius * 2 + 80;
    const segs = 64;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.groundHeightAt(x, z);
      pos.setY(i, y);

      if (ch.biome === 'cavern_trail') {
        _color.set(y < 0.2 ? '#4d5c55' : y > 2.2 ? '#59615a' : '#3a4a39');
      } else if (y < 0.05) {
        _color.set('#a8916b'); // sandy riverbank
      } else if (ch.biome === 'myth_grove') {
        _color.set('#283b27');
      } else {
        _color.set(y > 2.5 ? '#3e542a' : '#344c26');
      }
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainTex = ch.biome === 'cavern_trail' ? this.tex.groundCave : this.tex.groundForest;
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.chapterGroup.add(terrain);

    // 2. River Water Surface
    if (ch.riverConfig.enabled) {
      const wGeo = new THREE.PlaneGeometry(size, size, 1, 1);
      wGeo.rotateX(-Math.PI / 2);
      const wMat = new THREE.MeshPhysicalMaterial({
        color: ch.weather === 'storm' ? '#162b2c' : '#1e4a44',
        map: this.tex.water,
        roughness: 0.16,
        metalness: 0.15,
        transparent: true,
        opacity: 0.84,
      });
      this.waterMesh = new THREE.Mesh(wGeo, wMat);
      this.waterMesh.position.y = -0.15;
      this.waterMesh.receiveShadow = true;
      this.chapterGroup.add(this.waterMesh);

      // Add Vitória-régia giant lily pads on calm edges
      const padMat = new THREE.MeshStandardMaterial({ color: '#3b6e2f', roughness: 0.72 });
      const padGeo = new THREE.CylinderGeometry(1.1, 1.0, 0.06, 12);
      for (let i = 0; i < 14; i++) {
        const along = (Math.random() - 0.5) * ch.worldRadius * 1.4;
        const offset = (i % 2 === 0 ? 1 : -1) * (ch.riverConfig.width * 0.36);
        const lx = ch.riverConfig.direction === 'z' ? ch.riverConfig.centerX + offset : along;
        const lz = ch.riverConfig.direction === 'z' ? along : ch.riverConfig.centerX + offset;
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(lx, -0.11, lz);
        pad.scale.setScalar(0.75 + Math.random() * 0.65);
        this.chapterGroup.add(pad);
      }
    }

    // 3. Instanced Amazonian Rainforest (trees, canopies, palms, ferns, rocks)
    this.buildJungleFoliage(ch);

    // 4. Chapter Props, Landmarks, Collectibles, Documents, Reach Zones
    for (const def of ch.placements) {
      this.spawnProp(def);
    }

    // 5. Raft ready on Chapter 9
    if (ch.startWithRaft) {
      this.raftEntity = createRaft(this.tex);
      this.raftX = -19.5;
      this.raftZ = 10;
      this.raftYaw = Math.PI / 2;
      this.raftEntity.position.set(this.raftX, -0.12, this.raftZ);
      this.raftEntity.rotation.y = this.raftYaw;
      this.chapterGroup.add(this.raftEntity);
    }

    // 6. Wildlife AI Entities
    ch.animals.forEach((sp, idx) => {
      for (let k = 0; k < sp.count; k++) {
        const angle = (k / Math.max(1, sp.count)) * Math.PI * 2;
        const ax = sp.x + Math.cos(angle) * (sp.count > 1 ? 3.5 : 0);
        const az = sp.z + Math.sin(angle) * (sp.count > 1 ? 3.5 : 0);
        this.spawnAnimal(sp.species, ax, az, sp.patrolRadius, sp.aggressive, `${sp.species}_${idx}_${k}`);
      }
    });

    // 7. Mythological Legend Entity
    if (ch.legend) {
      this.legendEntity = createLegendEntity(ch.legend.type);
      const ly = ch.legend.type === 'cobra_grande' ? -0.4 : this.groundHeightAt(ch.legend.x, ch.legend.z);
      this.legendEntity.position.set(ch.legend.x, ly, ch.legend.z);
      this.legendEntity.visible = ch.legend.type === 'curupira';
      this.chapterGroup.add(this.legendEntity);
    }

    // 8. Rescue Helicopter (Chapter 10)
    if (ch.id === 10) {
      this.helicopter = createRescueHelicopter();
      this.helicopter.group.position.set(-120, 42, -90);
      this.chapterGroup.add(this.helicopter.group);
    }

    // 9. Atmospheric Rain & Fireflies
    this.buildAtmosphereParticles();

    // 10. Objectives
    this.objectiveStates = ch.objectives.map((o) => ({
      ...o,
      currentCount: 0,
      completed: false,
    }));

    // 11. Place Player
    this.playerX = ch.spawn.x;
    this.playerZ = ch.spawn.z;
    this.playerY = Math.max(this.groundHeightAt(this.playerX, this.playerZ), -0.15);
    this.playerYaw = ch.spawn.yaw;
    this.camYaw = ch.spawn.yaw + Math.PI;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.updateEquippedVisual();

    // Check pre-existing items in inventory for collect objectives? No, fresh progress per chapter except keep gear.
    this.syncLighting(0);

    if (enterIntro) {
      this.screen = 'intro';
      this.activeDialogueQueue = ch.introNarration.map((t) => ({
        speaker: ch.title,
        text: t,
        kind: 'narracao' as const,
      }));
      this.activeDialogueIndex = 0;
    }

    this.persistSave();
    this.emitSnapshot();
  }

  private buildJungleFoliage(ch: ChapterDef): void {
    const treeCount = 155;
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 12, 7);
    trunkGeo.translate(0, 6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ map: this.tex.bark, roughness: 0.94 });

    const canopyGeo = new THREE.DodecahedronGeometry(3.4, 1);
    canopyGeo.scale(1.15, 0.72, 1.15);
    const canopyMat = new THREE.MeshStandardMaterial({ map: this.tex.leaf, roughness: 0.88 });

    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({ map: this.tex.rock, roughness: 0.92 });

    const bushGeo = new THREE.IcosahedronGeometry(0.85, 0);
    bushGeo.scale(1.25, 0.65, 1.25);
    const bushMat = new THREE.MeshStandardMaterial({ color: '#2b5e29', roughness: 0.9 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunks.castShadow = !this.isSoftwareGl;
    canopies.castShadow = !this.isSoftwareGl;
    trunks.receiveShadow = true;

    let tIdx = 0;
    const safeZones = [
      { x: ch.spawn.x, z: ch.spawn.z, r: 9 },
      { x: 0, z: 0, r: ch.id === 1 || ch.id === 6 || ch.id === 7 || ch.id === 10 ? 15 : 8 },
      ...ch.placements.filter((p) => p.type === 'reach_zone' || p.type === 'landmark').map((p) => ({ x: p.x, z: p.z, r: 11 })),
    ];

    for (let attempt = 0; attempt < 900 && tIdx < treeCount; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const minR = 12;
      const maxR = ch.worldRadius + 18;
      const dist = minR + Math.pow(Math.random(), 0.7) * (maxR - minR);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      // Keep river clear
      if (this.isInWaterAt(x, z)) continue;
      if (ch.riverConfig.enabled) {
        const coord = ch.riverConfig.direction === 'z' ? x : z;
        if (Math.abs(coord - ch.riverConfig.centerX) < ch.riverConfig.width * 0.5 + 3.8) continue;
      }

      if (safeZones.some((sz) => Math.hypot(x - sz.x, z - sz.z) < sz.r)) continue;

      const y = this.groundHeightAt(x, z);
      const scale = 0.78 + Math.random() * 0.68;

      _dummy.position.set(x, y - 0.15, z);
      _dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.06);
      _dummy.scale.set(scale, scale * (0.9 + Math.random() * 0.4), scale);
      _dummy.updateMatrix();
      trunks.setMatrixAt(tIdx, _dummy.matrix);

      _dummy.position.set(x, y + 10.6 * scale, z);
      _dummy.scale.set(scale * (0.95 + Math.random() * 0.4), scale, scale * (0.95 + Math.random() * 0.4));
      _dummy.updateMatrix();
      canopies.setMatrixAt(tIdx, _dummy.matrix);

      const shade = 0.78 + Math.random() * 0.36;
      _color.setRGB(shade * 0.9, shade, shade * 0.85);
      canopies.setColorAt(tIdx, _color);

      if (dist < ch.worldRadius) {
        this.colliders.push({ x, z, r: 0.58 * scale });
      }
      tIdx++;
    }
    trunks.count = tIdx;
    canopies.count = tIdx;
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.chapterGroup.add(trunks, canopies);

    // Bushes & Ferns (low undergrowth)
    const bushCount = 140;
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    let bIdx = 0;
    for (let i = 0; i < 400 && bIdx < bushCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 8 + Math.random() * (ch.worldRadius + 6);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (this.isInWaterAt(x, z)) continue;
      if (Math.hypot(x - ch.spawn.x, z - ch.spawn.z) < 5) continue;
      const y = this.groundHeightAt(x, z);
      const s = 0.65 + Math.random() * 0.95;
      _dummy.position.set(x, y + 0.2, z);
      _dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      bushes.setMatrixAt(bIdx, _dummy.matrix);
      bIdx++;
    }
    bushes.count = bIdx;
    bushes.instanceMatrix.needsUpdate = true;
    bushes.computeBoundingSphere();
    this.chapterGroup.add(bushes);

    // Rocks / boulders
    const rockCount = 55;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rIdx = 0;
    for (let i = 0; i < 200 && rIdx < rockCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * ch.worldRadius;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (this.isInWaterAt(x, z)) continue;
      if (safeZones.some((sz) => Math.hypot(x - sz.x, z - sz.z) < 6)) continue;
      const y = this.groundHeightAt(x, z);
      const s = 0.6 + Math.random() * 1.15;
      _dummy.position.set(x, y + 0.25 * s, z);
      _dummy.rotation.set(Math.random(), Math.random(), Math.random());
      _dummy.scale.set(s * 1.2, s * 0.72, s);
      _dummy.updateMatrix();
      rocks.setMatrixAt(rIdx, _dummy.matrix);
      this.colliders.push({ x, z, r: 0.9 * s });
      rIdx++;
    }
    rocks.count = rIdx;
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.chapterGroup.add(rocks);
  }

  private buildAtmosphereParticles(): void {
    // Rain particles
    const rainCount = 800;
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 60;
      rPos[i * 3 + 1] = Math.random() * 28;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({ color: '#b8d4de', size: 0.14, transparent: true, opacity: 0.55 });
    this.rainPoints = new THREE.Points(rGeo, rMat);
    this.rainPoints.visible = this.weather === 'rain' || this.weather === 'storm';
    this.chapterGroup.add(this.rainPoints);

    // Fireflies / forest spores
    const fCount = 90;
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount; i++) {
      fPos[i * 3] = (Math.random() - 0.5) * 70;
      fPos[i * 3 + 1] = 0.8 + Math.random() * 5.2;
      fPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const fMat = new THREE.PointsMaterial({
      color: this.chapter.biome === 'myth_grove' ? '#70ffbf' : '#e8d474',
      size: 0.24,
      transparent: true,
      opacity: 0.72,
    });
    this.fireflyPoints = new THREE.Points(fGeo, fMat);
    this.chapterGroup.add(this.fireflyPoints);
  }

  private spawnProp(def: ChapterPropPlacement): void {
    const group = new THREE.Group();
    const y = this.groundHeightAt(def.x, def.z);
    group.position.set(def.x, Math.max(y, def.kind === 'river_beacon' ? -0.1 : y), def.z);

    let beacon: THREE.Mesh | undefined;

    if (def.type === 'landmark') {
      if (def.kind === 'plane_wreck') {
        group.add(createPlaneWreck(this.tex));
        this.colliders.push({ x: def.x, z: def.z, r: 3.0 });
        this.smokeOrigin.set(def.x - 1.5, y + 2.2, def.z + 2.8);
        this.hasSmoke = true;
        const sMat = new THREE.MeshBasicMaterial({ color: '#474a4d', transparent: true, opacity: 0.45 });
        for (let i = 0; i < 8; i++) {
          const sm = new THREE.Mesh(new THREE.SphereGeometry(0.6 + i * 0.14, 7, 7), sMat);
          sm.position.set(this.smokeOrigin.x, this.smokeOrigin.y + i * 1.1, this.smokeOrigin.z);
          this.chapterGroup.add(sm);
          this.smokeParticles.push(sm);
        }
      } else if (def.kind === 'research_station') {
        group.add(createResearchStation(this.tex));
        this.colliders.push({ x: def.x, z: def.z, r: 3.8 });
      } else if (def.kind === 'indigenous_village') {
        group.add(createIndigenousVillage(this.tex));
      } else if (def.kind === 'riverside_town') {
        group.add(createRiversideTown(this.tex));
      } else if (def.kind === 'waterfall_cave') {
        group.add(createWaterfallCave(this.tex));
      } else if (def.kind === 'giant_tree') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 22, 10), new THREE.MeshStandardMaterial({ map: this.tex.bark, roughness: 0.94 }));
        trunk.position.y = 11;
        trunk.castShadow = true;
        group.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 1), new THREE.MeshStandardMaterial({ map: this.tex.leaf, roughness: 0.88 }));
        crown.scale.set(1.2, 0.7, 1.2);
        crown.position.y = 21;
        group.add(crown);
        this.colliders.push({ x: def.x, z: def.z, r: 2.8 });
      } else if (def.kind === 'river_beacon') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 8), new THREE.MeshStandardMaterial({ color: '#d4452b', roughness: 0.6 }));
        pole.position.y = 1.6;
        group.add(pole);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffcb47' }));
        lamp.position.y = 3.4;
        group.add(lamp);
        const light = new THREE.PointLight('#ffbf47', 4.5, 22);
        light.position.y = 3.4;
        group.add(light);
      }
    } else if (def.type === 'resource') {
      group.add(createResourceMesh(def.itemId, this.tex));
      beacon = this.createBeaconRing(def.objectiveId ? '#f0b954' : '#7dd6a6', 0.95);
      group.add(beacon);
    } else if (def.type === 'document' || def.type === 'clue') {
      const mat = new THREE.MeshStandardMaterial({
        color: def.type === 'clue' ? '#58e6bd' : '#e0cc9b',
        emissive: def.type === 'clue' ? '#1c6e58' : '#4a3d1c',
        emissiveIntensity: 0.5,
      });
      const marker = new THREE.Mesh(
        def.type === 'clue' ? new THREE.OctahedronGeometry(0.36, 0) : new THREE.BoxGeometry(0.55, 0.12, 0.42),
        mat
      );
      marker.position.y = def.type === 'clue' ? 0.65 : 0.28;
      group.add(marker);
      beacon = this.createBeaconRing(def.type === 'clue' ? '#58e6bd' : '#e0c068', 1.15);
      group.add(beacon);
    } else if (def.type === 'npc') {
      group.add(createNpcElder());
      beacon = this.createBeaconRing('#f0c854', 1.4);
      group.add(beacon);
    } else if (def.type === 'interact') {
      if (def.kind === 'radio_tower') {
        group.add(createRadioTower());
      } else if (def.kind === 'stone_altar') {
        const altar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.2), new THREE.MeshStandardMaterial({ map: this.tex.stoneGlyph, roughness: 0.7 }));
        altar.position.y = 0.9;
        group.add(altar);
      } else if (def.kind === 'water_spring') {
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.25, 14), new THREE.MeshStandardMaterial({ color: '#39a3b8', roughness: 0.15 }));
        basin.position.y = 0.08;
        group.add(basin);
      } else if (def.kind === 'signal_bonfire') {
        const logs = createCampfire(this.tex);
        logs.scale.setScalar(1.4);
        group.add(logs);
      } else {
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 0.55, 10), new THREE.MeshStandardMaterial({ color: '#a87d43', roughness: 0.9 }));
        basket.position.y = 0.3;
        group.add(basket);
      }
      beacon = this.createBeaconRing('#f0b954', 1.65);
      group.add(beacon);
    } else if (def.type === 'reach_zone') {
      beacon = this.createBeaconRing('#f2c14e', Math.min(4.8, (def.radius || 6) * 0.65));
      group.add(beacon);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.9, 10, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.y = 5;
      group.add(pillar);
    }

    this.chapterGroup.add(group);
    this.props.push({ id: def.id, def, group, beacon, active: true, interacted: false });
  }

  private createBeaconRing(color: string, radius: number): THREE.Mesh {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.78, radius, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    return ring;
  }

  private spawnAnimal(species: AnimalSpecies, x: number, z: number, patrolRadius: number, aggressive: boolean, id: string): void {
    const built = createAnimalModel(species, this.tex);
    const isAqua = species === 'piranha' || species === 'jacare';
    const isBird = species === 'arara';
    const y = isBird ? 11 + Math.random() * 5 : isAqua ? -0.35 : this.groundHeightAt(x, z);
    built.group.position.set(x, y, z);
    this.chapterGroup.add(built.group);

    this.animals.push({
      id,
      species,
      ...built,
      x,
      y,
      z,
      homeX: x,
      homeZ: z,
      yaw: Math.random() * Math.PI * 2,
      patrolRadius,
      targetX: x,
      targetZ: z,
      aggressive,
      state: isBird ? 'fly' : isAqua ? 'swim' : 'patrol',
      hp: species === 'onca' ? 60 : species === 'jacare' ? 55 : species === 'sucuri' ? 45 : 25,
      speed: species === 'onca' ? 6.2 : species === 'queixada' ? 4.4 : species === 'piranha' ? 4.0 : species === 'arara' ? 7.0 : 2.3,
      animPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0,
      fleeTimer: 0,
      alive: true,
    });
  }

  // ---------- PUBLIC ACTIONS FOR UI ----------
  public startNewGame(): void {
    this.audio.unlock();
    const keepSettings = { ...this.save.settings };
    this.save = createInitialSave();
    this.save.settings = keepSettings;
    writeSave(this.save);
    this.loadChapter(1, true);
  }

  public continueGame(): void {
    this.audio.unlock();
    this.loadChapter(this.save.currentChapter, true);
  }

  public selectChapter(chapterId: number): void {
    this.audio.unlock();
    if (chapterId > this.save.unlockedChapter) return;
    this.loadChapter(chapterId, true);
  }

  public advanceDialogue(): void {
    this.audio.unlock();
    if (this.activeDialogueIndex < this.activeDialogueQueue.length - 1) {
      this.activeDialogueIndex++;
      this.emitSnapshot();
      return;
    }
    this.activeDialogueQueue = [];
    this.activeDialogueIndex = 0;
    if (this.screen === 'intro') {
      this.screen = 'playing';
      this.showToast(`Capítulo ${this.chapter.id}: ${this.chapter.title}`, 'info');
    }
    this.emitSnapshot();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.mobileMove.x = 0;
      this.mobileMove.y = 0;
      this.isDraggingLook = false;
    }
  }

  public togglePause(force?: boolean): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      if (document.pointerLockElement) document.exitPointerLock();
      this.emitSnapshot();
    } else if (this.screen === 'paused' && force !== true) {
      this.screen = 'playing';
      this.emitSnapshot();
    }
  }

  public returnToMenu(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    this.persistSave();
    this.screen = 'menu';
    this.audio.setHelicopterActive(false);
    this.emitSnapshot();
  }

  public retryChapter(): void {
    this.audio.unlock();
    this.save.stats.health = 85;
    this.save.stats.hunger = Math.max(55, this.save.stats.hunger);
    this.save.stats.thirst = Math.max(55, this.save.stats.thirst);
    this.save.stats.energy = 85;
    this.save.stats.poisoned = 0;
    this.save.stats.injured = 0;
    this.loadChapter(this.chapter.id, false);
    this.screen = 'playing';
    this.emitSnapshot();
  }

  public nextChapter(): void {
    this.audio.unlock();
    if (this.chapter.id < 10) {
      this.loadChapter(this.chapter.id + 1, true);
    } else {
      this.screen = 'victory';
      this.emitSnapshot();
    }
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.save.settings = { ...this.save.settings, ...partial };
    this.audio.setSettings(
      this.save.settings.audioEnabled,
      this.save.settings.musicVolume,
      this.save.settings.sfxVolume
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.save.settings.graphicsQuality !== 'leve';
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.save.settings.graphicsQuality === 'alta' ? 2 : 1.35)
    );
    this.persistSave();
    this.emitSnapshot();
  }

  public upgradeSkill(skill: 'resistencia' | 'percepcao' | 'agilidade' | 'sobrevivencia'): void {
    if (this.save.skills.skillPoints <= 0) return;
    if (this.save.skills[skill] >= 10) return;
    this.save.skills[skill]++;
    this.save.skills.skillPoints--;
    this.audio.playObjective();
    this.showToast(`Habilidade aprimorada: ${skill}`, 'good');
    this.persistSave();
    this.emitSnapshot();
  }

  public equipItem(eq: EquipmentId): void {
    if (eq !== 'mao' && (this.save.inventory[eq] || 0) <= 0) return;
    this.save.equipped = eq;
    this.updateEquippedVisual();
    this.persistSave();
    this.emitSnapshot();
  }

  public useItem(itemId: ItemId): void {
    const qty = this.save.inventory[itemId] || 0;
    if (qty <= 0) return;
    const def = ITEMS[itemId];
    if (def.equippable) {
      this.equipItem(def.equippable);
      return;
    }

    let consumed = false;
    const st = this.save.stats;
    const survBonus = 1 + (this.save.skills.sobrevivencia - 1) * 0.08;
    if (itemId === 'agua') {
      st.thirst = Math.min(100, st.thirst + Math.round(42 * survBonus));
      st.temperature = THREE.MathUtils.lerp(st.temperature, 36.8, 0.35);
      this.showToast('Água potável consumida (+Sede)', 'good');
      consumed = true;
    } else if (itemId === 'fruta') {
      st.hunger = Math.min(100, st.hunger + Math.round(22 * survBonus));
      st.thirst = Math.min(100, st.thirst + 10);
      this.showToast('Fruta silvestre consumida (+Fome)', 'good');
      consumed = true;
    } else if (itemId === 'alimento') {
      st.hunger = Math.min(100, st.hunger + Math.round(44 * survBonus));
      st.energy = Math.min(100, st.energy + 25);
      this.showToast('Alimento consumido (+Fome, +Energia)', 'good');
      consumed = true;
    } else if (itemId === 'planta') {
      st.poisoned = Math.max(0, st.poisoned - Math.round(45 * survBonus));
      st.health = Math.min(100, st.health + Math.round(12 * survBonus));
      this.showToast('Erva medicinal aplicada (-Veneno, +Vida)', 'good');
      consumed = true;
    } else if (itemId === 'curativo') {
      st.health = Math.min(100, st.health + Math.round(34 * survBonus));
      st.injured = Math.max(0, st.injured - 45);
      st.poisoned = Math.max(0, st.poisoned - 35);
      this.showToast('Curativo aplicado (+Vida)', 'good');
      this.progressObjective('interact', 'heal_used', 1);
      consumed = true;
    } else if (itemId === 'kit_medico') {
      st.health = Math.min(100, st.health + 60);
      st.injured = 0;
      st.poisoned = 0;
      this.showToast('Kit médico utilizado (+60 Vida, ferimentos curados)', 'good');
      this.progressObjective('interact', 'heal_used', 1);
      consumed = true;
    } else if (itemId === 'mochila_extra') {
      this.save.maxSlots += 8;
      this.showToast('Inventário expandido (+8 espaços)', 'good');
      consumed = true;
    }

    if (consumed) {
      this.audio.playGather();
      this.removeItem(itemId, 1);
      this.persistSave();
      this.emitSnapshot();
    }
  }

  public craftRecipe(recipeId: string): boolean {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    for (const ing of recipe.ingredients) {
      if ((this.save.inventory[ing.item] || 0) < ing.qty) {
        this.showToast(`Falta ${ITEMS[ing.item].name}`, 'warn');
        return false;
      }
    }
    if (!recipe.placeInWorld) {
      const def = ITEMS[recipe.result];
      const willBeNew = (this.save.inventory[recipe.result] || 0) === 0;
      const freedSlots = recipe.ingredients.filter((ing) => (this.save.inventory[ing.item] || 0) === ing.qty).length;
      const usedSlots = Object.values(this.save.inventory).filter((q) => (q || 0) > 0).length;
      if (willBeNew && def.category !== 'missao' && usedSlots - freedSlots >= this.save.maxSlots) {
        this.showToast('Mochila cheia! Libere um espaço antes de fabricar.', 'warn');
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.removeItem(ing.item, ing.qty);
    }

    this.audio.playCraft();
    this.gatherTimer = 0.55;

    if (recipe.placeInWorld) {
      this.placeStructureInFront(recipe.placeInWorld);
      this.progressObjective('build', recipe.placeInWorld, 1);
      if (recipe.placeInWorld === 'jangada') {
        this.showToast('Jangada construída! Pressione E para embarcar.', 'good');
      } else {
        this.showToast(`${recipe.name} construída no acampamento!`, 'good');
      }
    } else {
      this.addItem(recipe.result, recipe.resultQty);
      this.showToast(`Fabricado: ${recipe.name}`, 'good');
      const eq = ITEMS[recipe.result].equippable;
      if (eq) {
        this.save.equipped = eq;
        this.updateEquippedVisual();
      }
    }

    this.progressObjective('craft', recipe.result, recipe.resultQty);
    this.gainXp(25);
    this.persistSave();
    this.emitSnapshot();
    return true;
  }

  private placeStructureInFront(kind: PlacedStructure['kind']): void {
    const fx = Math.sin(this.playerYaw) * 2.8;
    const fz = Math.cos(this.playerYaw) * 2.8;
    let sx = this.playerX + fx;
    let sz = this.playerZ + fz;
    let sy = this.groundHeightAt(sx, sz);

    let g: THREE.Group;
    if (kind === 'fogueira') {
      g = createCampfire(this.tex);
    } else if (kind === 'abrigo') {
      g = createShelter(this.tex);
    } else if (kind === 'jangada') {
      // Place raft toward water if near river
      if (this.chapter.riverConfig.enabled) {
        const rc = this.chapter.riverConfig;
        if (rc.direction === 'z') {
          sx = rc.centerX + (this.playerX < rc.centerX ? -rc.width * 0.48 : rc.width * 0.48);
          sz = this.playerZ;
        } else {
          sx = this.playerX;
          sz = rc.centerX + (this.playerZ < rc.centerX ? -rc.width * 0.48 : rc.width * 0.48);
        }
        sy = -0.12;
      }
      g = createRaft(this.tex);
      this.raftEntity = g;
      this.raftX = sx;
      this.raftZ = sz;
      this.raftYaw = Math.PI / 2;
    } else {
      g = new THREE.Group();
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: '#a89060', roughness: 0.7 })
      );
      post.position.y = 0.45;
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#c4b89f', metalness: 0.85, roughness: 0.25 })
      );
      bell.position.y = 0.9;
      g.add(post, bell);
    }

    g.position.set(sx, sy, sz);
    g.rotation.y = this.playerYaw;
    this.chapterGroup.add(g);
    this.structures.push({ kind, group: g, x: sx, z: sz, y: sy });
  }

  public addItem(id: ItemId, qty: number): boolean {
    const def = ITEMS[id];
    const current = this.save.inventory[id] || 0;
    const usedSlots = Object.values(this.save.inventory).filter((v) => (v || 0) > 0).length;
    // Enforce capacity on new non-quest item types (never soft-lock quest items)
    if (current === 0 && usedSlots >= this.save.maxSlots && def.category !== 'missao') {
      this.showToast('Inventário cheio! Use itens ou fabrique um Alforge.', 'warn');
      return false;
    }
    this.save.inventory[id] = Math.min(def.stackMax, current + qty);
    return true;
  }

  private removeItem(id: ItemId, qty: number): void {
    const next = (this.save.inventory[id] || 0) - qty;
    if (next <= 0) {
      delete this.save.inventory[id];
      if (ITEMS[id].equippable && this.save.equipped === ITEMS[id].equippable) {
        this.save.equipped = 'mao';
        this.updateEquippedVisual();
      }
    } else {
      this.save.inventory[id] = next;
    }
  }

  private updateEquippedVisual(): void {
    const eq = this.save.equipped;
    (Object.keys(this.playerRig.tools) as Exclude<EquipmentId, 'mao'>[]).forEach((k) => {
      this.playerRig.tools[k].visible = k === eq;
    });
    this.playerRig.torchLight.intensity = eq === 'tocha' ? 3.8 : 0;
  }

  // ---------- MOBILE INPUT HOOKS ----------
  public setMobileMove(x: number, y: number): void {
    this.mobileMove.x = x;
    this.mobileMove.y = y;
  }
  public setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
  }
  public toggleCrouch(): void {
    this.isCrouching = !this.isCrouching;
    this.emitSnapshot();
  }
  public triggerJump(): void {
    if (this.screen !== 'playing') return;
    if (this.isGrounded && !this.onRaft && this.save.stats.energy > 6) {
      this.playerVelY = 7.4;
      this.isGrounded = false;
      this.save.stats.energy = Math.max(0, this.save.stats.energy - 5);
    }
  }
  public rotateCamera(dx: number, dy: number): void {
    const sens = this.save.settings.mouseSensitivity * 0.0052;
    this.camYaw -= dx * sens;
    const inv = this.save.settings.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * inv, 0.14, 0.92);
  }

  // ---------- INTERACTION & COMBAT ----------
  public triggerInteract(): void {
    if (this.screen !== 'playing') return;
    this.audio.unlock();

    // 1. Board / exit raft
    if (this.raftEntity) {
      const distRaft = Math.hypot(this.playerX - this.raftX, this.playerZ - this.raftZ);
      if (this.onRaft) {
        this.onRaft = false;
        this.playerY = this.groundHeightAt(this.playerX, this.playerZ);
        this.showToast('Você desembarcou da jangada.', 'info');
        this.emitSnapshot();
        return;
      } else if (distRaft < 4.5) {
        this.onRaft = true;
        this.progressObjective('interact', 'board_raft', 1);
        this.showToast('Navegando na jangada! Use WASD para remar.', 'good');
        this.emitSnapshot();
        return;
      }
    }

    // 2. Rest at placed shelter or campfire
    for (const s of this.structures) {
      if (Math.hypot(this.playerX - s.x, this.playerZ - s.z) < 3.4) {
        if (s.kind === 'abrigo') {
          this.save.stats.sleep = Math.min(100, this.save.stats.sleep + 55);
          this.save.stats.energy = Math.min(100, this.save.stats.energy + 55);
          this.save.stats.health = Math.min(100, this.save.stats.health + 15);
          this.hour = (this.hour + 2.5) % 24;
          this.showToast('Descansou no abrigo (+Sono, +Energia, +Vida)', 'good');
          this.emitSnapshot();
          return;
        }
        if (s.kind === 'fogueira') {
          this.save.stats.temperature = 36.9;
          this.save.stats.wetness = Math.max(0, this.save.stats.wetness - 60);
          this.save.stats.energy = Math.min(100, this.save.stats.energy + 20);
          this.showToast('Aqueceu-se na fogueira (Seco e recuperado)', 'good');
          this.emitSnapshot();
          return;
        }
      }
    }

    // 3. Nearest active prop
    const nearest = this.findNearestProp();
    if (!nearest) {
      // Allow drinking/refilling directly from any river edge
      if (this.isNearRiverEdge(this.playerX, this.playerZ)) {
        this.save.stats.thirst = Math.min(100, this.save.stats.thirst + 32);
        this.addItem('agua', 1);
        this.audio.playFootstep('water');
        this.showToast('Água coletada na margem do rio (+Sede, +1 Água)', 'good');
        this.emitSnapshot();
      }
      return;
    }

    const d = nearest.def;
    this.gatherTimer = 0.45;

    if (d.type === 'resource' && d.itemId) {
      const qty = d.qty || 1;
      const added = this.addItem(d.itemId, qty);
      if (!added) {
        this.emitSnapshot();
        return;
      }
      this.audio.playGather();
      this.showToast(`Coletado: ${ITEMS[d.itemId].name} (+${qty})`, 'good');
      nearest.active = false;
      nearest.group.visible = false;
      this.progressObjective('collect', d.itemId, qty);
      this.gainXp(18);
      this.persistSave();
      this.emitSnapshot();
      return;
    }

    if (d.type === 'document' && d.docId) {
      const doc = DOCUMENTS[d.docId];
      if (doc) {
        if (!this.save.discoveredDocs.includes(doc.id)) {
          this.save.discoveredDocs.push(doc.id);
          this.gainXp(25);
        }
        nearest.interacted = true;
        if (nearest.beacon) nearest.beacon.visible = false;
        this.activeDialogueQueue = [{ speaker: doc.title, text: doc.text, kind: doc.type === 'lenda' ? 'lenda' : 'documento' }];
        this.activeDialogueIndex = 0;
        this.progressObjective('interact', d.docId, 1);
        this.audio.playObjective();
        this.persistSave();
        this.emitSnapshot();
      }
      return;
    }

    if (d.type === 'clue') {
      if (d.docId && DOCUMENTS[d.docId]) {
        const doc = DOCUMENTS[d.docId];
        if (!this.save.discoveredDocs.includes(doc.id)) {
          this.save.discoveredDocs.push(doc.id);
        }
        this.activeDialogueQueue = [{ speaker: doc.title, text: doc.text, kind: 'lenda' }];
        this.activeDialogueIndex = 0;
      }
      this.audio.playMythCue();
      nearest.interacted = true;
      if (nearest.beacon) nearest.beacon.visible = false;
      this.progressObjective('interact', d.id, 1);
      this.gainXp(35);
      this.persistSave();
      this.emitSnapshot();
      return;
    }

    if (d.type === 'npc' && d.dialogue) {
      this.activeDialogueQueue = d.dialogue.map((t) => ({
        speaker: d.label,
        text: t,
        kind: 'dialogo' as const,
      }));
      this.activeDialogueIndex = 0;
      nearest.interacted = true;
      this.progressObjective('talk', d.id, 1);
      this.audio.playObjective();
      this.emitSnapshot();
      return;
    }

    if (d.type === 'interact') {
      if (d.kind === 'totem_offer') {
        const herbsObj = this.objectiveStates.find((o) => o.id === 'obj_7_herbs');
        const fruitObj = this.objectiveStates.find((o) => o.id === 'obj_7_fruit');
        if ((herbsObj && !herbsObj.completed) || (fruitObj && !fruitObj.completed)) {
          this.showToast('Colete as ervas medicinais e frutas primeiro!', 'warn');
          this.emitSnapshot();
          return;
        }
        this.showToast('Oferenda aceita! Tuxaua Kairê entrega o Amuleto de Sementes.', 'good');
        this.addItem('amuleto', 1);
        this.audio.playObjective();
      } else if (d.kind === 'water_spring') {
        this.addItem('agua', d.qty || 3);
        this.save.stats.thirst = Math.min(100, this.save.stats.thirst + 35);
        this.showToast('Água potável coletada e bebida (+3 Água)', 'good');
      } else if (d.kind === 'stone_altar') {
        this.showToast('Símbolos antigos decifrados! A neblina recua.', 'myth');
        this.fog.density = 0.013;
        this.audio.playMythCue();
      } else if (d.kind === 'radio_tower') {
        this.showToast(
          this.chapter.id === 10
            ? 'Sinal enviado! A equipe de resgate confirmou o pouso no píer!'
            : 'Interferência captada... a aldeia Yari fica a leste.',
          'good'
        );
        this.audio.playObjective();
      } else if (d.kind === 'signal_bonfire') {
        this.showToast('Fogueira de sinalização acesa! Fumaça visível no céu!', 'good');
        this.audio.playObjective();
      }
      nearest.interacted = true;
      if (nearest.beacon) nearest.beacon.visible = false;
      this.progressObjective('interact', d.id, 1);
      this.gainXp(30);
      this.persistSave();
      this.emitSnapshot();
    }
  }

  public triggerUseEquipment(): void {
    if (this.screen !== 'playing') return;
    this.audio.unlock();
    if (this.attackTimer > 0) return;

    const eq = this.save.equipped;
    if (eq === 'arco') {
      if ((this.save.inventory.flecha || 0) <= 0) {
        this.showToast('Sem flechas! Fabrique mais (tecla C).', 'warn');
        return;
      }
      this.removeItem('flecha', 1);
      this.attackTimer = 0.42;
      this.audio.playBow();
      const arrow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5),
        new THREE.MeshBasicMaterial({ color: '#e6d8b5' })
      );
      arrow.rotation.x = Math.PI / 2;
      const startPos = new THREE.Vector3(this.playerX, this.playerY + 1.3, this.playerZ);
      const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0.03, Math.cos(this.playerYaw)).normalize();
      arrow.position.copy(startPos);
      arrow.lookAt(startPos.clone().add(dir));
      this.chapterGroup.add(arrow);
      this.arrows.push({ mesh: arrow, pos: startPos, vel: dir.multiplyScalar(28), life: 2.0 });
      this.emitSnapshot();
      return;
    }

    // Melee swing (mao, lanca, machado, tocha)
    this.attackTimer = 0.38;
    this.audio.playSwing();
    const reach = eq === 'lanca' ? 3.8 : 2.8;
    const dmg = eq === 'lanca' ? 28 : eq === 'machado' ? 24 : eq === 'tocha' ? 18 : 10;

    for (const a of this.animals) {
      if (!a.alive) continue;
      const dist = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
      if (dist <= reach) {
        a.hp -= dmg;
        this.audio.playHurt();
        if (eq === 'tocha' || a.hp <= 22) {
          a.state = 'flee';
          a.fleeTimer = 7.0;
          this.showToast(`Você afastou ${this.speciesName(a.species)}!`, 'good');
        }
        if (a.hp <= 0) {
          a.alive = false;
          a.group.visible = false;
          this.gainXp(40);
          this.addItem('alimento', 1);
          this.showToast(`${this.speciesName(a.species)} repelido (+1 Alimento)`, 'good');
        }
      }
    }
  }

  private speciesName(s: AnimalSpecies): string {
    const map: Record<AnimalSpecies, string> = {
      onca: 'a onça-pintada',
      sucuri: 'a sucuri',
      surucucu: 'a surucucu',
      jararaca: 'a jararaca',
      jacare: 'o jacaré-açu',
      piranha: 'a piranha',
      macaco: 'o macaco-prego',
      queixada: 'o queixada',
      arara: 'a arara',
    };
    return map[s] || s;
  }

  private findNearestProp(): WorldProp | null {
    let best: WorldProp | null = null;
    let bestDist = 3.8;
    for (const p of this.props) {
      if (!p.active || p.def.type === 'landmark' || p.def.type === 'reach_zone') continue;
      if (p.interacted && p.def.type !== 'npc' && p.def.type !== 'document') continue;
      const d = Math.hypot(this.playerX - p.def.x, this.playerZ - p.def.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private progressObjective(type: ObjectiveState['type'], targetId: string, amount: number): void {
    let changed = false;
    for (const obj of this.objectiveStates) {
      if (obj.completed) continue;
      if (obj.type === type && obj.targetId === targetId) {
        obj.currentCount = Math.min(obj.requiredCount, obj.currentCount + amount);
        if (obj.currentCount >= obj.requiredCount) {
          obj.completed = true;
          this.audio.playObjective();
          this.showToast(`Objetivo concluído: ${obj.title}`, 'good');
          this.gainXp(45);
        }
        changed = true;
      }
    }
    if (changed) {
      this.checkChapterCompletion();
    }
  }

  private checkChapterCompletion(): void {
    if (this.screen !== 'playing') return;
    const mains = this.objectiveStates.filter((o) => !o.secondary);
    if (mains.every((o) => o.completed)) {
      if (this.chapter.id === 10) {
        // Trigger rescue helicopter cutscene!
        this.rescueProgress = 0.001;
        this.audio.setHelicopterActive(true);
        this.showToast('Helicóptero de resgate à vista!', 'good');
        return;
      }
      this.completeCurrentChapter();
    }
  }

  private completeCurrentChapter(): void {
    this.audio.playChapterComplete();
    this.gainXp(this.chapter.rewardXp);
    for (const r of this.chapter.rewardItems) {
      this.addItem(r.item, r.qty);
    }
    if (!this.save.completedChapters.includes(this.chapter.id)) {
      this.save.completedChapters.push(this.chapter.id);
    }
    if (this.chapter.id < 10 && this.save.unlockedChapter <= this.chapter.id) {
      this.save.unlockedChapter = this.chapter.id + 1;
    }
    const prevBest = this.save.bestChapterTimes[this.chapter.id];
    if (!prevBest || this.chapterElapsed < prevBest) {
      this.save.bestChapterTimes[this.chapter.id] = Math.round(this.chapterElapsed);
    }
    this.persistSave();
    this.screen = this.chapter.id === 10 ? 'victory' : 'chapter_complete';
    if (document.pointerLockElement) document.exitPointerLock();
    this.emitSnapshot();
  }

  private gainXp(amount: number): void {
    this.save.skills.xp += amount;
    const threshold = 180;
    while (this.save.skills.xp >= threshold) {
      this.save.skills.xp -= threshold;
      this.save.skills.skillPoints++;
      this.showToast('Você ganhou +1 ponto de habilidade!', 'good');
    }
  }

  private showToast(text: string, tone: 'info' | 'warn' | 'good' | 'myth'): void {
    this.toastCounter++;
    this.toast = { id: this.toastCounter, text, tone };
    this.toastTimer = 3.8;
  }

  private persistSave(): void {
    writeSave(this.save);
  }

  // ---------- MAIN LOOP ----------
  private tick = (): void => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.animTime += dt;

    if (this.screen === 'playing') {
      this.updateSimulation(dt);
    } else if (this.screen === 'menu' || this.screen === 'intro') {
      this.updateCinematicCamera(dt);
    }

    this.updateAtmosphere(dt);
    this.syncLighting(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateCinematicCamera(dt: number): void {
    const t = this.animTime * 0.14;
    const radius = this.chapter.id === 1 ? 18 : 26;
    _camDesired.set(
      this.chapter.spawn.x + Math.sin(t) * radius,
      9.5 + Math.sin(t * 1.3) * 1.6,
      this.chapter.spawn.z + Math.cos(t) * radius
    );
    _camTarget.set(0, 2.2, 0);
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-2.2 * dt));
    this.camera.lookAt(_camTarget);
  }

  private updateSimulation(dt: number): void {
    // Pause simulation while reading dialogue or browsing inventory/crafting/map modals
    if (this.activeDialogueQueue.length > 0 || this.modalOpen) {
      return;
    }

    // Chapter 10 Rescue helicopter cutscene
    if (this.rescueProgress > 0 && this.helicopter) {
      this.rescueProgress = Math.min(1, this.rescueProgress + dt * 0.12);
      this.helicopter.rotor.rotation.y += dt * 22;
      this.helicopter.tailRotor.rotation.x += dt * 26;
      const hx = THREE.MathUtils.lerp(-95, -16, this.rescueProgress);
      const hy = THREE.MathUtils.lerp(36, 4.2, Math.pow(this.rescueProgress, 0.8));
      const hz = THREE.MathUtils.lerp(-70, -12, this.rescueProgress);
      this.helicopter.group.position.set(hx, hy, hz);
      this.helicopter.group.lookAt(-16, 2, -12);
      _camDesired.set(this.playerX + 12, this.playerY + 5.5, this.playerZ + 14);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-3 * dt));
      this.camera.lookAt(hx, hy - 1, hz);
      if (this.rescueProgress >= 1) {
        this.audio.setHelicopterActive(false);
        this.completeCurrentChapter();
      }
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer > 0.1) {
        this.hudEmitTimer = 0;
        this.emitSnapshot();
      }
      return;
    }

    this.chapterElapsed += dt;
    this.save.totalPlaySeconds += dt;
    this.hour = (this.hour + dt * this.chapter.timeScale) % 24;

    // 1. Movement input
    let ix = this.mobileMove.x;
    let iz = this.mobileMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) {
      ix /= inputLen;
      iz /= inputLen;
    }

    const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileSprint) && !this.isCrouching && !this.inWater;
    this.isSprinting = wantSprint && inputLen > 0.1 && this.save.stats.energy > 8;

    const agilityMult = 1 + (this.save.skills.agilidade - 1) * 0.04;
    const injuryPenalty = this.save.stats.injured > 50 || this.save.stats.energy < 15 ? 0.72 : 1.0;
    const baseSpeed = this.onRaft ? 7.8 : this.inWater ? 3.4 : this.isCrouching ? 2.8 : this.isSprinting ? 8.2 : 5.1;
    const speed = baseSpeed * agilityMult * injuryPenalty;

    let moveX = 0;
    let moveZ = 0;
    if (inputLen > 0.05) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      moveX = fwdX * iz + rightX * ix;
      moveZ = fwdZ * iz + rightZ * ix;
      const mLen = Math.hypot(moveX, moveZ) || 1;
      moveX /= mLen;
      moveZ /= mLen;

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 11);
    }

    let nextX = this.playerX + moveX * speed * dt;
    let nextZ = this.playerZ + moveZ * speed * dt;

    // Natural perimeter clamp
    const rLimit = this.chapter.worldRadius - 1.5;
    const distFromOrigin = Math.hypot(nextX, nextZ);
    if (distFromOrigin > rLimit) {
      const s = rLimit / distFromOrigin;
      nextX *= s;
      nextZ *= s;
    }

    // Colliders (only on foot)
    if (!this.onRaft) {
      for (const c of this.colliders) {
        const dx = nextX - c.x;
        const dz = nextZ - c.z;
        const dist = Math.hypot(dx, dz);
        const minD = c.r + 0.48;
        if (dist < minD && dist > 0.001) {
          nextX = c.x + (dx / dist) * minD;
          nextZ = c.z + (dz / dist) * minD;
        }
      }
    }

    this.playerX = nextX;
    this.playerZ = nextZ;

    // River / climbing / jump physics
    if (this.onRaft && this.raftEntity) {
      this.raftX = this.playerX;
      this.raftZ = this.playerZ;
      this.raftYaw = this.playerYaw;
      const wave = Math.sin(this.animTime * 2.4) * 0.08;
      this.raftEntity.position.set(this.raftX, -0.12 + wave, this.raftZ);
      this.raftEntity.rotation.y = this.raftYaw;
      this.playerY = 0.25 + wave;
      this.inWater = false;
      this.isGrounded = true;
    } else {
      const gH = this.groundHeightAt(this.playerX, this.playerZ);
      this.inWater = this.chapter.riverConfig.enabled && gH < -0.22;
      this.isClimbing = this.chapter.biome === 'cavern_trail' && this.playerZ < -18 && inputLen > 0.1;

      if (this.inWater) {
        this.playerY = THREE.MathUtils.lerp(this.playerY, -0.82, Math.min(1, dt * 8));
        this.playerVelY = 0;
        this.isGrounded = true;
        this.save.stats.wetness = Math.min(100, this.save.stats.wetness + dt * 28);
      } else {
        this.playerVelY -= 19.5 * dt;
        this.playerY += this.playerVelY * dt;
        if (this.playerY <= gH) {
          this.playerY = gH;
          this.playerVelY = 0;
          this.isGrounded = true;
        }
      }
    }

    // Footstep sound (forest, water, or wooden pier/deck)
    if (inputLen > 0.1 && this.isGrounded && !this.onRaft) {
      this.footstepTimer -= dt * (this.isSprinting ? 1.55 : this.isCrouching ? 0.65 : 1);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.42;
        const onWood =
          (this.chapter.id === 10 && Math.abs(this.playerZ + 12) < 3.2 && this.playerX < -2 && this.playerX > -26) ||
          (this.chapter.id === 6 && Math.abs(this.playerX) < 5 && Math.abs(this.playerZ + 1) < 4.5);
        this.audio.playFootstep(this.inWater ? 'water' : onWood ? 'wood' : 'forest');
      }
    }

    // 2. Reach zone checks
    for (const p of this.props) {
      if (p.def.type === 'reach_zone') {
        const dist = Math.hypot(this.playerX - p.def.x, this.playerZ - p.def.z);
        if (dist <= (p.def.radius || 6)) {
          this.progressObjective('reach', p.id, 1);
        }
      }
    }

    // 3. Legend trigger events
    if (this.chapter.legend && !this.legendTriggered && this.legendEntity) {
      const l = this.chapter.legend;
      if (Math.hypot(this.playerX - l.x, this.playerZ - l.z) <= l.triggerRadius) {
        this.legendTriggered = true;
        this.legendTimer = 9.0;
        this.legendEntity.visible = true;
        this.audio.playMythCue();
        this.showToast(l.title, 'myth');
        this.activeDialogueQueue = [{ speaker: l.title, text: l.message, kind: 'lenda' }];
        this.activeDialogueIndex = 0;
      }
    }
    if (this.legendEntity && this.legendTriggered && this.legendTimer > 0) {
      this.legendTimer -= dt;
      this.legendEntity.position.y += Math.sin(this.animTime * 2) * dt * 0.2;
      this.legendEntity.rotation.y += dt * 0.35;
      if (this.legendTimer <= 0 && this.chapter.legend?.type !== 'curupira') {
        this.legendEntity.visible = false;
      }
    }

    // 4. Update Survival Stats
    this.updateSurvival(dt, inputLen > 0.1);

    // 5. Update Wildlife AI & Combat Projectiles
    this.updateAnimals(dt);
    this.updateArrows(dt);

    // 6. Animate Articulated Player
    this.animatePlayer(dt, inputLen);

    // 7. Smooth damped third-person camera
    const desiredFov = this.isSprinting ? 67 : 62;
    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    const headY = this.playerY + (this.isCrouching ? 1.15 : 1.55);
    _camTarget.set(this.playerX, headY, this.playerZ);
    const hDist = Math.cos(this.camPitch) * this.camDist;
    const vDist = Math.sin(this.camPitch) * this.camDist;
    _camDesired.set(
      this.playerX + Math.sin(this.camYaw) * hDist,
      headY + vDist,
      this.playerZ + Math.cos(this.camYaw) * hDist
    );
    const camFloor = this.groundHeightAt(_camDesired.x, _camDesired.z) + 0.85;
    if (_camDesired.y < camFloor) _camDesired.y = camFloor;

    this.camera.position.lerp(_camDesired, 1 - Math.exp(-12 * dt));
    this.camera.lookAt(_camTarget);

    // 8. Audio ambience & timers
    let riverProx = 0;
    if (this.chapter.riverConfig.enabled) {
      const coord = this.chapter.riverConfig.direction === 'z' ? this.playerX : this.playerZ;
      const distR = Math.abs(coord - this.chapter.riverConfig.centerX);
      riverProx = Math.max(0, 1 - distR / (this.chapter.riverConfig.width + 16));
    }
    this.audio.updateAmbience(dt, this.weather, riverProx, true);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    this.autoSaveTimer += dt;
    if (this.autoSaveTimer > 12) {
      this.autoSaveTimer = 0;
      this.persistSave();
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.12) {
      this.hudEmitTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateSurvival(dt: number, moving: boolean): void {
    const st = this.save.stats;
    const resMult = 1 - (this.save.skills.resistencia - 1) * 0.05;

    // Gentle, fair survival pacing
    st.hunger = Math.max(0, st.hunger - dt * 0.24 * resMult);
    st.thirst = Math.max(0, st.thirst - dt * (this.isSprinting ? 0.58 : 0.31) * resMult);
    st.sleep = Math.max(0, st.sleep - dt * 0.14 * resMult);

    if (this.isSprinting) {
      st.energy = Math.max(0, st.energy - dt * 9.5 * resMult);
    } else if (this.inWater) {
      st.energy = Math.max(0, st.energy - dt * 4.0 * resMult);
    } else {
      st.energy = Math.min(100, st.energy + dt * (moving ? 2.5 : 8.5));
    }

    // Fatigue penalty when sleep is very low
    if (st.sleep <= 10) {
      st.energy = Math.max(0, st.energy - dt * 2.2);
    }

    // Dynamic rain cycle on chapters with hasRainCycle
    if (this.chapter.hasRainCycle) {
      this.rainCycleTimer -= dt;
      if (this.rainCycleTimer <= 0) {
        this.rainCycleTimer = 38 + Math.random() * 24;
        this.weather = this.weather === 'rain' ? 'clear' : 'rain';
        this.showToast(
          this.weather === 'rain' ? 'A chuva amazônica começou. Procure seu abrigo ou fogueira.' : 'A chuva passou e a mata se acalma.',
          'info'
        );
      }
    }

    // Rain / temperature
    if (this.weather === 'rain' || this.weather === 'storm') {
      st.wetness = Math.min(100, st.wetness + dt * 5.0);
    } else {
      st.wetness = Math.max(0, st.wetness - dt * 1.8);
    }

    const nearFire =
      this.save.equipped === 'tocha' ||
      this.structures.some((s) => s.kind === 'fogueira' && Math.hypot(s.x - this.playerX, s.z - this.playerZ) < 6);
    if (nearFire) {
      st.wetness = Math.max(0, st.wetness - dt * 14);
      st.temperature = THREE.MathUtils.lerp(st.temperature, 36.9, dt * 0.4);
    } else {
      const targetTemp = this.hour < 6 || this.hour > 19 || st.wetness > 50 ? 35.4 : 36.9;
      st.temperature = THREE.MathUtils.lerp(st.temperature, targetTemp, dt * 0.06);
    }

    // Consequences
    if (st.poisoned > 0) {
      st.poisoned = Math.max(0, st.poisoned - dt * 2.5);
      st.health -= dt * 1.6;
    }
    if (st.hunger <= 5) st.health -= dt * 1.0;
    if (st.thirst <= 5) st.health -= dt * 1.4;
    if (st.temperature < 34.4) st.health -= dt * 0.8;

    // Gradual recovery when well-fed & dry
    if (st.hunger > 65 && st.thirst > 65 && st.poisoned <= 0 && st.injured <= 0) {
      st.health = Math.min(100, st.health + dt * 0.4);
    }

    if (st.health <= 0) {
      st.health = 0;
      this.deathReason =
        st.poisoned > 5 ? 'Envenenamento por serpente amazônica.' :
        st.thirst <= 5 ? 'Desidratação severa.' :
        st.hunger <= 5 ? 'Inanição e exaustão.' :
        'Ferimentos graves durante a sobrevivência.';
      this.screen = 'dead';
      if (document.pointerLockElement) document.exitPointerLock();
      this.emitSnapshot();
    }
  }

  private updateAnimals(dt: number): void {
    let closestThreat: string | null = null;
    let closestDist = Infinity;

    for (const a of this.animals) {
      if (!a.alive) continue;
      a.animPhase += dt * (a.state === 'chase' ? 9.5 : 5.2);
      if (a.attackCooldown > 0) a.attackCooldown -= dt;

      if (a.species === 'arara') {
        const ang = this.animTime * 0.35 + a.animPhase * 0.1;
        a.x = a.homeX + Math.cos(ang) * a.patrolRadius * 0.55;
        a.z = a.homeZ + Math.sin(ang) * a.patrolRadius * 0.55;
        a.group.position.set(a.x, a.y + Math.sin(this.animTime * 2) * 0.6, a.z);
        a.group.rotation.y = -ang;
        a.wings.forEach((w, idx) => {
          w.rotation.z = Math.sin(this.animTime * 11) * (idx === 0 ? 0.55 : -0.55);
        });
        continue;
      }

      const dxP = this.playerX - a.x;
      const dzP = this.playerZ - a.z;
      const distP = Math.hypot(dxP, dzP);

      const isAqua = a.species === 'piranha' || a.species === 'jacare';
      const detectRange = (this.isCrouching ? 6.5 : 13.5) * (isAqua && !this.inWater ? 0.35 : 1.0);
      const torchScare = this.save.equipped === 'tocha' && distP < 6.5 && !isAqua;

      if (a.state === 'flee') {
        a.fleeTimer -= dt;
        const ang = Math.atan2(a.x - this.playerX, a.z - this.playerZ);
        a.targetX = a.x + Math.sin(ang) * 8;
        a.targetZ = a.z + Math.cos(ang) * 8;
        if (a.fleeTimer <= 0) a.state = isAqua ? 'swim' : 'patrol';
      } else if (a.aggressive && distP < detectRange && (!this.onRaft || isAqua)) {
        if (torchScare) {
          a.state = 'flee';
          a.fleeTimer = 4.0;
        } else {
          a.state = 'chase';
          a.targetX = this.playerX;
          a.targetZ = this.playerZ;
          if (distP < closestDist) {
            closestDist = distP;
            closestThreat = `${this.speciesName(a.species)} por perto`;
          }
          if (distP < (isAqua ? 2.1 : 1.9) && a.attackCooldown <= 0 && !this.onRaft) {
            a.attackCooldown = 2.0;
            const dmg = a.species === 'onca' ? 18 : a.species === 'jacare' ? 16 : a.species === 'sucuri' ? 14 : 10;
            this.save.stats.health -= dmg;
            this.save.stats.injured = Math.min(100, this.save.stats.injured + 14);
            if (a.species === 'jararaca' || a.species === 'surucucu') {
              this.save.stats.poisoned = Math.min(100, this.save.stats.poisoned + 55);
              this.showToast(`Picada venenosa de ${this.speciesName(a.species)}! Use uma erva ou curativo.`, 'warn');
            } else {
              this.showToast(`Ataque de ${this.speciesName(a.species)}! (-${dmg} Vida)`, 'warn');
            }
            this.audio.playGrowl();
            this.audio.playHurt();
          }
        }
      } else {
        a.state = isAqua ? 'swim' : 'patrol';
        if (Math.hypot(a.targetX - a.x, a.targetZ - a.z) < 2.2 || Math.random() < 0.008) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * a.patrolRadius;
          a.targetX = a.homeX + Math.cos(ang) * rad;
          a.targetZ = a.homeZ + Math.sin(ang) * rad;
        }
      }

      // Alert trap reaction (scare predators walking near placed armadilha)
      if (this.trapCooldown > 0) this.trapCooldown -= dt;
      if (a.aggressive && !isAqua && this.trapCooldown <= 0) {
        const hitTrap = this.structures.some(
          (s) => s.kind === 'armadilha' && Math.hypot(s.x - a.x, s.z - a.z) < 5.0
        );
        if (hitTrap) {
          this.trapCooldown = 6.0;
          a.state = 'flee';
          a.fleeTimer = 6.0;
          this.audio.playObjective();
          this.showToast(`Armadilha acionada! ${this.speciesName(a.species)} foi assustado.`, 'warn');
        }
      }

      // Move toward target
      const tdx = a.targetX - a.x;
      const tdz = a.targetZ - a.z;
      const tLen = Math.hypot(tdx, tdz);
      if (tLen > 0.25) {
        const mvSpeed = a.state === 'chase' || a.state === 'flee' ? a.speed : a.speed * 0.45;
        const nx = a.x + (tdx / tLen) * mvSpeed * dt;
        const nz = a.z + (tdz / tLen) * mvSpeed * dt;
        if (isAqua && !this.isInWaterAt(nx, nz)) {
          a.targetX = a.homeX;
          a.targetZ = a.homeZ;
        } else {
          a.x = nx;
          a.z = nz;
        }
        a.yaw = Math.atan2(tdx, tdz);
      }

      a.y = isAqua ? -0.32 + Math.sin(a.animPhase) * 0.05 : this.groundHeightAt(a.x, a.z);
      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;

      // Animate legs / tail / snake undulation
      a.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(a.animPhase + (i % 2 === 0 ? 0 : Math.PI)) * 0.42;
      });
      if (a.tail) a.tail.rotation.y = Math.sin(a.animPhase * 1.2) * 0.35;
      a.segments.forEach((seg, i) => {
        seg.position.x = Math.sin(a.animPhase - i * 0.7) * (0.08 + i * 0.025);
      });
    }

    this.dangerAlert = closestThreat;
  }

  private updateArrows(dt: number): void {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.life -= dt;
      ar.vel.y -= 9.5 * dt;
      ar.pos.addScaledVector(ar.vel, dt);
      ar.mesh.position.copy(ar.pos);
      _v1.copy(ar.pos).add(ar.vel);
      ar.mesh.lookAt(_v1);

      let hit = false;
      for (const a of this.animals) {
        if (!a.alive) continue;
        if (Math.hypot(a.x - ar.pos.x, a.z - ar.pos.z) < 1.35) {
          a.hp -= 32;
          a.state = 'flee';
          a.fleeTimer = 8;
          this.audio.playHurt();
          hit = true;
          if (a.hp <= 0) {
            a.alive = false;
            a.group.visible = false;
            this.gainXp(40);
            this.addItem('alimento', 1);
            this.showToast(`Alvo abatido: ${this.speciesName(a.species)}`, 'good');
          }
          break;
        }
      }
      if (hit || ar.life <= 0 || ar.pos.y < this.groundHeightAt(ar.pos.x, ar.pos.z) - 0.5) {
        this.chapterGroup.remove(ar.mesh);
        this.arrows.splice(i, 1);
      }
    }
  }

  private animatePlayer(dt: number, inputLen: number): void {
    const rig = this.playerRig;
    rig.root.position.set(this.playerX, this.playerY, this.playerZ);
    rig.root.rotation.y = this.playerYaw;
    rig.contactShadow.visible = !this.inWater;

    const moving = inputLen > 0.08 && !this.onRaft;
    const freq = this.isSprinting ? 12.5 : this.isCrouching ? 6.2 : 8.4;
    const stride = moving ? (this.isSprinting ? 0.72 : this.isCrouching ? 0.35 : 0.52) : 0;
    const p = this.animTime * freq;

    if (this.inWater) {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 1.1, dt * 6);
      rig.leftArm.rotation.x = Math.sin(this.animTime * 6) * 0.9;
      rig.rightArm.rotation.x = -Math.sin(this.animTime * 6) * 0.9;
      rig.leftLeg.rotation.x = Math.sin(this.animTime * 7) * 0.5;
      rig.rightLeg.rotation.x = -Math.sin(this.animTime * 7) * 0.5;
      return;
    }

    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(
      rig.bodyPivot.rotation.x,
      this.isCrouching ? 0.28 : this.isSprinting ? 0.16 : 0,
      dt * 9
    );
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(
      rig.bodyPivot.position.y,
      this.isCrouching ? -0.26 : moving ? Math.abs(Math.sin(p)) * 0.05 : Math.sin(this.animTime * 2) * 0.015,
      dt * 10
    );

    // Legs
    const limp = this.save.stats.injured > 35 ? 0.18 : 0;
    rig.leftLeg.rotation.x = Math.sin(p) * stride + limp;
    rig.rightLeg.rotation.x = -Math.sin(p) * stride;
    rig.leftShin.rotation.x = Math.max(0, -Math.sin(p) * stride * 0.75);
    rig.rightShin.rotation.x = Math.max(0, Math.sin(p) * stride * 0.75);

    // Arms & combat swing / gathering
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      rig.rightArm.rotation.x = -1.6 + Math.sin(this.attackTimer * 16) * 1.1;
      rig.rightForearm.rotation.x = -0.3;
    } else if (this.gatherTimer > 0) {
      this.gatherTimer -= dt;
      rig.rightArm.rotation.x = -1.1;
      rig.leftArm.rotation.x = -0.9;
      rig.bodyPivot.rotation.x = 0.35;
    } else {
      const hasTool = this.save.equipped !== 'mao';
      rig.leftArm.rotation.x = -Math.sin(p) * stride * 0.65;
      rig.rightArm.rotation.x = hasTool ? -0.65 + Math.sin(p) * 0.12 : Math.sin(p) * stride * 0.65;
      rig.rightForearm.rotation.x = hasTool ? -0.55 : -0.2;
      rig.leftForearm.rotation.x = -0.2;
    }

    // Torch flicker
    if (this.save.equipped === 'tocha') {
      const fl = this.playerRig.tools.tocha.getObjectByName('torch_flame');
      if (fl) fl.scale.setScalar(0.88 + Math.sin(this.animTime * 24) * 0.16);
      this.playerRig.torchLight.intensity = 3.6 + Math.sin(this.animTime * 19) * 0.7;
    }
  }

  private updateAtmosphere(dt: number): void {
    // Flowing river UV
    if (this.waterMesh) {
      this.tex.water.offset.y -= dt * 0.12 * this.chapter.riverConfig.flowSpeed;
    }

    // Smoke rising from wreckage
    if (this.hasSmoke) {
      this.smokeParticles.forEach((sm, idx) => {
        sm.position.y += dt * 1.8;
        sm.position.x += Math.sin(this.animTime + idx) * dt * 0.4;
        if (sm.position.y > this.smokeOrigin.y + 10) {
          sm.position.set(this.smokeOrigin.x + (Math.random() - 0.5) * 0.6, this.smokeOrigin.y, this.smokeOrigin.z);
        }
      });
    }

    // Rain falling around player
    if (this.rainPoints) {
      const showRain = this.weather === 'rain' || this.weather === 'storm';
      this.rainPoints.visible = showRain;
      if (showRain) {
        this.rainPoints.position.set(this.playerX, 0, this.playerZ);
        const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 26;
          if (y < 0) y = 26;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    // Storm lightning
    if (this.weather === 'storm' && this.screen === 'playing') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 10;
        this.lightningFlash = 1.0;
        this.audio.playThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
    }

    // Fireflies drift
    if (this.fireflyPoints) {
      this.fireflyPoints.rotation.y += dt * 0.04;
      this.fireflyPoints.visible = this.hour < 7 || this.hour > 17 || this.chapter.biome === 'myth_grove';
    }

    // Campfire flicker & beacon spin
    for (const p of this.props) {
      if (p.beacon && p.beacon.visible) {
        const s = 0.92 + Math.sin(this.animTime * 3.5) * 0.09;
        p.beacon.scale.set(s, s, 1);
      }
    }
    for (const s of this.structures) {
      if (s.kind === 'fogueira') {
        const f = s.group.getObjectByName('campfire_flame');
        if (f) f.scale.set(1, 0.86 + Math.sin(this.animTime * 16) * 0.18, 1);
      }
    }
  }

  private syncLighting(_dt: number): void {
    const h = this.hour;
    const isNight = h < 5.5 || h > 19.2;
    const daylight = isNight
      ? 0.08
      : Math.sin(((h - 5.5) / 13.7) * Math.PI);

    const stormDim = this.weather === 'storm' ? 0.55 : this.weather === 'rain' ? 0.72 : 1.0;
    const flash = this.lightningFlash * 3.5;

    this.sunLight.intensity = (0.35 + daylight * 2.1) * stormDim + flash;
    this.hemiLight.intensity = (0.42 + daylight * 0.65) * stormDim + flash * 0.4;

    const sunAngle = ((h - 6) / 12) * Math.PI;
    this.sunLight.position.set(
      this.playerX + Math.cos(sunAngle) * 42,
      Math.max(10, Math.sin(sunAngle) * 46),
      this.playerZ + 22
    );
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    const skyNight = _color.set('#0e1c24');
    const skyTarget = new THREE.Color(this.chapter.skyHorizon);
    skyTarget.lerp(skyNight, 1 - Math.min(1, daylight * 1.4));
    if (this.lightningFlash > 0.2) skyTarget.lerp(new THREE.Color('#dbeeff'), 0.5);
    this.fog.color.copy(skyTarget);
    (this.scene.background as THREE.Color).copy(skyTarget);
  }

  // ---------- SNAPSHOT EMITTER ----------
  private emitSnapshot(): void {
    const nearest = this.findNearestProp();
    let prompt: HudSnapshot['activePrompt'] = null;
    if (this.onRaft) {
      prompt = { key: 'E', label: 'Desembarcar da jangada' };
    } else if (this.raftEntity && Math.hypot(this.playerX - this.raftX, this.playerZ - this.raftZ) < 4.5) {
      prompt = { key: 'E', label: 'Embarcar na jangada' };
    } else if (nearest) {
      prompt = { key: 'E', label: nearest.def.prompt || `Interagir: ${nearest.def.label}` };
    } else if (this.isNearRiverEdge(this.playerX, this.playerZ)) {
      prompt = { key: 'E', label: 'Beber e coletar água do rio' };
    } else {
      for (const s of this.structures) {
        if (Math.hypot(this.playerX - s.x, this.playerZ - s.z) < 3.4) {
          if (s.kind === 'abrigo') prompt = { key: 'E', label: 'Descansar no abrigo' };
          if (s.kind === 'fogueira') prompt = { key: 'E', label: 'Aquecer-se na fogueira' };
        }
      }
    }

    const minimapEntities: MinimapEntity[] = [];
    for (const p of this.props) {
      if (!p.active) continue;
      if (p.def.type === 'reach_zone') {
        minimapEntities.push({ x: p.def.x, z: p.def.z, kind: 'objective', label: p.def.label });
      } else if (p.def.objectiveId && !p.interacted) {
        minimapEntities.push({ x: p.def.x, z: p.def.z, kind: 'objective', label: p.def.label });
      } else if (p.def.type === 'npc') {
        minimapEntities.push({ x: p.def.x, z: p.def.z, kind: 'npc', label: p.def.label });
      } else if (p.def.type === 'resource') {
        minimapEntities.push({ x: p.def.x, z: p.def.z, kind: 'resource', label: p.def.label });
      } else if (p.def.type === 'landmark') {
        minimapEntities.push({ x: p.def.x, z: p.def.z, kind: 'landmark', label: p.def.label });
      }
    }
    for (const s of this.structures) {
      minimapEntities.push({
        x: s.x,
        z: s.z,
        kind: s.kind === 'fogueira' ? 'campfire' : s.kind === 'abrigo' ? 'shelter' : 'landmark',
      });
    }
    for (const a of this.animals) {
      if (!a.alive) continue;
      if (a.aggressive) {
        minimapEntities.push({ x: a.x, z: a.z, kind: 'danger' });
      }
    }

    const usedSlots = Object.values(this.save.inventory).filter((v) => (v || 0) > 0).length;
    const dlg = this.activeDialogueQueue[this.activeDialogueIndex]
      ? {
          ...this.activeDialogueQueue[this.activeDialogueIndex],
          index: this.activeDialogueIndex,
          total: this.activeDialogueQueue.length,
        }
      : null;

    this.onSnapshot({
      screen: this.screen,
      chapterId: this.chapter.id,
      chapterTitle: this.chapter.title,
      chapterSubtitle: this.chapter.subtitle,
      location: this.chapter.location,
      hour: this.hour,
      weather: this.weather,
      stats: { ...this.save.stats },
      skills: { ...this.save.skills },
      inventory: { ...this.save.inventory },
      usedSlots,
      maxSlots: this.save.maxSlots,
      equipped: this.save.equipped,
      objectives: this.objectiveStates.map((o) => ({ ...o })),
      activePrompt: prompt,
      playerPos: { x: this.playerX, y: this.playerY, z: this.playerZ, yaw: this.playerYaw },
      worldRadius: this.chapter.worldRadius,
      riverConfig: this.chapter.riverConfig,
      minimapEntities,
      inWater: this.inWater,
      onRaft: this.onRaft,
      isClimbing: this.isClimbing,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      isStealth: this.isCrouching,
      dangerAlert: this.dangerAlert,
      toast: this.toast,
      activeDialogue: dlg,
      chapterElapsed: this.chapterElapsed,
      totalPlaySeconds: this.save.totalPlaySeconds,
      discoveredDocs: [...this.save.discoveredDocs],
      unlockedChapter: this.save.unlockedChapter,
      completedChapters: [...this.save.completedChapters],
      deathReason: this.deathReason,
      rescueProgress: this.rescueProgress,
    });
  }

  // ---------- INPUT EVENTS ----------
  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (this.modalOpen) return;
    if (e.code === 'Space') {
      if (this.activeDialogueQueue.length > 0) {
        e.preventDefault();
        this.advanceDialogue();
        return;
      }
      this.triggerJump();
    }
    if (e.code === 'Enter' && this.activeDialogueQueue.length > 0) {
      e.preventDefault();
      this.advanceDialogue();
      return;
    }
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyF') this.triggerUseEquipment();
    if (e.code === 'ControlLeft' || e.code === 'KeyZ') this.toggleCrouch();
    if (e.code === 'Digit1') this.equipItem('mao');
    if (e.code === 'Digit2') this.equipItem('lanca');
    if (e.code === 'Digit3') this.equipItem('arco');
    if (e.code === 'Digit4') this.equipItem('tocha');
    if (e.code === 'Digit5') this.equipItem('machado');
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.screen !== 'playing' || this.activeDialogueQueue.length > 0) return;
    this.isDraggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.screen !== 'playing' || this.activeDialogueQueue.length > 0) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.rotateCamera(e.movementX, e.movementY);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.rotateCamera(dx, dy);
    }
  };

  private onPointerUp = (): void => {
    this.isDraggingLook = false;
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.audio.dispose();
    this.tex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
