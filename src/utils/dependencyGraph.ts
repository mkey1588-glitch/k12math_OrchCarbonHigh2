import { ALL_GRADES, ConceptNode, GradeId } from '../types/curriculum';

export interface GraphIndex {
  byId: Map<string, ConceptNode>;
  childrenById: Map<string, Array<{ toId: string; whyNeeded: string; strength: 'core' | 'supporting' }>>;
}

export function buildGraphIndex(nodes: ConceptNode[]): GraphIndex {
  const byId = new Map<string, ConceptNode>();
  const childrenById = new Map<
    string,
    Array<{ toId: string; whyNeeded: string; strength: 'core' | 'supporting' }>
  >();

  for (const node of nodes) {
    byId.set(node.id, node);
    childrenById.set(node.id, []);
  }

  for (const node of nodes) {
    for (const prereq of node.prerequisites) {
      const list = childrenById.get(prereq.fromId);
      if (list) {
        list.push({
          toId: node.id,
          whyNeeded: prereq.whyNeeded,
          strength: prereq.strength,
        });
      }
    }
  }

  return { byId, childrenById };
}

export interface LineageItem {
  node: ConceptNode;
  depth: number;
  whyNeeded: string;
}

export function getAncestors(
  nodeId: string,
  index: GraphIndex
): LineageItem[] {
  const visited = new Set<string>();
  const result: LineageItem[] = [];
  const queue: Array<{ id: string; depth: number; whyNeeded: string }> = [];

  const start = index.byId.get(nodeId);
  if (!start) return result;

  for (const p of start.prerequisites) {
    queue.push({ id: p.fromId, depth: 1, whyNeeded: p.whyNeeded });
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.add(current.id);
    const node = index.byId.get(current.id);
    if (!node) continue;
    result.push({
      node,
      depth: current.depth,
      whyNeeded: current.whyNeeded,
    });
    for (const parent of node.prerequisites) {
      if (!visited.has(parent.fromId)) {
        queue.push({
          id: parent.fromId,
          depth: current.depth + 1,
          whyNeeded: parent.whyNeeded,
        });
      }
    }
  }

  return result.sort((a, b) => a.node.gradeNum - b.node.gradeNum || a.depth - b.depth);
}

export function getDescendants(
  nodeId: string,
  index: GraphIndex
): LineageItem[] {
  const visited = new Set<string>();
  const result: LineageItem[] = [];
  const queue: Array<{ id: string; depth: number; whyNeeded: string }> = [];

  const direct = index.childrenById.get(nodeId) ?? [];
  for (const d of direct) {
    queue.push({ id: d.toId, depth: 1, whyNeeded: d.whyNeeded });
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.add(current.id);
    const node = index.byId.get(current.id);
    if (!node) continue;
    result.push({
      node,
      depth: current.depth,
      whyNeeded: current.whyNeeded,
    });
    const next = index.childrenById.get(current.id) ?? [];
    for (const child of next) {
      if (!visited.has(child.toId)) {
        queue.push({
          id: child.toId,
          depth: current.depth + 1,
          whyNeeded: child.whyNeeded,
        });
      }
    }
  }

  return result.sort((a, b) => a.node.gradeNum - b.node.gradeNum || a.depth - b.depth);
}

export interface ConceptualPathStep {
  node: ConceptNode;
  transitionReason: string | null;
  edgeType: 'prerequisite' | 'bridge' | 'start';
}

