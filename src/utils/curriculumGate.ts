import { ALL_CONCEPTS, getConceptById, GRAPH_INDEX } from '../data/curriculumIndex';
import { ConceptNode, PlayerProgressState } from '../types/curriculum';
import { getAncestors } from './dependencyGraph';

export interface DeclaredPrerequisiteInfo {
  node: ConceptNode;
  whyNeeded: string;
  strength: 'core' | 'supporting';
  stars: number;
  met: boolean;
}

export interface UnmetPrerequisiteInfo {
  node: ConceptNode;
  whyNeeded: string;
  strength: 'core' | 'supporting';
}

export interface CompletedFoundationInfo {
  node: ConceptNode;
  stars: number;
  isDeclaredPrerequisite: boolean;
}

export interface CurriculumEntryDecision {
  concept: ConceptNode | null;
  allowed: boolean;
  mode: 'open' | 'campaign';
  declaredPrerequisites: DeclaredPrerequisiteInfo[];
  metDeclaredPrerequisites: DeclaredPrerequisiteInfo[];
  unmetPrerequisites: UnmetPrerequisiteInfo[];
  completedFoundations: CompletedFoundationInfo[];
  totalFoundationCount: number;
  availableToStart: ConceptNode[];
}

const CONCEPT_ORDER = new Map<string, number>(ALL_CONCEPTS.map((c, idx) => [c.id, idx]));

export function isNodeUnlocked(
  conceptId: string,
  progress: PlayerProgressState
): boolean {
  if (progress.unlockAllMode) return true;
  const node = getConceptById(conceptId);
  if (!node) return false;
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((p) => (progress.starsByConcept[p.fromId] ?? 0) > 0);
}

/**
 * Evaluates Campaign unlock strictly from assessed starsByConcept
 * (exploration-only dimensions cannot unlock a node).
 */
function isCampaignNodeUnlocked(
  node: ConceptNode,
  starsByConcept: Record<string, number>
): boolean {
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((p) => (starsByConcept[p.fromId] ?? 0) > 0);
}

/**
 * Walks only the unmet prerequisite subgraph of `concept` so already-met
 * prerequisite branches do not surface unnecessary upstream work.
 */
