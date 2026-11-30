import { ConceptNode } from '../types/curriculum';
import { buildGraphIndex } from '../utils/dependencyGraph';
import { CURRICULUM_K2 } from './curriculumK2';
import { CURRICULUM_35 } from './curriculum35';
import { CURRICULUM_68 } from './curriculum68';
import { CURRICULUM_912 } from './curriculum912';
import { STRAND_ORDER } from './stagesMetadata';

const RAW_CONCEPTS: ConceptNode[] = [
  ...CURRICULUM_K2,
  ...CURRICULUM_35,
  ...CURRICULUM_68,
  ...CURRICULUM_912,
];

// Deterministic ascending 3D Astral Spiral layout from Grade K (bottom) to Grade 12 (summit)
export const ALL_CONCEPTS: ConceptNode[] = RAW_CONCEPTS.map((concept, idx) => {
  const gradeNorm = concept.gradeNum / 12; // 0 .. 1
  const strandIdx = STRAND_ORDER.indexOf(concept.strand);
  const baseAngle = (strandIdx / STRAND_ORDER.length) * Math.PI * 2;
  // Subtle helical twist per grade + slight offset for same-grade nodes
  const sameGradeOffset =
    RAW_CONCEPTS.slice(0, idx).filter((c) => c.gradeNum === concept.gradeNum).length * 0.48;
  const angle = baseAngle + gradeNorm * Math.PI * 1.6 + sameGradeOffset;
  const radius = 11.5 - gradeNorm * 2.2 + (strandIdx % 2) * 1.4;
  const y = -13 + gradeNorm * 26;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  return {
    ...concept,
    position3D: [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))],
  };
});

export const GRAPH_INDEX = buildGraphIndex(ALL_CONCEPTS);

export function getConceptById(id: string): ConceptNode | undefined {
  return GRAPH_INDEX.byId.get(id);
}
