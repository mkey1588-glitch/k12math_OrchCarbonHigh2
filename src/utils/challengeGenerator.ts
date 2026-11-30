import { ChallengeQuestion, ConceptNode } from '../types/curriculum';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateProceduralWave(concept: ConceptNode): ChallengeQuestion[] {
  const base = [...concept.challenges];
  // Add a fresh procedural question tailored to the concept's grade & stage
  let bonus: ChallengeQuestion | null = null;

  if (concept.id === 'k-counting') {
    const n = randInt(4, 9);
    bonus = {
      id: `proc-${concept.id}-${Date.now()}`,
      type: 'grid_builder',
      prompt: `Bonus Meadow Quest: Light up exactly ${n} fireflies on the ten-frame!`,
      realWorldContext: 'Subitizing groups of 5 + extras without recounting from 1.',
      gridConfig: { rows: 2, cols: 5, targetCount: n, mode: 'count', cellLabel: '✨' },
      hint: `Fill the top row of 5 first, then add ${Math.max(0, n - 5)} on the bottom row.`,
      explanation: `5 on top + ${Math.max(0, n - 5)} below makes ${n} fireflies instantly recognizable!`,
    };
  } else if (concept.id === 'g1-make-ten') {
    const a = randInt(6, 9);
    const b = randInt(3, 8);
    const sum = a + b;
    bonus = {
      id: `proc-${concept.id}-${Date.now()}`,
      type: 'mission_choice',
      prompt: `Starberry Bakery Rush: You have ${a} berries in a tray and ${b} more in a basket. How many after bridging through 10?`,
      realWorldContext: 'Mental Make-a-Ten addition.',
      options: [`${sum - 1}`, `${sum}`, `${sum + 1}`, `${sum + 2}`],
      correctIndex: 1,
      hint: `Move ${10 - a} berry/berries from ${b} to turn ${a} into 10. How many remain in the basket?`,
      explanation: `${a} + ${b} = (${a} + ${10 - a}) + ${b - (10 - a)} = 10 + ${b - (10 - a)} = ${sum}.`,
    };
  } else if (concept.id === 'g3-mult-division') {
    const r = randInt(3, 6);
    const c = randInt(3, 7);
    bonus = {
      id: `proc-${concept.id}-${Date.now()}`,
      type: 'grid_builder',
      prompt: `Skyship Logistics: Highlight a rectangular cargo bay of ${r} rows × ${c} columns (${r * c} pods).`,
      realWorldContext: 'Area-model multiplication.',
      gridConfig: { rows: 7, cols: 8, targetCount: r * c, exactShape: { rows: r, cols: c }, mode: 'rectangle' },
      hint: `Select a rectangle ${r} cells tall and ${c} cells wide.`,
      explanation: `A ${r} × ${c} rectangle contains ${r * c} pods; dividing ${r * c} by ${r} gives ${c}.`,
    };
  } else if (concept.id === 'g8-pythagoras') {
    const triples: Array<[number, number, number]> = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [9, 12, 15],
    ];
    const [a, b, c] = triples[randInt(0, triples.length - 1)];
    bonus = {
      id: `proc-${concept.id}-${Date.now()}`,
      type: 'interactive_slider',
      prompt: `Laser Zip-Line Calibration: Tower is ${a} m tall and anchor is ${b} m away. Set exact cable length c!`,
      realWorldContext: 'Right-triangle spatial engineering.',
      sliderConfig: {
        label: 'Cable Length c',
        unit: 'm',
        min: 3,
        max: 20,
        step: 1,
        target: c,
        tolerance: 0,
        visualHintType: 'area',
      },
      hint: `Compute ${a}² + ${b}² = ${a * a + b * b}, then take the square root.`,
      explanation: `√(${a}² + ${b}²) = √${a * a + b * b} = ${c} m.`,
    };
  } else if (concept.id === 'g12-derivatives') {
    const t = randInt(2, 6);
    const vel = 6 * t + 2;
    bonus = {
      id: `proc-${concept.id}-${Date.now()}`,
      type: 'interactive_slider',
      prompt: `Rocket Telemetry: Position is s(t) = 3t² + 2t. Tune the speedometer to the exact instantaneous velocity at t = ${t} s!`,
      realWorldContext: 'Instantaneous derivative s\'(t) = 6t + 2.',
      sliderConfig: {
        label: 'Velocity v(t)',
        unit: 'm/s',
        min: 5,
        max: 45,
        step: 1,
        target: vel,
        tolerance: 1,
        visualHintType: 'calculus',
      },
      hint: `Power rule on 3t² + 2t gives s'(t) = 6t + 2. Plug in t = ${t}.`,
      explanation: `s'(${t}) = 6(${t}) + 2 = ${vel} m/s.`,
    };
  }

  return bonus ? [...base, bonus] : base;
}
