import * as THREE from 'three';
import {
  createContactShadowTexture,
  createMarqueePlaqueTexture,
  createSpeakerGrilleTexture,
  createVinylRecordTexture,
} from './textures';

export interface TurntableRig {
  group: THREE.Group;
  platterGroup: THREE.Group;
  vinylDisc: THREE.Mesh;
  tonearmPivot: THREE.Group;
  vacuumTubes: THREE.Mesh[];
  strobeRing: THREE.Mesh;
  updateVinylColors: (vinylColor: string, labelColor: string) => void;
}

export interface SpeakerRig {
  group: THREE.Group;
  wooferCone: THREE.Mesh;
  tweeterCone: THREE.Mesh;
  accentRim: THREE.Mesh;
}

export interface LanternRig {
  group: THREE.Group;
  coreMaterial: THREE.MeshStandardMaterial;
  baseX: number;
  baseZ: number;
  phase: number;
}

/**
 * Composite 10+ part vintage Hi-Fi vinyl turntable hero model, pivoted at bottom-center (y = 0).
 */
export function createTurntableHero(
  maxAnisotropy: number,
  interactables: THREE.Object3D[],
): TurntableRig {
  const group = new THREE.Group();
  group.name = 'HeroTurntable';

  // Materials with distinct PBR roughness/metalness contrast
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x5c2c16,
    roughness: 0.55,
    metalness: 0.05,
  });
  const lacquerDeckMat = new THREE.MeshStandardMaterial({
    color: 0x22101a,
    roughness: 0.22,
    metalness: 0.15,
  });
  const brushedBrassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b655,
    roughness: 0.24,
    metalness: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.18,
    metalness: 0.92,
  });
  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x171717,
    roughness: 0.88,
    metalness: 0.0,
  });

  // 1. Four brass-ringed isolation feet (y = 0 to 0.12)
  const footGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.12, 20);
  const footRingGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20);
  const footOffsets: [number, number][] = [
    [-1.45, -1.05],
    [1.45, -1.05],
    [-1.45, 1.05],
    [1.45, 1.05],
  ];
  for (const [fx, fz] of footOffsets) {
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(fx, 0.06, fz);
    foot.castShadow = true;
    group.add(foot);

    const ring = new THREE.Mesh(footRingGeo, brushedBrassMat);
    ring.position.set(fx, 0.11, fz);
    group.add(ring);
  }

  // 2. Bevelled walnut plinth (extruded rounded rectangle)
  const plinthShape = new THREE.Shape();
  const pw = 1.75;
  const pd = 1.32;
  const r = 0.14;
  plinthShape.moveTo(-pw + r, -pd);
  plinthShape.lineTo(pw - r, -pd);
  plinthShape.quadraticCurveTo(pw, -pd, pw, -pd + r);
  plinthShape.lineTo(pw, pd - r);
  plinthShape.quadraticCurveTo(pw, pd, pw - r, pd);
  plinthShape.lineTo(-pw + r, pd);
  plinthShape.quadraticCurveTo(-pw, pd, -pw, pd - r);
  plinthShape.lineTo(-pw, -pd + r);
  plinthShape.quadraticCurveTo(-pw, -pd, -pw + r, -pd);

  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  plinthGeo.rotateX(Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, walnutMat);
  plinth.position.y = 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 3. Recessed lacquer top plate
  const deckGeo = new THREE.BoxGeometry(3.26, 0.06, 2.42);
  const deck = new THREE.Mesh(deckGeo, lacquerDeckMat);
  deck.position.y = 0.55;
  deck.receiveShadow = true;
  group.add(deck);

  // 4. Brass front control strip & rotary dials
  const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.08, 0.05), brushedBrassMat);
  trimStrip.position.set(0, 0.42, 1.34);
  group.add(trimStrip);

  const dialGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.1, 24);
  for (let i = 0; i < 3; i++) {
    const dial = new THREE.Mesh(dialGeo, i === 0 ? brushedBrassMat : chromeMat);
    dial.position.set(-1.15 + i * 0.36, 0.61, 0.96);
    dial.castShadow = true;
    group.add(dial);
  }

  // 5. Glowing warm vacuum tubes (back-left preamp section)
  const vacuumTubes: THREE.Mesh[] = [];
  const tubeBaseGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.08, 16);
  const tubeGlassGeo = new THREE.CapsuleGeometry(0.075, 0.18, 8, 16);
  for (let i = 0; i < 2; i++) {
    const tx = -1.35 + i * 0.28;
    const tz = -0.88;
    const tBase = new THREE.Mesh(tubeBaseGeo, brushedBrassMat);
    tBase.position.set(tx, 0.62, tz);
    group.add(tBase);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffa94d,
      emissive: 0xff6b1a,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.1,
    });
    const tube = new THREE.Mesh(tubeGlassGeo, glowMat);
    tube.position.set(tx, 0.78, tz);
    group.add(tube);
    vacuumTubes.push(tube);
  }

  // 6. Spinning Platter Assembly
  const platterGroup = new THREE.Group();
  platterGroup.position.set(-0.24, 0.59, 0.02);
  group.add(platterGroup);

  const platterBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 1.1, 0.1, 48),
    chromeMat,
  );
  platterBase.position.y = 0.05;
  platterBase.castShadow = true;
  platterGroup.add(platterBase);

  // Strobe rim ring
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.6,
  });
  const strobeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.07, 0.018, 8, 48),
    strobeMat,
  );
  strobeRing.rotation.x = Math.PI / 2;
  strobeRing.position.y = 0.055;
  platterGroup.add(strobeRing);

  // Vinyl Disc
  const initialTex = createVinylRecordTexture('#f59e0b', '#fbbf24', maxAnisotropy);
  const vinylMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: initialTex.map,
    roughnessMap: initialTex.roughnessMap,
    roughness: 0.32,
    metalness: 0.15,
  });
  const vinylGeo = new THREE.CylinderGeometry(1.01, 1.01, 0.028, 48);
  const vinylDisc = new THREE.Mesh(vinylGeo, vinylMat);
  vinylDisc.position.y = 0.115;
  vinylDisc.castShadow = true;
  vinylDisc.receiveShadow = true;
  vinylDisc.userData.action = 'replay';
  platterGroup.add(vinylDisc);
  interactables.push(vinylDisc);

  // Center brass spindle
  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.12, 16),
    brushedBrassMat,
  );
  spindle.position.y = 0.16;
  platterGroup.add(spindle);

  // 7. Articulated S-shaped Tonearm Assembly
  const tonearmBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.24, 0.12, 24),
    brushedBrassMat,
  );
  tonearmBase.position.set(1.18, 0.64, -0.72);
  tonearmBase.castShadow = true;
  group.add(tonearmBase);

  const tonearmPivot = new THREE.Group();
  tonearmPivot.position.set(1.18, 0.76, -0.72);
  group.add(tonearmPivot);

  const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), chromeMat);
  tonearmPivot.add(gimbal);

  const counterweight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.14, 16),
    brushedBrassMat,
  );
  counterweight.rotation.x = Math.PI / 2;
  counterweight.position.set(0, 0.02, -0.22);
  tonearmPivot.add(counterweight);

  // Curved S-arm tube
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, -0.15),
    new THREE.Vector3(0, 0.03, 0.35),
    new THREE.Vector3(-0.08, 0.02, 0.85),
    new THREE.Vector3(-0.22, -0.01, 1.24),
  ]);
  const armTube = new THREE.Mesh(
    new THREE.TubeGeometry(armCurve, 24, 0.022, 10, false),
    chromeMat,
  );
  armTube.castShadow = true;
  tonearmPivot.add(armTube);

  // Headshell & cartridge
  const headshell = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.055, 0.2),
    brushedBrassMat,
  );
  headshell.position.set(-0.24, -0.02, 1.32);
  headshell.rotation.y = 0.28;
  tonearmPivot.add(headshell);

  const cartridgeLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.025, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  cartridgeLed.position.set(-0.24, 0.01, 1.32);
  tonearmPivot.add(cartridgeLed);

  // Contact shadow grounding
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 32),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  const updateVinylColors = (vinylColor: string, labelColor: string) => {
    const nextTex = createVinylRecordTexture(vinylColor, labelColor, maxAnisotropy);
    const oldMap = vinylMat.map;
    const oldRough = vinylMat.roughnessMap;
    vinylMat.map = nextTex.map;
    vinylMat.roughnessMap = nextTex.roughnessMap;
    vinylMat.needsUpdate = true;
    oldMap?.dispose();
    oldRough?.dispose();
  };

  return {
    group,
    platterGroup,
    vinylDisc,
    tonearmPivot,
    vacuumTubes,
    strobeRing,
    updateVinylColors,
  };
}