function collectUnmetRequiredSubgraph(
  concept: ConceptNode,
  starsByConcept: Record<string, number>
): ConceptNode[] {
  const visited = new Set<string>();
  const requiredNodes: ConceptNode[] = [];
  const queue: ConceptNode[] = [];

  for (const p of concept.prerequisites) {
    if ((starsByConcept[p.fromId] ?? 0) > 0) continue;
    const node = getConceptById(p.fromId);
    if (node && !visited.has(node.id)) {
      visited.add(node.id);
      queue.push(node);
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    requiredNodes.push(cur);
    for (const p of cur.prerequisites) {
      if ((starsByConcept[p.fromId] ?? 0) > 0) continue;
      const parent = getConceptById(p.fromId);
      if (parent && !visited.has(parent.id)) {
        visited.add(parent.id);
        queue.push(parent);
      }
    }
  }

  return requiredNodes;
}

export function evaluateCurriculumEntry(
  conceptId: string | null,
  progress: PlayerProgressState
): CurriculumEntryDecision {
  const mode: 'open' | 'campaign' = progress.unlockAllMode ? 'open' : 'campaign';
  const concept = conceptId ? getConceptById(conceptId) ?? null : null;

  if (!concept) {
    return {
      concept: null,
      allowed: false,
      mode,
      declaredPrerequisites: [],
      metDeclaredPrerequisites: [],
      unmetPrerequisites: [],
      completedFoundations: [],
      totalFoundationCount: 0,
      availableToStart: [],
    };
  }

  const declaredIds = new Set(concept.prerequisites.map((p) => p.fromId));
  const declaredPrerequisites: DeclaredPrerequisiteInfo[] = [];
  for (const p of concept.prerequisites) {
    const node = getConceptById(p.fromId);
    if (!node) continue;
    const stars = progress.starsByConcept[p.fromId] ?? 0;
    declaredPrerequisites.push({
      node,
      whyNeeded: p.whyNeeded,
      strength: p.strength,
      stars,
      met: stars > 0,
    });
  }

  const metDeclaredPrerequisites = declaredPrerequisites.filter((d) => d.met);
  const unmetPrerequisites: UnmetPrerequisiteInfo[] = declaredPrerequisites
    .filter((d) => !d.met)
    .map(({ node, whyNeeded, strength }) => ({ node, whyNeeded, strength }));

  const ancestors = getAncestors(concept.id, GRAPH_INDEX);
  const completedFoundations: CompletedFoundationInfo[] = ancestors
    .filter((anc) => (progress.starsByConcept[anc.node.id] ?? 0) > 0)
    .map((anc) => ({
      node: anc.node,
      stars: progress.starsByConcept[anc.node.id] ?? 0,
      isDeclaredPrerequisite: declaredIds.has(anc.node.id),
    }));

  const allowed = progress.unlockAllMode || unmetPrerequisites.length === 0;

  const availableToStart: ConceptNode[] = [];
  const seenAvailable = new Set<string>();
  const addAvailable = (node: ConceptNode | undefined) => {
    if (!node || seenAvailable.has(node.id)) return;
    seenAvailable.add(node.id);
    availableToStart.push(node);
  };

  if (!allowed) {
    // 1. Direct unmet prerequisites that are already unlocked right now come first
    const unlockedDirect = unmetPrerequisites
      .map((u) => u.node)
      .filter((n) => isCampaignNodeUnlocked(n, progress.starsByConcept))
      .sort(
        (a, b) =>
          a.gradeNum - b.gradeNum ||
          (CONCEPT_ORDER.get(a.id) ?? 0) - (CONCEPT_ORDER.get(b.id) ?? 0)
      );
    for (const node of unlockedDirect) {
      addAvailable(node);
    }

    // 2. Unlocked unmastered nodes inside the required unmet prerequisite subgraph
    const unmetSubgraph = collectUnmetRequiredSubgraph(concept, progress.starsByConcept);
    const unlockedUpstream = unmetSubgraph
      .filter(
        (node) =>
          (progress.starsByConcept[node.id] ?? 0) === 0 &&
          isCampaignNodeUnlocked(node, progress.starsByConcept)
      )
      .sort(
        (a, b) =>
          a.gradeNum - b.gradeNum ||
          (CONCEPT_ORDER.get(a.id) ?? 0) - (CONCEPT_ORDER.get(b.id) ?? 0)
      );
    for (const node of unlockedUpstream) {
      addAvailable(node);
    }

    // 3. Fallback safety net
    if (availableToStart.length === 0) {
      addAvailable(getConceptById('k-counting'));
    }
  }

  return {
    concept,
    allowed,
    mode,
    declaredPrerequisites,
    metDeclaredPrerequisites,
    unmetPrerequisites,
    completedFoundations,
    totalFoundationCount: ancestors.length,
    availableToStart,
  };
}

/**
 * Deterministically simulates following Campaign prerequisite recommendations
 * from `initialProgress` (e.g. 0/87 stars) to verify strict DAG reachability.
 */
export function simulateCampaignReachability(
  targetConceptId: string,
  initialProgress: PlayerProgressState
): {
  reachable: boolean;
  steps: string[];
  finalDecision: CurriculumEntryDecision;
} {
  let sim: PlayerProgressState = {
    ...initialProgress,
    unlockAllMode: false,
    starsByConcept: { ...initialProgress.starsByConcept },
  };
  const steps: string[] = [];
  const maxSteps = ALL_CONCEPTS.length + 1;

  for (let i = 0; i < maxSteps; i++) {
    const decision = evaluateCurriculumEntry(targetConceptId, sim);
    if (decision.allowed) {
      return { reachable: true, steps, finalDecision: decision };
    }
    const next = decision.availableToStart[0];
    if (!next) {
      return { reachable: false, steps, finalDecision: decision };
    }
    const nextCheck = evaluateCurriculumEntry(next.id, sim);
    if (!nextCheck.allowed) {
      return { reachable: false, steps, finalDecision: decision };
    }
    steps.push(next.id);
    sim = {
      ...sim,
      starsByConcept: {
        ...sim.starsByConcept,
        [next.id]: 3,
      },
    };
  }

  return {
    reachable: false,
    steps,
    finalDecision: evaluateCurriculumEntry(targetConceptId, sim),
  };
}
