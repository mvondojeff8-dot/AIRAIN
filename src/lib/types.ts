export type EnvelopeKey =
  | 'dime'
  | 'essentielles'
  | 'epargne'
  | 'investissement'
  | 'loisirs';

export interface EnvelopeAllocation {
  dime: number;
  essentielles: number;
  epargne: number;
  investissement: number;
  loisirs: number;
}

export type EnvelopeExecutionStatus = 'en_attente' | 'effectue';

export type EnvelopeStatuses = Record<EnvelopeKey, EnvelopeExecutionStatus>;

export interface IncomeEntry {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  source: string;
  note?: string;
  allocation: EnvelopeAllocation;
  envelopeStatuses?: EnvelopeStatuses;
  createdAtIso: string;
}

export interface ExpenseEntry {
  id: string;
  amount: number;
  envelope: EnvelopeKey;
  date: string; // YYYY-MM-DD
  label: string;
  createdAtIso: string;
}

export type MaritalStatus = 'celibataire' | 'marie' | 'couple_enfants' | 'parent_solo';
export type HousingType = 'locataire' | 'proprietaire' | 'heberge';

export interface MonthlyFixedCharges {
  logement: number;
  alimentation: number;
  transport: number;
  sante: number;
  scolarite: number;
  garde: number;
  factures: number;
  impots: number;
}

export interface LivingBenchmarkSource {
  indicateur: string;
  valeur: string;
  source: string;
  date: string;
}

export interface LivingAnalysisResult {
  diagnosticCroissance: string;
  reperesSources: LivingBenchmarkSource[];
  leviersPrioritaires: string[];
  avertissement: string;
  groundingSources: Array<{ title: string; url: string }>;
  generatedAt: string;
}

export type AllocationPlanMode = 'recovery' | 'standard';
export type RecoveryPhaseId = 'phase_1' | 'phase_2' | 'phase_3' | 'phase_4';
export type RecoveryPhaseSelection = 'auto' | RecoveryPhaseId;

export interface AllocationPlanConfig {
  mode: AllocationPlanMode;
  recoveryStartDate: string; // YYYY-MM-DD
  phaseSelection: RecoveryPhaseSelection;
}

export interface LivingProfile {
  maritalStatus: MaritalStatus;
  childrenCount: number;
  city: string;
  housingType: HousingType;
  monthlyFixedCharges: MonthlyFixedCharges;
  customSources?: string[];
  allocationPlan?: AllocationPlanConfig;
  lastAnalysis?: LivingAnalysisResult | null;
}

export type IdeaStage = 'idee' | 'preparation' | 'lancement' | 'actif';

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TrainingLink {
  title: string;
  url: string;
  isPaid: boolean;
  sourceDate?: string;
}

export interface GrowthIdea {
  id: string;
  title: string;
  domain: string;
  stage: IdeaStage;
  estimatedCapital: number;
  notes?: string;
  advice: string[];
  learningPlan: string[];
  launchPlan: string[];
  trainingLinks: TrainingLink[];
  searchSuggestions: string[];
  checklist: ChecklistItem[];
  createdAtIso: string;
}

export interface AirainState {
  incomes: IncomeEntry[];
  expenses: ExpenseEntry[];
  profile: LivingProfile;
  ideas: GrowthIdea[];
}