/**
 * Composite 6-part vintage wood & brass Hi-Fi speaker tower with animated woofer cone.
 */
export function createVintageSpeaker(
  maxAnisotropy: number,
  interactables: THREE.Object3D[],
): SpeakerRig {
  const group = new THREE.Group();

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0x6b321a,
    roughness: 0.58,
    metalness: 0.06,
  });
  const baffleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: createSpeakerGrilleTexture(maxAnisotropy),
    roughness: 0.85,
    metalness: 0.0,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b24,
    roughness: 0.65,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.88,
  });

  // Plinth base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.96), brassMat);
  base.position.y = 0.07;
  base.castShadow = true;
  group.add(base);

  // Main wooden cabinet
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.92, 0.9), cabinetMat);
  cabinet.position.y = 1.1;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  cabinet.userData.action = 'replay';
  group.add(cabinet);
  interactables.push(cabinet);

  // Front woven grille panel
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.72, 0.04), baffleMat);
  grille.position.set(0, 1.1, 0.45);
  group.add(grille);

  // Brass Woofer Surround Ring + Cone
  const wooferRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 12, 32), brassMat);
  wooferRing.position.set(0, 0.82, 0.48);
  group.add(wooferRing);

  const wooferCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.14, 28),
    coneMat,
  );
  wooferCone.rotation.x = -Math.PI / 2;
  wooferCone.position.set(0, 0.82, 0.46);
  group.add(wooferCone);

  // Tweeter Ring + Cone
  const tweeterRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 24), brassMat);
  tweeterRing.position.set(0, 1.54, 0.48);
  group.add(tweeterRing);

  const tweeterCone = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    brassMat,
  );
  tweeterCone.position.set(0, 1.54, 0.46);
  group.add(tweeterCone);

  // Glowing accent trim bar at top
  const accentRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.04, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  accentRim.position.set(0, 1.98, 0.46);
  group.add(accentRim);

  return { group, wooferCone, tweeterCone, accentRim };
}

