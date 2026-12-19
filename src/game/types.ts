export type GameScreen =
  | 'menu'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'chapter_complete'
  | 'dead'
  | 'victory';

export type BiomeType =
  | 'crash_clearing'
  | 'dense_forest'
  | 'jaguar_territory'
  | 'wide_river'
  | 'myth_grove'
  | 'abandoned_camp'
  | 'indigenous_village'
  | 'cavern_trail'
  | 'storm_crossing'
  | 'riverside_town';

export type WeatherType = 'clear' | 'mist' | 'rain' | 'storm';

export type AnimalSpecies =
  | 'onca'
  | 'sucuri'
  | 'surucucu'
  | 'jararaca'
  | 'jacare'
  | 'piranha'
  | 'macaco'
  | 'queixada'
  | 'arara';

export type LegendType = 'curupira' | 'mapinguari' | 'cobra_grande';

export type ItemId =
  | 'madeira'
  | 'pedra'
  | 'cipo'
  | 'fruta'
  | 'planta'
  | 'folha'
  | 'metal'
  | 'tecido'
  | 'agua'
  | 'alimento'
  | 'kit_medico'
  | 'bateria'
  | 'radio_peca'
  | 'diario_pesquisa'
  | 'amuleto'
  | 'cristal'
  | 'lanca'
  | 'arco'
  | 'flecha'
  | 'tocha'
  | 'armadilha'
  | 'curativo'
  | 'machado'
  | 'abrigo'
  | 'fogueira'
  | 'jangada'
  | 'mochila_extra';

export type EquipmentId = 'mao' | 'lanca' | 'arco' | 'tocha' | 'machado';

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  category: 'recurso' | 'alimento' | 'ferramenta' | 'equipamento' | 'missao' | 'construcao';
  stackMax: number;
  equippable?: EquipmentId;
  usable?: boolean;
  color: string;
}

export interface RecipeDef {
  id: string;
  result: ItemId;
  resultQty: number;
  name: string;
  description: string;
  ingredients: { item: ItemId; qty: number }[];
  category: 'arma' | 'sobrevivencia' | 'construcao' | 'saude';
  placeInWorld?: 'abrigo' | 'fogueira' | 'armadilha' | 'jangada';
}

export interface ObjectiveDef {
  id: string;
  title: string;
  description: string;
  secondary?: boolean;
  type: 'collect' | 'craft' | 'reach' | 'interact' | 'survive_time' | 'build' | 'talk';
  targetId?: string;
  requiredCount: number;
  hint?: string;
}

export interface ObjectiveState extends ObjectiveDef {
  currentCount: number;
  completed: boolean;
}

export interface DocumentDef {
  id: string;
  title: string;
  author: string;
  chapter: number;
  type: 'documento' | 'gravacao' | 'lenda' | 'nota';
  text: string;
}

export interface ChapterPropPlacement {
  id: string;
  type: 'resource' | 'interact' | 'document' | 'landmark' | 'reach_zone' | 'npc' | 'clue';
  itemId?: ItemId;
  qty?: number;
  x: number;
  z: number;
  label: string;
  prompt?: string;
  docId?: string;
  objectiveId?: string;
  radius?: number;
  kind?: string;
  dialogue?: string[];
  color?: number;
  requiresItem?: ItemId;
  oneTime?: boolean;
}

export interface ChapterAnimalSpawn {
  species: AnimalSpecies;
  x: number;
  z: number;
  count: number;
  patrolRadius: number;
  aggressive: boolean;
}

export interface ChapterDef {
  id: number; // 1..10
  title: string;
  subtitle: string;
  location: string;
  biome: BiomeType;
  weather: WeatherType;
  startHour: number; // 0..24
  timeScale: number;
  fogDensity: number;
  skyTop: string;
  skyHorizon: string;
  riverConfig: {
    enabled: boolean;
    centerX: number;
    width: number;
    depth: number;
    direction: 'z' | 'x';
    flowSpeed: number;
  };
  introNarration: string[];
  outroNarration: string;
  objectives: ObjectiveDef[];
  placements: ChapterPropPlacement[];
  animals: ChapterAnimalSpawn[];
  legend?: {
    type: LegendType;
    x: number;
    z: number;
    triggerRadius: number;
    title: string;
    message: string;
  };
  spawn: { x: number; z: number; yaw: number };
  rewardXp: number;
  rewardItems: { item: ItemId; qty: number }[];
  worldRadius: number;
  hasRainCycle?: boolean;
  startWithRaft?: boolean;
}

export interface SurvivalStats {
  health: number; // 0..100
  hunger: number; // 0..100
  thirst: number; // 0..100
  energy: number; // 0..100
  sleep: number; // 0..100
  temperature: number; // 32..40 °C (normal 36.5..37.5)
  poisoned: number; // 0..100 timer
  injured: number; // 0..100 severity
  wetness: number; // 0..100
}

export interface PlayerSkills {
  resistencia: number; // 1..10
  percepcao: number;
  agilidade: number;
  sobrevivencia: number;
  xp: number;
  skillPoints: number;
}

export interface GameSettings {
  audioEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  mouseSensitivity: number; // 0.3..2
  graphicsQuality: 'alta' | 'media' | 'leve';
  showMobileControls: 'auto' | 'sempre' | 'nunca';
  invertY: boolean;
}

export interface SaveData {
  version: number;
  currentChapter: number;
  unlockedChapter: number;
  completedChapters: number[];
  inventory: Partial<Record<ItemId, number>>;
  maxSlots: number;
  equipped: EquipmentId;
  stats: SurvivalStats;
  skills: PlayerSkills;
  discoveredDocs: string[];
  settings: GameSettings;
  totalPlaySeconds: number;
  bestChapterTimes: Record<number, number>;
  savedAt: string;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'objective' | 'resource' | 'animal' | 'danger' | 'water' | 'campfire' | 'shelter' | 'npc' | 'legend' | 'landmark';
  label?: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  chapterId: number;
  chapterTitle: string;
  chapterSubtitle: string;
  location: string;
  hour: number;
  weather: WeatherType;
  stats: SurvivalStats;
  skills: PlayerSkills;
  inventory: Partial<Record<ItemId, number>>;
  usedSlots: number;
  maxSlots: number;
  equipped: EquipmentId;
  objectives: ObjectiveState[];
  activePrompt: { label: string; key: string; sub?: string } | null;
  playerPos: { x: number; y: number; z: number; yaw: number };
  worldRadius: number;
  riverConfig: ChapterDef['riverConfig'];
  minimapEntities: MinimapEntity[];
  inWater: boolean;
  onRaft: boolean;
  isClimbing: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isStealth: boolean;
  dangerAlert: string | null;
  toast: { id: number; text: string; tone: 'info' | 'warn' | 'good' | 'myth' } | null;
  activeDialogue: { speaker: string; text: string; kind: 'narracao' | 'dialogo' | 'documento' | 'lenda'; index: number; total: number } | null;
  chapterElapsed: number;
  totalPlaySeconds: number;
  discoveredDocs: string[];
  unlockedChapter: number;
  completedChapters: number[];
  deathReason: string;
  rescueProgress: number; // 0..1 for ending cutscene
}
