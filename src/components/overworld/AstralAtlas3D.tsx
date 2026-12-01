import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Compass, GitBranch, Lock, Sparkles, Star } from 'lucide-react';
import { ALL_CONCEPTS, getConceptById, GRAPH_INDEX } from '../../data/curriculumIndex';
import { STAGE_ORDER, STAGES_META, STRANDS_META } from '../../data/stagesMetadata';
import { useGame } from '../../state/GameContext';
import { audioEngine } from '../../utils/audioEngine';
import { findConceptualPath, getAncestors, getDescendants } from '../../utils/dependencyGraph';
import { evaluateCurriculumEntry } from '../../utils/curriculumGate';
import { CognitiveStageId } from '../../types/curriculum';

export const AstralAtlas3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const {
    progress,
    stageFilter,
    strandFilter,
    selectedConceptId,
    hoveredNodeId,
    pinnedLineageId,
    overworldView,
    pathStartId,
    pathTargetId,
    isConceptUnlocked,
    setSelectedConceptId,
    setHoveredNodeId,
    setPinnedLineageId,
    setActiveConceptId,
  } = useGame();

  const matchingConcepts = useMemo(
    () =>
      ALL_CONCEPTS.filter(
        (c) =>
          (stageFilter === 'all' || c.stage === stageFilter) &&
          (strandFilter === 'all' || c.strand === strandFilter)
      ),
    [stageFilter, strandFilter]
  );

  useEffect(() => {
    if (
      matchingConcepts.length > 0 &&
      !matchingConcepts.some((c) => c.id === selectedConceptId)
    ) {
      setSelectedConceptId(matchingConcepts[0].id);
    }
  }, [matchingConcepts, selectedConceptId, setSelectedConceptId]);

  // Active highlight set (either from Pathfinder or hovered/pinned node)
  const highlightInfo = useMemo(() => {
    const activeNodes = new Set<string>();
    const ancestorSet = new Set<string>();
    const descendantSet = new Set<string>();
    const pathEdgeKeys = new Set<string>();

    if (overworldView === 'pathfinder') {
      const steps = findConceptualPath(pathStartId, pathTargetId, GRAPH_INDEX);
      steps.forEach((s, idx) => {
        activeNodes.add(s.node.id);
        if (idx > 0) {
          const prevId = steps[idx - 1].node.id;
          pathEdgeKeys.add(`${prevId}->${s.node.id}`);
          pathEdgeKeys.add(`${s.node.id}->${prevId}`);
        }
      });
      return { mode: 'path' as const, focusId: pathTargetId, activeNodes, ancestorSet, descendantSet, pathEdgeKeys };
    }

    const focusId = hoveredNodeId || pinnedLineageId;
    if (focusId) {
      activeNodes.add(focusId);
      for (const anc of getAncestors(focusId, GRAPH_INDEX)) {
        activeNodes.add(anc.node.id);
        ancestorSet.add(anc.node.id);
      }
      for (const desc of getDescendants(focusId, GRAPH_INDEX)) {
        activeNodes.add(desc.node.id);
        descendantSet.add(desc.node.id);
      }
      return { mode: 'lineage' as const, focusId, activeNodes, ancestorSet, descendantSet, pathEdgeKeys };
    }

    return { mode: 'none' as const, focusId: null, activeNodes, ancestorSet, descendantSet, pathEdgeKeys };
  }, [overworldView, pathStartId, pathTargetId, hoveredNodeId, pinnedLineageId]);

  const highlightRef = useRef(highlightInfo);
  highlightRef.current = highlightInfo;

  const filterRef = useRef({ stageFilter, strandFilter });
  filterRef.current = { stageFilter, strandFilter };

  const progressRef = useRef(progress);
  progressRef.current = progress;

  const cameraFocusTargetRef = useRef<THREE.Vector3 | null>(null);
  const cameraFlyPosRef = useRef<THREE.Vector3 | null>(null);

  // Smooth camera transition when switching Realm filter
  useEffect(() => {
    const yTargets: Record<CognitiveStageId | 'all', number> = {
      all: 0,
      sprout_k2: -10,
      builder_35: -3.5,
      navigator_68: 3.5,
      architect_912: 10,
    };
    const distMap: Record<CognitiveStageId | 'all', [number, number, number]> = {
      all: [0, 5, 32],
      sprout_k2: [16, -6, 18],
      builder_35: [-17, 1, 18],
      navigator_68: [16, 7, 18],
      architect_912: [0, 14, 21],
    };
    const y = yTargets[stageFilter];
    const [cx, cy, cz] = distMap[stageFilter];
    cameraFocusTargetRef.current = new THREE.Vector3(0, y, 0);
    cameraFlyPosRef.current = new THREE.Vector3(cx, cy, cz);
  }, [stageFilter]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050814, 0.011);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 250);
    camera.position.set(0, 5, 32);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 12;
    controls.maxDistance = 54;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;

    // Pause auto-rotate during manual interaction
    const stopAutoRotate = () => {
      cameraFocusTargetRef.current = null;
      cameraFlyPosRef.current = null;
    };
    controls.addEventListener('start', stopAutoRotate);

    // Post-processing with graceful fallback if UnrealBloomPass fails on headless drivers
    let composer: EffectComposer | null = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.72, 0.5, 0.25);
      composer.addPass(bloom);
    } catch {
      composer = null;
    }

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.8);
    scene.add(ambientLight);
    const keyLight = new THREE.PointLight(0x38bdf8, 2.2, 80);
    keyLight.position.set(16, 22, 18);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0xfacc15, 1.5, 80);
    rimLight.position.set(-18, -14, -14);
    scene.add(rimLight);

    // 2,400 Multi-color Astral Starfield
    const starCount = 2400;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#a78bfa'),
      new THREE.Color('#34d399'),
      new THREE.Color('#fbbf24'),
      new THREE.Color('#e2e8f0'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 28 + Math.random() * 75;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) * 0.8;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const col = palette[i % palette.length];
      starCol[i * 3] = col.r;
      starCol[i * 3 + 1] = col.g;
      starCol[i * 3 + 2] = col.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // 4 Cognitive Realm Orbital Rings
    const realmHeights: Record<CognitiveStageId, number> = {
      sprout_k2: -10.5,
      builder_35: -3.5,
      navigator_68: 3.5,
      architect_912: 10.5,
    };
    const ringGeo = new THREE.TorusGeometry(13.2, 0.045, 12, 120);
    const ringMats: THREE.MeshBasicMaterial[] = [];
    for (const sId of STAGE_ORDER) {
      const mat = new THREE.MeshBasicMaterial({
        color: STAGES_META[sId].primaryColor,
        transparent: true,
        opacity: 0.28,
      });
      ringMats.push(mat);
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = realmHeights[sId];
      scene.add(ring);
    }

    // Central K->12 Ascending Axis Beam
    const axisGeo = new THREE.CylinderGeometry(0.05, 0.05, 30, 12);
    const axisMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
    });
    const axisMesh = new THREE.Mesh(axisGeo, axisMat);
    scene.add(axisMesh);

    // Concept Crystal Meshes
    const nodeMeshes = new Map<
      string,
      {
        group: THREE.Group;
        crystal: THREE.Mesh;
        halo: THREE.Mesh;
        mat: THREE.MeshStandardMaterial;
        haloMat: THREE.MeshBasicMaterial;
        basePos: THREE.Vector3;
      }
    >();

    const sharedHaloGeo = new THREE.RingGeometry(0.95, 1.15, 32);
    const crystalGeos: Record<CognitiveStageId, THREE.BufferGeometry> = {
      sprout_k2: new THREE.IcosahedronGeometry(0.68, 0),
      builder_35: new THREE.OctahedronGeometry(0.72, 0),
      navigator_68: new THREE.DodecahedronGeometry(0.7, 0),
      architect_912: new THREE.OctahedronGeometry(0.78, 1),
    };

    for (const concept of ALL_CONCEPTS) {
      const [px, py, pz] = concept.position3D ?? [0, 0, 0];
      const basePos = new THREE.Vector3(px, py, pz);
      const stageColor = new THREE.Color(STAGES_META[concept.stage].primaryColor);
      const strandColor = new THREE.Color(STRANDS_META[concept.strand].color);
      const blended = stageColor.clone().lerp(strandColor, 0.35);

      const group = new THREE.Group();
      group.position.copy(basePos);

      const mat = new THREE.MeshStandardMaterial({
        color: blended,
        emissive: blended,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.5,
        transparent: true,
        opacity: 0.95,
      });

      const crystal = new THREE.Mesh(crystalGeos[concept.stage], mat);
      crystal.userData = { conceptId: concept.id };
      group.add(crystal);

      const haloMat = new THREE.MeshBasicMaterial({
        color: blended,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      });
      const halo = new THREE.Mesh(sharedHaloGeo, haloMat);
      group.add(halo);

      scene.add(group);
      nodeMeshes.set(concept.id, { group, crystal, halo, mat, haloMat, basePos });
    }

    // Prerequisite Curved Conduits + Animated Energy Pulses
    interface ConduitItem {
      fromId: string;
      toId: string;
      curve: THREE.CatmullRomCurve3;
      line: THREE.Line;
      lineMat: THREE.LineBasicMaterial;
      pulse: THREE.Mesh;
      pulseMat: THREE.MeshBasicMaterial;
      phase: number;
    }

    const conduits: ConduitItem[] = [];
    const pulseGeo = new THREE.SphereGeometry(0.13, 10, 10);

    ALL_CONCEPTS.forEach((concept, idx) => {
      const endPos = new THREE.Vector3(...(concept.position3D ?? [0, 0, 0]));
      concept.prerequisites.forEach((pr, pIdx) => {
        const parent = getConceptById(pr.fromId);
        if (!parent || !parent.position3D) return;
        const startPos = new THREE.Vector3(...parent.position3D);
        const mid = startPos.clone().lerp(endPos, 0.5);
        mid.multiplyScalar(0.84); // curve subtly inward toward galaxy spine

        const curve = new THREE.CatmullRomCurve3([startPos, mid, endPos]);
        const points = curve.getPoints(28);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
        const edgeColor = new THREE.Color(STAGES_META[concept.stage].primaryColor);
        const lineMat = new THREE.LineBasicMaterial({
          color: edgeColor,
          transparent: true,
          opacity: pr.strength === 'core' ? 0.34 : 0.16,
        });
        const line = new THREE.Line(lineGeo, lineMat);
        scene.add(line);

        const pulseMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
        });
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        scene.add(pulse);

        conduits.push({
          fromId: pr.fromId,
          toId: concept.id,
          curve,
          line,
          lineMat,
          pulse,
          pulseMat,
          phase: ((idx * 0.17 + pIdx * 0.31) % 1),
        });
      });
    });

    // Raycaster for hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let pointerDownPos = { x: 0, y: 0 };
    let currentHover: string | null = null;

    const getHitConceptId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = Array.from(nodeMeshes.values()).map((n) => n.crystal);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.conceptId as string) ?? null;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hitId = getHitConceptId(e.clientX, e.clientY);
      if (hitId !== currentHover) {
        currentHover = hitId;
        setHoveredNodeId(hitId);
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        if (hitId) audioEngine.playHover();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Dragging camera, not clicking
      const hitId = getHitConceptId(e.clientX, e.clientY);
      if (hitId) {
        if (e.shiftKey) {
          setPinnedLineageId(hitId);
        } else {
          setSelectedConceptId(hitId);
          setPinnedLineageId(hitId);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();
    const projVec = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const { stageFilter: stFilter, strandFilter: strFilter } = filterRef.current;
      const hl = highlightRef.current;
      const prog = progressRef.current;

      // Smoothly interpolate camera focus if triggered by stage pill
      if (cameraFocusTargetRef.current && cameraFlyPosRef.current) {
        controls.target.lerp(cameraFocusTargetRef.current, 0.06);
        camera.position.lerp(cameraFlyPosRef.current, 0.05);
        if (camera.position.distanceTo(cameraFlyPosRef.current) < 0.25) {
          cameraFocusTargetRef.current = null;
          cameraFlyPosRef.current = null;
        }
      }

      controls.update();
      starPoints.rotation.y = elapsed * 0.012;

      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;

      ALL_CONCEPTS.forEach((concept, idx) => {
        const entry = nodeMeshes.get(concept.id);
        if (!entry) return;

        const matchesFilter =
          (stFilter === 'all' || concept.stage === stFilter) &&
          (strFilter === 'all' || concept.strand === strFilter);
        const isHighlighted = hl.mode === 'none' || hl.activeNodes.has(concept.id);
        const isFocus = hl.focusId === concept.id;
        const stars = prog.starsByConcept[concept.id] ?? 0;

        // Float gently
        entry.group.position.y = entry.basePos.y + Math.sin(elapsed * 1.4 + idx * 0.7) * 0.16;
        entry.crystal.rotation.y = elapsed * 0.65 + idx * 0.4;
        entry.crystal.rotation.x = Math.sin(elapsed * 0.4 + idx) * 0.25;
        entry.halo.lookAt(camera.position);

        const targetScale = isFocus ? 1.45 : stars > 0 ? 1.15 : matchesFilter && isHighlighted ? 1.0 : 0.68;
        entry.group.scale.lerp(tmpVec.set(targetScale, targetScale, targetScale), 0.14);

        const opacity = !matchesFilter ? 0.14 : isHighlighted ? 0.96 : 0.2;
        entry.mat.opacity = opacity;
        entry.mat.emissiveIntensity = isFocus ? 1.3 : stars > 0 ? 0.9 : isHighlighted ? 0.55 : 0.15;
        entry.haloMat.opacity = !matchesFilter ? 0.05 : isFocus ? 0.9 : stars > 0 ? 0.65 : isHighlighted ? 0.3 : 0.05;

        // Project label directly via DOM ref (0 React re-renders per frame)
        const labelEl = labelRefs.current[concept.id];
        if (labelEl) {
          projVec.copy(entry.group.position).add(tmpVec.set(0, 1.05, 0)).project(camera);
          const visible = projVec.z < 1 && matchesFilter && (hl.mode === 'none' || isHighlighted);
          if (!visible) {
            labelEl.style.display = 'none';
          } else {
            const sx = (projVec.x * 0.5 + 0.5) * w;
            const sy = (-projVec.y * 0.5 + 0.5) * h;
            const dist = camera.position.distanceTo(entry.group.position);
            const s = Math.max(0.72, Math.min(1.12, 26 / Math.max(12, dist)));
            labelEl.style.display = 'flex';
            labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${s.toFixed(3)})`;
          }
        }
      });

      // Animate prerequisite conduits & energy pulses
      conduits.forEach((c) => {
        const edgeActive =
          hl.mode === 'none'
            ? (stFilter === 'all' || getConceptById(c.toId)?.stage === stFilter)
            : hl.mode === 'path'
            ? hl.pathEdgeKeys.has(`${c.fromId}->${c.toId}`)
            : hl.activeNodes.has(c.fromId) && hl.activeNodes.has(c.toId);

        c.lineMat.opacity = edgeActive ? (hl.mode !== 'none' ? 0.9 : 0.34) : 0.04;
        c.pulse.visible = edgeActive;
        if (edgeActive) {
          const t = (elapsed * 0.26 + c.phase) % 1;
          c.curve.getPointAt(t, c.pulse.position);
          c.pulseMat.opacity = hl.mode !== 'none' ? 0.95 : 0.65;
        }
      });

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', stopAutoRotate);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      ringGeo.dispose();
      axisGeo.dispose();
      axisMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      sharedHaloGeo.dispose();
      pulseGeo.dispose();
      Object.values(crystalGeos).forEach((g) => g.dispose());
      ringMats.forEach((m) => m.dispose());
      nodeMeshes.forEach((n) => {
        n.mat.dispose();
        n.haloMat.dispose();
      });
      conduits.forEach((c) => {
        c.line.geometry.dispose();
        c.lineMat.dispose();
        c.pulseMat.dispose();
      });
      composer?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [setActiveConceptId, setHoveredNodeId, setPinnedLineageId, setSelectedConceptId]);

  const inspectedNode = useMemo(() => {
    const id = hoveredNodeId || pinnedLineageId || selectedConceptId;
    return (id ? getConceptById(id) : null) ?? matchingConcepts[0] ?? ALL_CONCEPTS[0];
  }, [hoveredNodeId, pinnedLineageId, selectedConceptId, matchingConcepts]);

  const inspectedEvidence = progress.conceptEvidence?.[inspectedNode.id];
  const inspectedExplored = progress.exploredDimensions[inspectedNode.id] ?? [];
  const inspectedEntryDecision = useMemo(
    () => evaluateCurriculumEntry(inspectedNode.id, progress),
    [inspectedNode.id, progress]
  );

  const handleSelectTopicKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
    if (matchingConcepts.length === 0) return;
    const currentIdx = Math.max(
      0,
      matchingConcepts.findIndex((c) => c.id === inspectedNode.id)
    );
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIdx = Math.min(matchingConcepts.length - 1, currentIdx + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIdx = Math.max(0, currentIdx - 1);
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = matchingConcepts.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const target = matchingConcepts[nextIdx];
      if (target) {
        setHoveredNodeId(null);
        setSelectedConceptId(target.id);
        setPinnedLineageId(target.id);
      }
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[radial-gradient(ellipse_at_center,_#0f172a_0%,_#050814_70%)]">
      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Projected Screen-Space Node Badges (pointer-friendly; hidden from linear keyboard tab order in favor of Atlas Topic Dock) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ALL_CONCEPTS.map((concept) => {
          const stars = progress.starsByConcept[concept.id] ?? 0;
          const unlocked = isConceptUnlocked(concept.id);
          const stageMeta = STAGES_META[concept.stage];
          const isFocus = highlightInfo.focusId === concept.id || selectedConceptId === concept.id;
          const isAnc = highlightInfo.ancestorSet.has(concept.id);
          const isDesc = highlightInfo.descendantSet.has(concept.id);

          return (
            <button
              key={concept.id}
              ref={(el) => {
                labelRefs.current[concept.id] = el;
              }}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                setSelectedConceptId(concept.id);
                setPinnedLineageId(concept.id);
              }}
              onDoubleClick={() => setActiveConceptId(concept.id)}
              onMouseEnter={() => setHoveredNodeId(concept.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
              style={{
                display: 'none',
                borderColor: isFocus
                  ? '#ffffff'
                  : isAnc
                  ? '#fbbf24'
                  : isDesc
                  ? '#34d399'
                  : `${stageMeta.primaryColor}55`,
              }}
              className={`pointer-events-auto absolute left-0 top-0 px-2.5 py-1 rounded-full glass-card border text-left transition-colors duration-150 flex items-center gap-1.5 shadow-lg hover:bg-slate-800/95 cursor-pointer ${
                isFocus ? 'ring-2 ring-cyan-300/70 bg-slate-900/95 z-20' : 'z-10'
              }`}
            >
              <span className="text-xs leading-none">{concept.iconEmoji}</span>
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-slate-950"
                style={{ backgroundColor: stageMeta.primaryColor }}
              >
                {concept.grade === 'K' ? 'K' : `G${concept.grade}`}
              </span>
              <span className="text-[11px] font-semibold text-slate-100 whitespace-nowrap max-w-[140px] truncate">
                {concept.title.split(':')[0]}
              </span>
              {!unlocked ? (
                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
              ) : stars > 0 ? (
                <span className="flex items-center gap-0.5 text-amber-300 text-[10px] font-bold">
                  <Star className="w-3 h-3 fill-amber-300" />
                  {stars}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Bottom-Left Astral Legend & Keyboard Topic Selector */}
      <div className="pointer-events-auto absolute bottom-3 left-3 glass-panel rounded-2xl p-3 max-w-xs hidden lg:block z-20">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-1">
          <Compass className="w-4 h-4" />
          <span>3D Astral Constellation (K → 12)</span>
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed mb-2">
          Drag to orbit · Scroll to zoom · Pick any topic below or click a crystal to inspect & launch.
        </p>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          {STAGE_ORDER.map((sId) => (
            <div key={sId} className="flex items-center gap-1.5 text-slate-200">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: STAGES_META[sId].primaryColor }}
              />
              <span className="truncate">{STAGES_META[sId].gradesLabel}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Reproducible Atlas Topic Dock + Selected Concept Card (fits cleanly at 390x844 and desktop) */}
      <div className="pointer-events-auto absolute bottom-2 sm:bottom-4 left-2 right-2 lg:left-auto lg:right-4 lg:w-[400px] glass-panel rounded-2xl p-3 sm:p-4 z-30 space-y-2.5 max-h-[55vh] overflow-y-auto custom-scrollbar">
        {/* Keyboard-accessible Topic Picker */}
        <div className="flex items-center gap-2">
          <label htmlFor="atlas-topic-select" className="text-[11px] font-bold text-cyan-300 whitespace-nowrap">
            Atlas Topic:
          </label>
          <select
            id="atlas-topic-select"
            aria-label="Select Atlas Topic"
            value={inspectedNode.id}
            onKeyDown={handleSelectTopicKeyDown}
            onChange={(e) => {
              setHoveredNodeId(null);
              setSelectedConceptId(e.target.value);
              setPinnedLineageId(e.target.value);
            }}
            className="flex-1 min-w-0 bg-slate-900/95 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            {matchingConcepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.grade === 'K' ? 'Kindergarten' : `Grade ${c.grade}`} · {c.title}
              </option>
            ))}
          </select>
        </div>

        {/* Selected Concept Preview */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl sm:text-2xl shrink-0">{inspectedNode.iconEmoji}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full text-slate-950"
                  style={{ backgroundColor: STAGES_META[inspectedNode.stage].primaryColor }}
                >
                  Grade {inspectedNode.grade} · {STAGES_META[inspectedNode.stage].name}
                </span>
                <span className="text-[10px] text-slate-400">
                  {STRANDS_META[inspectedNode.strand].shortName}
                </span>
              </div>
              <h3 data-testid="atlas-selected-title" className="text-sm font-bold text-white mt-0.5 leading-snug">
                {inspectedNode.title}
              </h3>
            </div>
          </div>
          {pinnedLineageId && (
            <button
              type="button"
              onClick={() => setPinnedLineageId(null)}
              className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white shrink-0"
            >
              Unpin
            </button>
          )}
        </div>

        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 hidden sm:block">
          {inspectedNode.summary}
        </p>

        {(inspectedExplored.length > 0 ||
          (inspectedEvidence && inspectedEvidence.status !== 'unstarted') ||
          !inspectedEntryDecision.allowed) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {!inspectedEntryDecision.allowed && (
              <span
                data-testid="atlas-locked-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold"
              >
                <Lock className="w-3 h-3" />
                Campaign Locked · {inspectedEntryDecision.unmetPrerequisites.length} Prereq
                {inspectedEntryDecision.unmetPrerequisites.length === 1 ? '' : 's'}
              </span>
            )}
            {inspectedExplored.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 font-semibold">
                Explored {inspectedExplored.length}/4
              </span>
            )}
            {inspectedEvidence?.transferVerified && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 font-bold">
                Transfer Verified
              </span>
            )}
          </div>
        )}

        <div className="text-[11px] text-amber-300 font-semibold flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
          <span>
            Builds on {inspectedNode.prerequisites.length} foundation
            {inspectedNode.prerequisites.length === 1 ? '' : 's'} · Unlocks{' '}
            {(GRAPH_INDEX.childrenById.get(inspectedNode.id) ?? []).length} next
          </span>
        </div>

        <button
          type="button"
          data-testid="atlas-launch-chamber"
          onClick={() => setActiveConceptId(inspectedNode.id)}
          className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Launch Chamber: {inspectedNode.title}</span>
        </button>
      </div>
    </div>
  );
};