/**
 * Composite 5-part glowing traditional Nanyang silk lantern.
 */
export function createLantern(
  colorHex: number,
  x: number,
  y: number,
  z: number,
  phase: number,
): LanternRig {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.88,
  });

  const coreMaterial = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.05,
    roughness: 0.45,
    metalness: 0.05,
  });

  // Suspension cord
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8),
    brassMat,
  );
  cord.position.y = 0.72;
  group.add(cord);

  // Top & bottom brass caps
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 16), brassMat);
  topCap.position.y = 0.31;
  group.add(topCap);

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.08, 16), brassMat);
  botCap.position.y = -0.31;
  group.add(botCap);

  // Ribbed lantern body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), coreMaterial);
  body.scale.set(1.0, 0.88, 1.0);
  group.add(body);

  // Silk tassel
  const tassel = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.32, 10),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.7 }),
  );
  tassel.position.y = -0.5;
  group.add(tassel);

  return { group, coreMaterial, baseX: x, baseZ: z, phase };
}

/**
 * Composite retro Hong Kong / Nanyang Pavilion neon arch & marquee backdrop.
 */
export function createPavilionBackdrop(maxAnisotropy: number): {
  group: THREE.Group;
  neonRings: THREE.Mesh[];
  eqBars: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.4,
    metalness: 0.2,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.9,
  });

  // Left & Right Pavilion Pillars (with stepped bases + capitals)
  for (const side of [-1, 1]) {
    const px = side * 4.55;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.76), goldTrimMat);
    base.position.set(px, 0.17, -2.7);
    base.castShadow = true;
    group.add(base);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 20), pillarMat);
    shaft.position.set(px, 2.1, -2.7);
    shaft.castShadow = true;
    group.add(shaft);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.72), goldTrimMat);
    cap.position.set(px, 3.98, -2.7);
    group.add(cap);
  }

  // Grand Overhead Marquee Plaque
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.48, 0.32), goldTrimMat);
  plaqueFrame.position.set(0, 3.62, -2.75);
  plaqueFrame.castShadow = true;
  group.add(plaqueFrame);

  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(9.1, 1.24),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createMarqueePlaqueTexture(maxAnisotropy),
      emissive: 0xffffff,
      emissiveMap: createMarqueePlaqueTexture(maxAnisotropy),
      emissiveIntensity: 0.48,
      roughness: 0.35,
    }),
  );
  plaqueFace.position.set(0, 3.62, -2.58);
  group.add(plaqueFace);

  // Vibrant Neon Half-Arch Tubes framing the stage
  const neonColors = [0xff4d6d, 0xfbbf24, 0x2dd4bf];
  const neonRings: THREE.Mesh[] = [];
  neonColors.forEach((col, i) => {
    const radius = 2.85 + i * 0.24;
    const ringMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.042, 10, 56, Math.PI),
      ringMat,
    );
    ring.position.set(0, 0.15, -3.15);
    group.add(ring);
    neonRings.push(ring);
  });

  // 12 Musical Equalizer Columns along the rear dais
  const eqBars: THREE.Mesh[] = [];
  const barGeo = new THREE.BoxGeometry(0.28, 1.0, 0.28);
  barGeo.translate(0, 0.5, 0); // bottom-pivot
  const palette = [0xf59e0b, 0xfb7185, 0x2dd4bf, 0xfbbf24];

  for (let i = 0; i < 12; i++) {
    const bx = -2.75 + i * 0.5;
    const col = palette[i % palette.length];
    const barMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.3,
    });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(bx, 0.02, -2.25);
    bar.scale.y = 0.45;
    group.add(bar);
    eqBars.push(bar);
  }

  return { group, neonRings, eqBars };
}

