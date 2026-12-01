export type CognitiveStageId =
  | 'sprout_k2'
  | 'builder_35'
  | 'navigator_68'
  | 'architect_912';

export type StrandId =
  | 'number'
  | 'algebra'
  | 'geometry'
  | 'measurement'
  | 'trig'
  | 'calculus_stats';

export type GradeId =
  | 'K'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11'
  | '12';

export const ALL_GRADES: GradeId[] = [
  'K',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
];

export type Sim2DEngineType =
  | 'counting_tenframe'
  | 'number_line_jump'
  | 'area_array_grid'
  | 'fraction_visual'
  | 'geometry_builder_2d'
  | 'ratio_and_balance'
  | 'coordinate_grapher'
  | 'conic_and_trig_wave'
  | 'vector_matrix_2d'
  | 'sequence_series'
  | 'probability_galton_bayes'
  | 'calculus_lab';

export type Model3DType =
  | 'blocks_base_ten_3d'
  | 'polyhedra_nets_3d'
  | 'fraction_tower_3d'
  | 'balance_elevator_3d'
  | 'pythagorean_circle_3d'
  | 'trajectory_surface_3d'
  | 'double_cone_conics_3d'
  | 'helix_wave_3d'
  | 'matrix_series_3d'
  | 'calculus_prob_3d';

export interface ExplanatoryLens {
  id: 'concrete' | 'visual' | 'structural';
  label: string;
  cognitiveFit: string;
  mentorLine: string;
  headline: string;
  explanation: string;
  mathLatex?: string;
  keyTakeaway: string;
  diagramHint: {
    type:
      | 'tenframe'
      | 'numberline'
      | 'array'
      | 'fraction_bar'
      | 'balance'
      | 'triangle'
      | 'parabola'
      | 'wave'
      | 'cone'
      | 'matrix'
      | 'series'
      | 'bayes'
      | 'calculus';
    caption: string;
    values?: number[];
  };
}

export interface RealWorldScenario {
  title: string;
  professionOrContext: string;
  narrative: string;
  practicalSteps: string[];
  calculatorConfig: {
    inputLabel: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    defaultValue: number;
    secondInputLabel?: string;
    secondUnit?: string;
    secondMin?: number;
    secondMax?: number;
    secondStep?: number;
    secondDefaultValue?: number;
    outputLabel: string;
    formulaDescription: string;
    computeId: string;
  };
}

export interface DependencyEdge {
  fromId: string;
  whyNeeded: string;
  strength: 'core' | 'supporting';
}

export interface CrossStrandBridge {
  targetId: string;
  relationship: string;
}

export interface ChallengeQuestion {
  id: string;
  type: 'interactive_slider' | 'grid_builder' | 'mission_choice';
  prompt: string;
  realWorldContext: string;
  // For mission_choice
  options?: string[];
  correctIndex?: number;
  // For interactive_slider
  sliderConfig?: {
    label: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    target: number;
    tolerance: number;
    visualHintType: 'numberline' | 'angle' | 'slope' | 'balance' | 'wave' | 'area' | 'calculus' | 'ratio';
    secondaryParam?: number;
  };
  // For grid_builder
  gridConfig?: {
    rows: number;
    cols: number;
    targetCount: number;
    exactShape?: { rows: number; cols: number };
    mode: 'count' | 'rectangle' | 'fraction';
    cellLabel?: string;
  };
  hint: string;
  explanation: string;
  prerequisiteRescueId?: string;
  tailoredWrongFeedback?: Record<number, string>;
}

export interface Sim2DConfig {
  engine: Sim2DEngineType;
  title: string;
  subtitle: string;
  presetParams: Record<string, number | string | boolean>;
  discoveryPrompts: string[];
}

export interface Model3DConfig {
  model: Model3DType;
  title: string;
  subtitle: string;
  presetParams: Record<string, number | string | boolean>;
  spatialInsight: string;
}

export interface ConceptNode {
  id: string;
  grade: GradeId;
  gradeNum: number; // 0 for K, 1..12
  stage: CognitiveStageId;
  strand: StrandId;
  title: string;
  subtitle: string;
  iconEmoji: string;
  estimatedMinutes: number;
  summary: string;
  lenses: [ExplanatoryLens, ExplanatoryLens, ExplanatoryLens];
  realWorld: RealWorldScenario;
  sim2d: Sim2DConfig;
  model3d: Model3DConfig;
  challenges: ChallengeQuestion[];
  transferBank?: ChallengeQuestion[];
  prerequisites: DependencyEdge[];
  bridges: CrossStrandBridge[];
  position3D?: [number, number, number];
}

export interface CognitiveStageMeta {
  id: CognitiveStageId;
  name: string;
  realmTitle: string;
  gradesLabel: string;
  agesLabel: string;
  piagetStage: string;
  pedagogicalStrategy: string;
  mentorPersona: string;
  mentorGreeting: string;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
  bgGradient: string;
}

export interface StrandMeta {
  id: StrandId;
  name: string;
  shortName: string;
  color: string;
  description: string;
}

export interface RealmBossTrial {
  stageId: CognitiveStageId;
  title: string;
  subtitle: string;
  storySetup: string;
  requiredConceptIds: string[];
  rewardTitle: string;
  rewardXP: number;
  questions: ChallengeQuestion[];
}

export type OverworldView = 'atlas3d' | 'matrix2d' | 'pathfinder';

export type DimensionKey = 'lens' | 'sim2d' | 'model3d' | 'quest';

export type TransferOutcomeStatus =
  | 'unstarted'
  | 'misconception_flagged'
  | 'assisted_practice'
  | 'transfer_verified';

export interface ConceptEvidence {
  status: TransferOutcomeStatus;
  misconceptionCount: number;
  assistedCorrectionCount: number;
  transferVerified: boolean;
  transferItemId?: string;
  pendingTransferIndex: number | null;
  lastFeedbackSummary?: string;
}

export interface RewardGrant {
  xp: number;
  shards: number;
}

export interface CampaignGoalState {
  targetConceptId: string;
  requestedTab: DimensionKey;
  originView: OverworldView;
  updatedAt: number;
}

export interface PlayerProgressState {
  starsByConcept: Record<string, number>;
  xp: number;
  insightShards: number;
  currentStreak: number;
  bestStreak: number;
  exploredDimensions: Record<string, DimensionKey[]>;
  conceptEvidence: Record<string, ConceptEvidence>;
  bossClearedByStage: Record<string, boolean>;
  rewardLedger?: Record<string, RewardGrant>;
  untrackedXp?: number;
  untrackedShards?: number;
  campaignGoal?: CampaignGoalState | null;
  goalUpdatedAt?: number;
  modeUpdatedAt?: number;
  soundUpdatedAt?: number;
  unlockAllMode: boolean;
  soundEnabled: boolean;
  hasSeenWelcome: boolean;
}
