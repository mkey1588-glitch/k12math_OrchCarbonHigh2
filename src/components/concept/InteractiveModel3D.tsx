import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Eye, RotateCw, Swords } from 'lucide-react';
import { ConceptNode } from '../../types/curriculum';
import { useGame } from '../../state/GameContext';
import { audioEngine } from '../../utils/audioEngine';

interface InteractiveModel3DProps {
  concept: ConceptNode;
  onGoToQuest: () => void;
}

export const InteractiveModel3D: React.FC<InteractiveModel3DProps> = ({
  concept,
  onGoToQuest,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { recordDimensionExplored } = useGame();

  const [paramA, setParamA] = useState<number>(() => {
    const p = concept.model3d.presetParams;
    if (concept.model3d.model === 'double_cone_conics_3d') return Number(p.tiltDeg ?? 22);
    if (concept.model3d.model === 'helix_wave_3d') return Number(p.frequency ?? 1.5);
    if (concept.model3d.model === 'calculus_prob_3d') return Number(p.slices ?? p.sigma ?? 12);
    if (concept.model3d.model === 'polyhedra_nets_3d') return Number(p.explode ?? 0.25);
    if (concept.model3d.model === 'fraction_tower_3d') return Number(p.num ?? 3);
    if (concept.model3d.model === 'balance_elevator_3d') return Number(p.level ?? 5);
    if (concept.model3d.model === 'pythagorean_circle_3d') return Number(p.legA ?? p.radius ?? p.angleDeg ?? 3);
    if (concept.model3d.model === 'matrix_series_3d') return Number(p.shear ?? p.ratio ?? 0.5);
    return Number(p.count ?? p.rows ?? p.value ?? 6);
  });

  const [paramB, setParamB] = useState<number>(() => {
    const p = concept.model3d.presetParams;
    if (concept.model3d.model === 'double_cone_conics_3d') return Number(p.offsetY ?? 1.0);
    if (concept.model3d.model === 'helix_wave_3d') return Number(p.amplitude ?? 1.2);
    if (concept.model3d.model === 'calculus_prob_3d') return Number(p.sweepDeg ?? 300);
    if (concept.model3d.model === 'fraction_tower_3d') return Number(p.den ?? 4);
    if (concept.model3d.model === 'polyhedra_nets_3d') return Number(p.height ?? 2);
    if (concept.model3d.model === 'pythagorean_circle_3d') return Number(p.legB ?? 4);
    return Number(p.cols ?? p.sx ?? 4);
  });

  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    recordDimensionExplored(concept.id, 'model3d');
  }, [concept.id, recordDimensionExplored]);

  // Reset parameters when concept switches
  useEffect(() => {
    const p = concept.model3d.presetParams;
    if (concept.model3d.model === 'double_cone_conics_3d') {
      setParamA(Number(p.tiltDeg ?? 22));
      setParamB(Number(p.offsetY ?? 1.0));
    } else if (concept.model3d.model === 'helix_wave_3d') {
      setParamA(Number(p.frequency ?? 1.5));
      setParamB(Number(p.amplitude ?? 1.2));
    } else if (concept.model3d.model === 'calculus_prob_3d') {
      setParamA(Number(p.slices ?? p.sigma ?? 12));
      setParamB(Number(p.sweepDeg ?? 300));
    } else if (concept.model3d.model === 'polyhedra_nets_3d') {
      setParamA(Number(p.explode ?? 0.25));
      setParamB(Number(p.height ?? 2));
    } else if (concept.model3d.model === 'fraction_tower_3d') {
      setParamA(Number(p.num ?? 3));
      setParamB(Number(p.den ?? 4));
    } else if (concept.model3d.model === 'balance_elevator_3d') {
      setParamA(Number(p.level ?? 5));
      setParamB(4);
    } else if (concept.model3d.model === 'pythagorean_circle_3d') {
      setParamA(Number(p.legA ?? p.radius ?? p.angleDeg ?? 3));
      setParamB(Number(p.legB ?? 4));
    } else if (concept.model3d.model === 'matrix_series_3d') {
      setParamA(Number(p.shear ?? p.ratio ?? 0.5));
      setParamB(Number(p.sx ?? 1.5));
    } else {
      setParamA(Number(p.count ?? p.rows ?? p.value ?? 6));
      setParamB(Number(p.cols ?? 4));
    }
  }, [concept]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a18);

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(6.5, 5.2, 8.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.1;

    // Studio Grid & Lights
    const grid = new THREE.GridHelper(12, 12, 0x334155, 0x1e293b);
    grid.position.y = -2.2;
    scene.add(grid);

    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.85));
    const dir1 = new THREE.DirectionalLight(0x38bdf8, 1.8);
    dir1.position.set(6, 10, 7);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0xfbbf24, 1.0);
    dir2.position.set(-7, 4, -6);
    scene.add(dir2);

    const root = new THREE.Group();
    scene.add(root);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const mType = concept.model3d.model;
    const preset = concept.model3d.presetParams;

    if (mType === 'blocks_base_ten_3d') {
      const sub = String(preset.mode ?? 'units');
      if (sub === 'place_value') {
        const val = Math.max(1, Math.min(249, Math.round(paramA)));
        const hundreds = Math.floor(val / 100);
        const tens = Math.floor((val % 100) / 10);
        const ones = val % 10;
        const unitGeo = track(new THREE.BoxGeometry(0.45, 0.45, 0.45));
        const hMat = track(new THREE.MeshStandardMaterial({ color: 0x8b5cf6, wireframe }));
        const tMat = track(new THREE.MeshStandardMaterial({ color: 0x06b6d4, wireframe }));
        const oMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, wireframe }));

        for (let hIdx = 0; hIdx < hundreds; hIdx++) {
          const flat = track(new THREE.BoxGeometry(2.6, 0.3, 2.6));
          const mesh = new THREE.Mesh(flat, hMat);
          mesh.position.set(-2.5, -1.8 + hIdx * 0.4, 0);
          root.add(mesh);
        }
        for (let tIdx = 0; tIdx < tens; tIdx++) {
          const rod = track(new THREE.BoxGeometry(0.32, 2.2, 0.32));
          const mesh = new THREE.Mesh(rod, tMat);
          mesh.position.set(0 + (tIdx % 5) * 0.55, -0.9, Math.floor(tIdx / 5) * 0.6);
          root.add(mesh);
        }
        for (let oIdx = 0; oIdx < ones; oIdx++) {
          const mesh = new THREE.Mesh(unitGeo, oMat);
          mesh.position.set(3.2 + (oIdx % 3) * 0.6, -1.8 + Math.floor(oIdx / 3) * 0.55, 0);
          root.add(mesh);
        }
      } else {
        const rows = Math.max(1, Math.min(8, Math.round(paramA)));
        const cols = Math.max(1, Math.min(10, Math.round(paramB)));
        const split = Number(preset.splitAt ?? 4);
        const boxGeo = track(new THREE.BoxGeometry(0.68, 0.68, 0.68));
        const m1 = track(new THREE.MeshStandardMaterial({ color: 0x10b981, wireframe, roughness: 0.25 }));
        const m2 = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, wireframe, roughness: 0.25 }));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const mesh = new THREE.Mesh(boxGeo, sub === 'distributive3d' && c >= split ? m2 : m1);
            mesh.position.set((c - cols / 2 + 0.5) * 0.78, -1.5, (r - rows / 2 + 0.5) * 0.78);
            root.add(mesh);
          }
        }
      }
    } else if (mType === 'polyhedra_nets_3d') {
      const shape = String(preset.shape ?? 'cube');
      if (shape === 'volume_cubes') {
        const L = 4;
        const W = 3;
        const H = Math.max(1, Math.min(5, Math.round(paramB)));
        const cGeo = track(new THREE.BoxGeometry(0.78, 0.78, 0.78));
        const cMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, wireframe }));
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < L; x++) {
            for (let z = 0; z < W; z++) {
              const m = new THREE.Mesh(cGeo, cMat);
              m.position.set((x - (L - 1) / 2) * 0.86, -1.6 + y * 0.86, (z - (W - 1) / 2) * 0.86);
              root.add(m);
            }
          }
        }
      } else {
        // Exploding 6 faces of a cube
        const ex = paramA * 1.6;
        const faceGeo = track(new THREE.PlaneGeometry(2.2, 2.2));
        const faceMat = track(
          new THREE.MeshStandardMaterial({
            color: 0x10b981,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.82,
            wireframe,
          })
        );
        const dirs: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
          { pos: [0, 0, 1.1 + ex], rot: [0, 0, 0] },
          { pos: [0, 0, -1.1 - ex], rot: [0, Math.PI, 0] },
          { pos: [1.1 + ex, 0, 0], rot: [0, Math.PI / 2, 0] },
          { pos: [-1.1 - ex, 0, 0], rot: [0, -Math.PI / 2, 0] },
          { pos: [0, 1.1 + ex, 0], rot: [-Math.PI / 2, 0, 0] },
          { pos: [0, -1.1 - ex, 0], rot: [Math.PI / 2, 0, 0] },
        ];
        dirs.forEach((d) => {
          const f = new THREE.Mesh(faceGeo, faceMat);
          f.position.set(...d.pos);
          f.rotation.set(...d.rot);
          root.add(f);
        });
      }
    } else if (mType === 'fraction_tower_3d') {
      const num = Math.max(1, Math.min(10, Math.round(paramA)));
      const den = Math.max(num, Math.min(10, Math.round(paramB)));
      const fillRatio = num / den;

      const shellGeo = track(new THREE.CylinderGeometry(1.2, 1.2, 4.0, 32, 1, true));
      const shellMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, wireframe }));
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.position.set(-1.6, 0, 0);
      root.add(shell);

      const liqH = 4.0 * fillRatio;
      const liqGeo = track(new THREE.CylinderGeometry(1.12, 1.12, liqH, 32));
      const liqMat = track(new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.4, wireframe }));
      const liq = new THREE.Mesh(liqGeo, liqMat);
      liq.position.set(-1.6, -2.0 + liqH / 2, 0);
      root.add(liq);

      // Equivalent 2x tower right beside it
      const shell2 = new THREE.Mesh(shellGeo, shellMat);
      shell2.position.set(1.6, 0, 0);
      root.add(shell2);
      const liq2 = new THREE.Mesh(liqGeo, track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.35, wireframe })));
      liq2.position.set(1.6, -2.0 + liqH / 2, 0);
      root.add(liq2);

      // Slice rings
      const ringGeo = track(new THREE.TorusGeometry(1.22, 0.03, 8, 32));
      const ringMat = track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
      for (let i = 1; i < den; i++) {
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(-1.6, -2.0 + (4.0 * i) / den, 0);
        root.add(ring);
      }
    } else if (mType === 'balance_elevator_3d') {
      const subMode = String(preset.subMode ?? 'balance');
      if (subMode === 'elevator') {
        const level = Math.max(-10, Math.min(10, paramA));
        const seaGeo = track(new THREE.PlaneGeometry(7, 7));
        const seaMat = track(new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
        const sea = new THREE.Mesh(seaGeo, seaMat);
        sea.rotation.x = Math.PI / 2;
        root.add(sea);

        const shaftGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 6, 12));
        const shaftMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe }));
        root.add(new THREE.Mesh(shaftGeo, shaftMat));

        const podGeo = track(new THREE.SphereGeometry(0.55, 24, 24));
        const podMat = track(new THREE.MeshStandardMaterial({ color: level >= 0 ? 0x34d399 : 0xf472b6, emissive: level >= 0 ? 0x059669 : 0xbe185d, emissiveIntensity: 0.5, wireframe }));
        const pod = new THREE.Mesh(podGeo, podMat);
        pod.position.y = level * 0.26;
        root.add(pod);
      } else {
        // 3D Mechanical Balance Beam: 2x + 4 = 14 -> true x = 5
        const xVal = paramA;
        const diff = 14 - (2 * xVal + 4);
        const tilt = Math.max(-0.35, Math.min(0.35, diff * 0.04));
        const baseGeo = track(new THREE.ConeGeometry(0.7, 1.5, 4));
        const baseMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe }));
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = -1.2;
        root.add(base);

        const beamGroup = new THREE.Group();
        beamGroup.position.y = -0.4;
        beamGroup.rotation.z = tilt;
        const beamGeo = track(new THREE.BoxGeometry(6.5, 0.22, 0.5));
        const beamMat = track(new THREE.MeshStandardMaterial({ color: Math.abs(diff) < 0.1 ? 0x10b981 : 0x8b5cf6, wireframe }));
        beamGroup.add(new THREE.Mesh(beamGeo, beamMat));

        const crateGeo = track(new THREE.BoxGeometry(0.8, 0.8, 0.8));
        const crateMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, wireframe }));
        const c1 = new THREE.Mesh(crateGeo, crateMat);
        c1.position.set(-2.4, 0.55, 0);
        const c2 = new THREE.Mesh(crateGeo, crateMat);
        c2.position.set(-1.5, 0.55, 0);
        const rWeight = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 1.1, 0.9)), track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, wireframe })));
        rWeight.position.set(2.2, 0.7, 0);
        beamGroup.add(c1, c2, rWeight);
        root.add(beamGroup);
      }
    } else if (mType === 'pythagorean_circle_3d') {
      const sub = String(preset.mode ?? 'pythagoras3d');
      if (sub === 'circle3d') {
        const r = Math.max(1, Math.min(4.5, paramA));
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(r * 0.7, 0.1, 16, 64)),
          track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, wireframe }))
        );
        ring.rotation.x = Math.PI / 2;
        root.add(ring);
        const disc = new THREE.Mesh(
          track(new THREE.CylinderGeometry(r * 0.7, r * 0.7, 0.08, 48)),
          track(new THREE.MeshStandardMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.35, wireframe }))
        );
        root.add(disc);
      } else if (sub === 'lighthouse3d') {
        const deg = Math.max(15, Math.min(75, paramA));
        const rad = (deg * Math.PI) / 180;
        const adj = 4.0;
        const opp = Math.min(5.0, adj * Math.tan(rad));
        const tower = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.25, 0.4, opp, 16)),
          track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, wireframe }))
        );
        tower.position.set(adj / 2, -1.8 + opp / 2, 0);
        root.add(tower);
        const pts = [new THREE.Vector3(-adj / 2, -1.8, 0), new THREE.Vector3(adj / 2, -1.8, 0), new THREE.Vector3(adj / 2, -1.8 + opp, 0), new THREE.Vector3(-adj / 2, -1.8, 0)];
        const line = new THREE.Line(
          track(new THREE.BufferGeometry().setFromPoints(pts)),
          track(new THREE.LineBasicMaterial({ color: 0xf472b6 }))
        );
        root.add(line);
      } else {
        const a = Math.max(1.5, Math.min(4.5, paramA)) * 0.65;
        const b = Math.max(1.5, Math.min(4.5, paramB)) * 0.65;
        const c = Math.hypot(a, b);
        const sqA = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, a, a)), track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, wireframe })));
        sqA.position.set(-b / 2 - a / 2, -1.6 + a / 2, 0);
        const sqB = new THREE.Mesh(track(new THREE.BoxGeometry(b, 0.2, b)), track(new THREE.MeshStandardMaterial({ color: 0x34d399, transparent: true, opacity: 0.65, wireframe })));
        sqB.position.set(0, -1.6, b / 2 + 0.1);
        const sqC = new THREE.Mesh(track(new THREE.BoxGeometry(c, 0.2, c)), track(new THREE.MeshStandardMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65, wireframe })));
        sqC.position.set(0, -1.6 + a / 2, -c / 2);
        sqC.rotation.z = -Math.atan2(a, b);
        root.add(sqA, sqB, sqC);
      }
    } else if (mType === 'trajectory_surface_3d') {
      const sub = String(preset.mode ?? 'quadratic3d');
      if (sub === 'exponential3d') {
        const base = Math.max(1.1, Math.min(1.9, paramA * 0.15 + 1.1));
        const mat = track(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.35, wireframe }));
        for (let i = 0; i < 8; i++) {
          const hVal = Math.min(6, 0.35 * Math.pow(base, i));
          const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, hVal, 0.45)), mat);
          pillar.position.set(-2.8 + i * 0.8, -2 + hVal / 2, 0);
          root.add(pillar);
        }
      } else {
        // Glowing 3D parabolic or linear trajectory curve
        const pts: THREE.Vector3[] = [];
        const curv = sub === 'linear3d' ? 0 : -0.22;
        const slope = (paramA - 3) * 0.35;
        for (let x = -3.5; x <= 3.5; x += 0.15) {
          const y = curv * x * x + slope * x + 1.2;
          pts.push(new THREE.Vector3(x, y, 0));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          track(new THREE.TubeGeometry(curve, 48, 0.1, 12, false)),
          track(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.5, wireframe }))
        );
        root.add(tube);
        if (sub === 'systems3d') {
          const pts2 = [new THREE.Vector3(-3.5, 2.2, -1.5), new THREE.Vector3(3.5, -0.5, 1.5)];
          const line2 = new THREE.Mesh(
            track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 20, 0.08, 10, false)),
            track(new THREE.MeshStandardMaterial({ color: 0xf472b6, wireframe }))
          );
          root.add(line2);
        }
      }
    } else if (mType === 'double_cone_conics_3d') {
      const coneGeo = track(new THREE.ConeGeometry(2.4, 3.2, 48, 1, true));
      const coneMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, wireframe }));
      const upper = new THREE.Mesh(coneGeo, coneMat);
      upper.position.y = 1.6;
      upper.rotation.x = Math.PI;
      const lower = new THREE.Mesh(coneGeo, coneMat);
      lower.position.y = -1.6;
      root.add(upper, lower);

      // Tilting Slicing Plane
      const tiltRad = (paramA * Math.PI) / 180;
      const planeMesh = new THREE.Mesh(
        track(new THREE.PlaneGeometry(5.5, 5.5)),
        track(new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.25, side: THREE.DoubleSide }))
      );
      planeMesh.position.y = paramB;
      planeMesh.rotation.x = Math.PI / 2 - tiltRad;
      root.add(planeMesh);

      // Highlighted Intersection Curve approximation on the cone surface
      const coneSlopeAngle = Math.atan2(3.2, 2.4); // ~53.1 deg
      const interPts: THREE.Vector3[] = [];
      for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.08) {
        // Plane: y = paramB + z * tan(tiltRad); Cone: r = |y| * (2.4/3.2) = 0.75 * |y|
        // In polar on z/x: r * sin(t) = z => y(1 - 0.75*tan(tiltRad)*sin(t)) = paramB
        const denom = 1 - 0.75 * Math.tan(tiltRad) * Math.sin(t);
        if (Math.abs(denom) < 0.12) continue;
        const y = paramB / denom;
        if (Math.abs(y) > 3.15) continue;
        const r = Math.abs(y) * 0.75;
        interPts.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
      }
      if (interPts.length > 2) {
        const curveGeo = track(new THREE.BufferGeometry().setFromPoints(interPts));
        const col = Math.abs(paramA) < 2 ? 0x38bdf8 : tiltRad < coneSlopeAngle ? 0x34d399 : 0xf472b6;
        root.add(new THREE.Line(curveGeo, track(new THREE.LineBasicMaterial({ color: col }))));
      }
    } else if (mType === 'helix_wave_3d') {
      const freq = Math.max(0.5, paramA);
      const amp = Math.max(0.4, paramB);
      const helixPts: THREE.Vector3[] = [];
      const sinPts: THREE.Vector3[] = [];
      const cosPts: THREE.Vector3[] = [];
      for (let t = -3.2; t <= 3.2; t += 0.08) {
        const y = amp * Math.sin(t * freq * 1.4);
        const z = amp * Math.cos(t * freq * 1.4);
        helixPts.push(new THREE.Vector3(t, y, z));
        sinPts.push(new THREE.Vector3(t, y, -2.8));
        cosPts.push(new THREE.Vector3(t, -2.1, z));
      }
      root.add(
        new THREE.Mesh(
          track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 90, 0.09, 10, false)),
          track(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4, wireframe }))
        )
      );
      root.add(new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(sinPts)), track(new THREE.LineBasicMaterial({ color: 0xf472b6 }))));
      root.add(new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(cosPts)), track(new THREE.LineBasicMaterial({ color: 0x38bdf8 }))));
    } else if (mType === 'matrix_series_3d') {
      const sub = String(preset.subMode ?? 'matrix3d');
      if (sub === 'series3d') {
        const r = Math.max(0.3, Math.min(0.85, paramA));
        let curY = -2.0;
        for (let i = 0; i < 8; i++) {
          const sz = Math.pow(r, i) * 2.0;
          const cube = new THREE.Mesh(
            track(new THREE.BoxGeometry(sz, sz, sz)),
            track(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xa78bfa, wireframe }))
          );
          cube.position.y = curY + sz / 2;
          curY += sz;
          root.add(cube);
        }
      } else {
        // Deformed 3D unit cube via Matrix4 shear/scale
        const cube = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.0, 2.0, 2.0)),
          track(new THREE.MeshStandardMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, wireframe }))
        );
        const m4 = new THREE.Matrix4().set(
          Math.max(0.5, paramB), paramA, 0, 0,
          0, 1.2, 0, 0,
          0, 0, 1.1, 0,
          0, 0, 0, 1
        );
        cube.applyMatrix4(m4);
        root.add(cube);
      }
    } else if (mType === 'calculus_prob_3d') {
      const sub = String(preset.subMode ?? 'revolution3d');
      if (sub === 'revolution3d') {
        const slices = Math.max(4, Math.min(28, Math.round(paramA)));
        const sweepRad = (Math.max(60, Math.min(360, paramB)) * Math.PI) / 180;
        const dx = 4.4 / slices;
        const mat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, wireframe, side: THREE.DoubleSide }));
        for (let i = 0; i < slices; i++) {
          const x = -2.2 + (i + 0.5) * dx;
          const r = 0.4 + 0.25 * (x + 2.2) * (x + 2.2) * 0.35;
          const disk = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r, dx * 0.92, 24, 1, false, 0, sweepRad)), mat);
          disk.rotation.z = Math.PI / 2;
          disk.position.x = x;
          root.add(disk);
        }
      } else {
        // 3D Gaussian Bell Mountain OR Tangent Surface
        const geo = track(new THREE.PlaneGeometry(5, 5, 28, 28));
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const y =
            sub === 'bell3d'
              ? 3.2 * Math.exp(-(x * x + z * z) / (2 * Math.max(0.4, paramA * 0.2))) - 1.5
              : 0.25 * (x * x - z * z);
          pos.setY(i, y);
        }
        geo.computeVertexNormals();
        root.add(new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({ color: 0xa78bfa, side: THREE.DoubleSide, wireframe }))));
      }
    }

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 720;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [concept, paramA, paramB, wireframe, autoRotate]);

  const controlsMeta = (() => {
    switch (concept.model3d.model) {
      case 'double_cone_conics_3d':
        return { l1: 'Plane Tilt (°)', min1: 0, max1: 75, step1: 1, l2: 'Plane Height', min2: -2, max2: 2, step2: 0.2 };
      case 'helix_wave_3d':
        return { l1: 'Frequency ω', min1: 0.5, max3: 3, max1: 3, step1: 0.25, l2: 'Amplitude', min2: 0.5, max2: 1.8, step2: 0.1 };
      case 'calculus_prob_3d':
        return concept.model3d.presetParams.subMode === 'revolution3d'
          ? { l1: '3D Disk Slices N', min1: 4, max1: 28, step1: 1, l2: 'Revolution Sweep (°)', min2: 90, max2: 360, step2: 30 }
          : { l1: 'Spread σ', min1: 3, max1: 15, step1: 1, l2: 'View Depth', min2: 1, max2: 5, step2: 1 };
      case 'polyhedra_nets_3d':
        return concept.model3d.presetParams.shape === 'volume_cubes'
          ? { l1: 'Base Spread', min1: 0, max1: 1, step1: 0.25, l2: 'Height Layers H', min2: 1, max2: 5, step2: 1 }
          : { l1: 'Explode Faces', min1: 0, max1: 1, step1: 0.05, l2: 'Scale', min2: 1, max2: 3, step2: 1 };
      case 'fraction_tower_3d':
        return { l1: 'Numerator', min1: 1, max1: paramB, step1: 1, l2: 'Denominator', min2: 2, max2: 10, step2: 1 };
      case 'balance_elevator_3d':
        return concept.model3d.presetParams.subMode === 'elevator'
          ? { l1: 'Altitude Level', min1: -10, max1: 10, step1: 1, l2: 'Scale', min2: 1, max2: 4, step2: 1 }
          : { l1: 'Test Mass x (2x+4=14)', min1: 0, max1: 10, step1: 1, l2: 'Beam Scale', min2: 1, max2: 4, step2: 1 };
      case 'matrix_series_3d':
        return { l1: 'Shear / Ratio', min1: 0.2, max1: 0.9, step1: 0.05, l2: 'X Stretch', min2: 0.6, max2: 2.2, step2: 0.2 };
      default:
        return { l1: 'Primary Dimension', min1: 1, max1: 8, step1: 1, l2: 'Secondary Dimension', min2: 1, max2: 8, step2: 1 };
    }
  })();

  return (
    <div className="space-y-4 pb-8">
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5" /> Interactive 3D WebGL Model Studio
            </span>
            <h3 className="text-lg font-bold text-white mt-0.5">{concept.model3d.title}</h3>
            <p className="text-xs text-slate-400">{concept.model3d.subtitle} · Drag to Orbit · Scroll to Zoom</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setWireframe((w) => !w);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                wireframe ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Wireframe
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((a) => !a)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                autoRotate ? 'bg-amber-400/20 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" /> Spin
            </button>
            <button
              type="button"
              onClick={onGoToQuest}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" /> Play Quest →
            </button>
          </div>
        </div>

        {/* Interactive 3D Parameter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs mb-3">
          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-300 whitespace-nowrap">
              {controlsMeta.l1}: <strong className="text-cyan-300 font-mono">{paramA}</strong>
            </span>
            <input
              type="range"
              min={controlsMeta.min1}
              max={controlsMeta.max1}
              step={controlsMeta.step1}
              value={paramA}
              onChange={(e) => {
                audioEngine.playSliderTick();
                setParamA(Number(e.target.value));
              }}
              className="w-full accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-300 whitespace-nowrap">
              {controlsMeta.l2}: <strong className="text-amber-300 font-mono">{paramB}</strong>
            </span>
            <input
              type="range"
              min={controlsMeta.min2}
              max={controlsMeta.max2}
              step={controlsMeta.step2}
              value={paramB}
              onChange={(e) => {
                audioEngine.playSliderTick();
                const nextB = Number(e.target.value);
                setParamB(nextB);
                if (concept.model3d.model === 'fraction_tower_3d' && paramA > nextB) {
                  setParamA(nextB);
                }
              }}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        {/* Live WebGL Viewport */}
        <div
          ref={containerRef}
          className="w-full h-[380px] rounded-2xl overflow-hidden border border-slate-800 bg-[#060a18]"
        />

        <div className="mt-3 rounded-xl bg-violet-950/35 border border-violet-500/30 px-4 py-2.5 text-xs text-violet-200">
          <strong className="text-violet-300">3D Spatial Insight:</strong> {concept.model3d.spatialInsight}
        </div>
      </div>
    </div>
  );
};