export interface MicrophoneRig {
  group: THREE.Group;
  onAirRing: THREE.Mesh;
}

/**
 * Composite 6-part retro golden KTV stage microphone on a weighted brass stand, pivoted at bottom-center (y = 0).
 */
export function createVintageMicrophone(interactables: THREE.Object3D[]): MicrophoneRig {
  const group = new THREE.Group();
  group.name = 'KaraokeMicrophone';

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.16,
    metalness: 0.92,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.35,
    metalness: 0.78,
  });

  // 1. Weighted stepped circular cast-brass base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 24), brassMat);
  base.position.y = 0.04;
  base.castShadow = true;
  group.add(base);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.12, 16), chromeMat);
  collar.position.y = 0.14;
  group.add(collar);

  // 2. Vertical stand shaft + clutch ring
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.48, 12), chromeMat);
  shaft.position.y = 0.92;
  shaft.castShadow = true;
  group.add(shaft);

  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.09, 14), brassMat);
  clutch.position.y = 1.05;
  group.add(clutch);

  // 3. Tilted vintage Shure-style capsule head + glowing KTV ring
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, 0.03);
  headPivot.rotation.x = 0.25;
  group.add(headPivot);

  const micBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.12, 8, 16), grilleMat);
  micBody.castShadow = true;
  micBody.userData.action = 'replay';
  headPivot.add(micBody);
  interactables.push(micBody);

  const onAirRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.018, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.3,
      roughness: 0.25,
    }),
  );
  onAirRing.rotation.x = Math.PI / 2;
  onAirRing.position.y = -0.02;
  headPivot.add(onAirRing);

  return { group, onAirRing };
}