export function findConceptualPath(
  startId: string,
  targetId: string,
  index: GraphIndex
): ConceptualPathStep[] {
  if (startId === targetId) {
    const node = index.byId.get(startId);
    return node ? [{ node, transitionReason: null, edgeType: 'start' }] : [];
  }

  // First try forward directed prerequisite path (foundation -> target)
  const parentMap = new Map<
    string,
    { prevId: string; reason: string; edgeType: 'prerequisite' | 'bridge' }
  >();
  const visited = new Set<string>([startId]);
  const queue: string[] = [startId];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetId) {
      found = true;
      break;
    }
    const children = index.childrenById.get(cur) ?? [];
    for (const ch of children) {
      if (!visited.has(ch.toId)) {
        visited.add(ch.toId);
        parentMap.set(ch.toId, {
          prevId: cur,
          reason: ch.whyNeeded,
          edgeType: 'prerequisite',
        });
        queue.push(ch.toId);
      }
    }
  }

  // Fallback: shortest undirected dependency + cross-strand bridge path
  if (!found) {
    parentMap.clear();
    visited.clear();
    visited.add(startId);
    queue.length = 0;
    queue.push(startId);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === targetId) {
        found = true;
        break;
      }
      const curNode = index.byId.get(cur);
      if (!curNode) continue;

      const neighbors: Array<{
        id: string;
        reason: string;
        edgeType: 'prerequisite' | 'bridge';
      }> = [];

      for (const ch of index.childrenById.get(cur) ?? []) {
        neighbors.push({
          id: ch.toId,
          reason: ch.whyNeeded,
          edgeType: 'prerequisite',
        });
      }
      for (const pr of curNode.prerequisites) {
        neighbors.push({
          id: pr.fromId,
          reason: `Built from prerequisite: ${pr.whyNeeded}`,
          edgeType: 'prerequisite',
        });
      }
      for (const br of curNode.bridges) {
        neighbors.push({
          id: br.targetId,
          reason: `Cross-strand bridge: ${br.relationship}`,
          edgeType: 'bridge',
        });
      }

      for (const nb of neighbors) {
        if (!visited.has(nb.id) && index.byId.has(nb.id)) {
          visited.add(nb.id);
          parentMap.set(nb.id, {
            prevId: cur,
            reason: nb.reason,
            edgeType: nb.edgeType,
          });
          queue.push(nb.id);
        }
      }
    }
  }

  if (!found) return [];

  const steps: ConceptualPathStep[] = [];
  let cursor: string | undefined = targetId;
  while (cursor) {
    const node = index.byId.get(cursor);
    if (!node) break;
    const edge = parentMap.get(cursor);
    steps.push({
      node,
      transitionReason: edge ? edge.reason : null,
      edgeType: edge ? edge.edgeType : 'start',
    });
    cursor = edge?.prevId;
  }

  return steps.reverse();
}

export interface CurriculumValidationResult {
  valid: boolean;
  conceptCount: number;
  gradesCovered: GradeId[];
  missingGrades: GradeId[];
  errors: string[];
}

export function validateCurriculumDAG(
  nodes: ConceptNode[]
): CurriculumValidationResult {
  const errors: string[] = [];
  const byId = new Map<string, ConceptNode>();
  const gradesSet = new Set<GradeId>();

  for (const n of nodes) {
    if (byId.has(n.id)) {
      errors.push(`Duplicate concept id: ${n.id}`);
    }
    byId.set(n.id, n);
    gradesSet.add(n.grade);

    if (n.lenses.length !== 3) {
      errors.push(`${n.id} does not have exactly 3 lenses.`);
    }
    if (!n.realWorld || n.realWorld.practicalSteps.length < 2) {
      errors.push(`${n.id} has incomplete real-world scenario.`);
    }
    if (!n.challenges || n.challenges.length < 4) {
      errors.push(`${n.id} has fewer than 4 challenge questions.`);
    }
  }

  for (const n of nodes) {
    for (const p of n.prerequisites) {
      const target = byId.get(p.fromId);
      if (!target) {
        errors.push(`${n.id} references missing prerequisite: ${p.fromId}`);
      } else if (target.gradeNum > n.gradeNum) {
        errors.push(
          `${n.id} (Grade ${n.grade}) has prerequisite ${p.fromId} from a higher grade (Grade ${target.grade}).`
        );
      }
    }
    for (const b of n.bridges) {
      if (!byId.has(b.targetId)) {
        errors.push(`${n.id} references missing bridge target: ${b.targetId}`);
      }
    }
  }

  // Cycle detection via Kahn / DFS
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (id: string) => {
    if (visiting.has(id)) {
      errors.push(`Cycle detected involving ${id}`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const node = byId.get(id);
    if (node) {
      for (const p of node.prerequisites) {
        dfs(p.fromId);
      }
    }
    visiting.delete(id);
    visited.add(id);
  };

  for (const n of nodes) {
    dfs(n.id);
  }

  const missingGrades = ALL_GRADES.filter((g) => !gradesSet.has(g));
  if (missingGrades.length > 0) {
    errors.push(`Missing grades: ${missingGrades.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    conceptCount: nodes.length,
    gradesCovered: ALL_GRADES.filter((g) => gradesSet.has(g)),
    missingGrades,
    errors,
  };
}
