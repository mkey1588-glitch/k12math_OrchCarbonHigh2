# NUMINA — The K–12 Mathematical Odyssey

An interactive, browser-native **3D/2D K–12 mathematics game** covering all **13 grade levels (Kindergarten through Grade 12)** across **29 interconnected concept nodes**, **4 Piaget/Bruner cognitive development realms**, **12 live 2D animation labs**, **10 live Three.js 3D model studios**, and an explicit **K–12 Logical Dependency Graph & Pathfinder**.

## Quick Start

```bash
pnpm install
pnpm run verify:curriculum
pnpm run dev
```

Production build & typecheck:

```bash
pnpm install --frozen-lockfile
pnpm run build
```

## Verification & Automated Tests

```bash
pnpm run verify:curriculum
pnpm run test:unit
pnpm run test:e2e
```

To run the end-to-end browser suite directly against the live production deployment:

```bash
PLAYWRIGHT_BASE_URL=https://k12math-orchcarbonhigh2.vercel.app pnpm run test:e2e
```

## Architecture & Pedagogical Design

### 1. Four Cognitive Development Realms
- **Sprout Realm (`sprout_k2`, Grades K–2, Ages 5–8) — *The Sprouting Meadow***: Preoperational to early concrete enactive play with subitizing ten-frames, Make-a-Ten bridges, base-10 crystal carts, frog-leap number lines, and bento arrays.
- **Builder Realm (`builder_35`, Grades 3–5, Ages 8–11) — *The Clockwork Archipelago***: Concrete-operational pictorial-to-symbolic bridges covering distributive area grids, unit fractions, prime gears, decimal/angle turns, stained-glass fraction multiplication, and 3D prism volume.
- **Navigator Realm (`navigator_68`, Grades 6–8, Ages 11–14) — *The Neon Metropolis***: Transitional abstract modeling with proportional fuel mixers, ocean-to-orbit negative integers, mechanical fulcrum equations, $\pi$ wheels, linear slope triangles, Pythagoras, and dual-drone systems.
- **Architect Realm (`architect_912`, Grades 9–12, Ages 14–18) — *The Celestial Citadel***: Formal-operational deductive synthesis spanning projectile quadratics, exponential/log mirrors, SOH-CAH-TOA similarity, 3D double-cone conic sections, unit-circle waves & 3D helices, 2D/3D matrices, infinite series, Bayes' Theorem, derivatives, and Riemann integrals.

### 2. Multi-Dimensional Concept Chambers
Every single one of the **29 K–12 concepts** includes:
1. **3 Cognitive-Stage-Tailored Explanatory Lenses** (`concrete`, `visual`, `structural`) with KaTeX notation and schematic diagrams.
2. **Real-Life Scenario & Live Practical Calculator** grounded in engineering, architecture, science, medicine, and daily life.
3. **Interactive 2D Animation Lab** (12 specialized Canvas/SVG simulation engines + guided discovery prompts).
4. **Interactive 3D Model Studio** (10 Three.js WebGL models with `OrbitControls`, live dimension/angle/slice sliders, wireframe & spin toggles).
5. **Game-Based Mastery Quests & Realm Boss Trials** (interactive target-tuning sliders, grid builders, scenario choices, streak multipliers, stage-adapted hints, Prerequisite Rescue jumps, and procedural wave replay).

### 3. Logical Dependencies & Knowledge Graph
- **3D Astral Constellation Galaxy** (`src/components/overworld/AstralAtlas3D.tsx`): Spiraling K–12 cosmos with `UnrealBloomPass` and animated energy pulses flowing along prerequisite conduits.
- **2D K–12 Dependency Matrix & Concept Bridge Pathfinder** (`src/components/overworld/KnowledgeGraph2D.tsx`): 13-column (`K`–`12`) × 6-strand architectural map with curved Bezier dependency & cross-strand bridge arcs, plus shortest-path logical chain tracing between any two K–12 concepts.
