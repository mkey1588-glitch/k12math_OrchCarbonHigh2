import { getConceptById, GRAPH_INDEX } from '../data/curriculumIndex';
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

export interface CurriculumEntryDecision {
  concept: ConceptNode | null;
  allowed: boolean;
  mode: 'open' | 'campaign';
  declaredPrerequisites: DeclaredPrerequisiteInfo[];
  unmetPrerequisites: UnmetPrerequisiteInfo[];
  availableToStart: ConceptNode[];
}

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
 * Computes unlocked concepts in Campaign mode against saved prerequisites only
 * (ignoring unlockAllMode) so prerequisite recommendations remain actionable.
 */
function isCampaignNodeUnlocked(
  node: ConceptNode,
  starsByConcept: Record<string, number>
): boolean {
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((p) => (starsByConcept[p.fromId] ?? 0) > 0);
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
      unmetPrerequisites: [],
      availableToStart: [],
    };
  }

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

  const unmetPrerequisites: UnmetPrerequisiteInfo[] = declaredPrerequisites
    .filter((d) => !d.met)
    .map(({ node, whyNeeded, strength }) => ({ node, whyNeeded, strength }));

  const allowed = progress.unlockAllMode || unmetPrerequisites.length === 0;

  const availableToStart: ConceptNode[] = [];
  const seenAvailable = new Set<string>();
  const addAvailable = (node: ConceptNode | undefined) => {
    if (!node || seenAvailable.has(node.id)) return;
    seenAvailable.add(node.id);
    availableToStart.push(node);
  };

  if (!allowed) {
    // 1. Any declared unmet prerequisite that is itself unlocked right now
    for (const unmet of unmetPrerequisites) {
      if (isCampaignNodeUnlocked(unmet.node, progress.starsByConcept)) {
        addAvailable(unmet.node);
      }
    }

    // 2. Otherwise walk upstream ancestors for uncompleted unlocked foundations
    const ancestors = getAncestors(concept.id, GRAPH_INDEX);
    for (const anc of ancestors) {
      const stars = progress.starsByConcept[anc.node.id] ?? 0;
      if (stars === 0 && isCampaignNodeUnlocked(anc.node, progress.starsByConcept)) {
        addAvailable(anc.node);
      }
    }

    // 3. Fallback if all ancestors are completed but a declared prerequisite still lacks a star
    if (availableToStart.length === 0) {
      addAvailable(getConceptById('k-counting'));
    }
  }

  return {
    concept,
    allowed,
    mode,
    declaredPrerequisites,
    unmetPrerequisites,
    availableToStart,
  };
}
