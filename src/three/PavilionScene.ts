import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PlaybackTelemetry } from '../audio/melodySynth';
import {
  createLantern,
  createPavilionBackdrop,
  createTurntableHero,
  createVintageMicrophone,
  createVintageSpeaker,
  type LanternRig,
  type MicrophoneRig,
  type SpeakerRig,
  type TurntableRig,
} from './models';
import { createWoodFloorTextures } from './textures';

export type CameraPreset = 'title' | 'stage' | 'turntable' | 'panorama';

interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  isBurst: boolean;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  title: { pos: [2.8, 2.85, 8.6], target: [-1.7, 1.65, -0.9] },
  stage: { pos: [0, 4.15, 11.2], target: [0, 0.35, -0.45] },
  turntable: { pos: [1.45, 2.55, 2.75], target: [-0.15, 0.72, 0.05] },
  panorama: { pos: [-4.2, 3.6, 9.4], target: [0, 1.25, -0.5] },
};

// Pre-allocated scratch objects outside loop (zero GC)
const _scratchObj = new THREE.Object3D();
const _scratchColor = new THREE.Color();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PavilionScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private turntable: TurntableRig;
  private microphone: MicrophoneRig;
  private speakers: SpeakerRig[] = [];
  private lanterns: LanternRig[] = [];
  private neonRings: THREE.Mesh[] = [];
  private eqBars: THREE.Mesh[] = [];
  private interactables: THREE.Object3D[] = [];

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleState[] = [];
  private readonly particleCount = 64;

  private spotLight!: THREE.SpotLight;
  private spotColorTarget = new THREE.Color(0xfff1d6);
  private celebrationTimer = 0;

  private currentPreset: CameraPreset = 'title';
  private presetTransitioning = false;
  private userOrbiting = false;

  private getTelemetry: () => PlaybackTelemetry;
  private onInteractReplay: () => void;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedSec = 0;
  private vinylSpinSpeed = 0;
  private tonearmAngle = -0.38; // resting angle off the disc

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    getTelemetry: () => PlaybackTelemetry,
    onInteractReplay: () => void,
  ) {
    this.container = container;
    this.getTelemetry = getTelemetry;
    this.onInteractReplay = onInteractReplay;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x160c18);
    this.scene.fog = new THREE.FogExp2(0x160c18, 0.056);

    // Mandatory studio environment map for rich brass & lacquer reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    const initCam = CAMERA_PRESETS.title;
    this.camera.position.set(...initCam.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initCam.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 14.5;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minAzimuthAngle = -Math.PI * 0.45;
    this.controls.maxAzimuthAngle = Math.PI * 0.45;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.userOrbiting = true;
      this.presetTransitioning = false;
    });

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.setupLighting();
    this.buildFloorAndStage(maxAnisotropy);

    // Turntable Hero (centerpiece at y = 0.18 on the dais)
    this.turntable = createTurntableHero(maxAnisotropy, this.interactables);
    this.turntable.group.position.set(-0.22, 0.18, 0.15);
    this.scene.add(this.turntable.group);

    // Vintage Golden KTV Stage Microphone standing on the dais right side
    this.microphone = createVintageMicrophone(this.interactables);
    this.microphone.group.position.set(1.72, 0.18, 0.45);
    this.microphone.group.rotation.y = -0.35;
    this.scene.add(this.microphone.group);

    // Left & Right Vintage Speakers flanking the dais
    const leftSpeaker = createVintageSpeaker(maxAnisotropy, this.interactables);
    leftSpeaker.group.position.set(-2.95, 0, -0.45);
    leftSpeaker.group.rotation.y = 0.34;
    this.scene.add(leftSpeaker.group);
    this.speakers.push(leftSpeaker);

    const rightSpeaker = createVintageSpeaker(maxAnisotropy, this.interactables);
    rightSpeaker.group.position.set(2.95, 0, -0.45);
    rightSpeaker.group.rotation.y = -0.34;
    this.scene.add(rightSpeaker.group);
    this.speakers.push(rightSpeaker);

    // Neon Pavilion Arch & Equalizer Columns
    const backdrop = createPavilionBackdrop(maxAnisotropy);
    this.scene.add(backdrop.group);
    this.neonRings = backdrop.neonRings;
    this.eqBars = backdrop.eqBars;

    // Festive Swaying Silk Lanterns positioned visibly below marquee/top corners
    const lanternSpecs: [number, number, number, number, number][] = [
      [0xef4444, -4.55, 3.05, -1.35, 0.0],
      [0xf59e0b, -3.35, 2.85, -1.9, 1.2],
      [0xf43f5e, 3.35, 2.85, -1.9, 2.3],
      [0xef4444, 4.55, 3.05, -1.35, 3.5],
      [0xfbbf24, -5.1, 2.55, 0.4, 0.8],
      [0xf59e0b, 5.1, 2.55, 0.4, 2.8],
    ];
    for (const [col, x, y, z, phase] of lanternSpecs) {
      const lantern = createLantern(col, x, y, z, phase);
      this.scene.add(lantern.group);
      this.lanterns.push(lantern);
    }

    // Pooled 3D Sparkle & Celebratory Note Particle System
    const pGeo = new THREE.OctahedronGeometry(0.075, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.5,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.initParticles();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // ResizeObserver & pointer listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);

    this.tick();
  }

  private setupLighting(): void {
    // Cool twilight sky / warm teak bounce fill
    const hemi = new THREE.HemisphereLight(0xa5b4fc, 0x5c2d16, 0.95);
    this.scene.add(hemi);

    // Warm golden key directional light (single shadow caster)
    const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.9);
    keyLight.position.set(4.5, 8.5, 5.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Turntable Spotlight (changes hue on victory burst)
    this.spotLight = new THREE.SpotLight(0xfff1d6, 18, 16, Math.PI / 4, 0.55, 1.5);
    this.spotLight.position.set(0, 6.2, 2.2);
    this.spotLight.target.position.set(0, 0.6, 0.15);
    this.scene.add(this.spotLight.target);
    this.scene.add(this.spotLight);

    // Warm Crimson Left Rim + Cool Teal Right Rim (unshadowed vibrant stage lights)
    const leftRim = new THREE.PointLight(0xf43f5e, 14, 15, 1.8);
    leftRim.position.set(-4.6, 3.2, -1.6);
    this.scene.add(leftRim);

    const rightRim = new THREE.PointLight(0x2dd4bf, 12, 15, 1.8);
    rightRim.position.set(4.6, 3.2, -1.6);
    this.scene.add(rightRim);
  }

  private buildFloorAndStage(maxAnisotropy: number): void {
    const floorTex = createWoodFloorTextures(maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.62,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(32, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Raised octagonal / circular brass-trimmed stage dais (offset >= 0.02 on Y)
    const daisBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.6, 0.18, 48),
      new THREE.MeshStandardMaterial({
        color: 0x3a1822,
        roughness: 0.45,
        metalness: 0.12,
      }),
    );
    daisBase.position.set(0, 0.09, 0.15);
    daisBase.receiveShadow = true;
    this.scene.add(daisBase);

    const daisTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.46, 0.032, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.24,
        metalness: 0.9,
      }),
    );
    daisTrim.rotation.x = Math.PI / 2;
    daisTrim.position.set(0, 0.18, 0.15);
    this.scene.add(daisTrim);
  }

  private initParticles(): void {
    const burstColors = [0xfbbf24, 0xfb7185, 0x2dd4bf, 0xfde047];
    for (let i = 0; i < this.particleCount; i++) {
      const angle = (i / this.particleCount) * Math.PI * 2;
      const rad = 1.6 + (i % 5) * 0.95;
      this.particles.push({
        active: i < 24,
        x: Math.cos(angle) * rad,
        y: 0.6 + (i % 7) * 0.55,
        z: Math.sin(angle) * rad * 0.7 - 0.5,
        vx: 0,
        vy: 0.18 + (i % 3) * 0.07,
        vz: 0,
        life: (i % 10) * 0.4,
        maxLife: 4.5,
        scale: 0.55 + (i % 4) * 0.15,
        isBurst: false,
      });
      _scratchColor.setHex(burstColors[i % burstColors.length]);
      this.particleMesh.setColorAt(i, _scratchColor);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public setSongStyle(vinylColor: string, labelColor: string): void {
    this.turntable.updateVinylColors(vinylColor, labelColor);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.currentPreset = preset;
    this.presetTransitioning = true;
    this.userOrbiting = false;
  }

  public triggerCelebrationBurst(): void {
    this.celebrationTimer = 2.4;
    this.spotColorTarget.setHex(0x6ee7b7);
    const burstColors = [0xfde047, 0x34d399, 0xfb7185, 0x38bdf8];

    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (i >= 20) {
        const theta = ((i - 20) / (this.particleCount - 20)) * Math.PI * 2;
        const speed = 1.8 + (i % 5) * 0.45;
        p.active = true;
        p.isBurst = true;
        p.x = (Math.random() - 0.5) * 0.5;
        p.y = 0.85;
        p.z = 0.15 + (Math.random() - 0.5) * 0.4;
        p.vx = Math.cos(theta) * speed;
        p.vy = 2.5 + (i % 4) * 0.65;
        p.vz = Math.sin(theta) * speed;
        p.life = 0;
        p.maxLife = 1.8 + (i % 3) * 0.35;
        p.scale = 1.15;
        _scratchColor.setHex(burstColors[i % burstColors.length]);
        this.particleMesh.setColorAt(i, _scratchColor);
      }
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public triggerSpinBoost(): void {
    this.vinylSpinSpeed = 5.4;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // dragged to orbit

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length > 0 && hits[0].object.userData.action === 'replay') {
      this.triggerSpinBoost();
      this.onInteractReplay();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 75) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedSec += dt;

    const telemetry = this.getTelemetry();
    const beatEnergy = telemetry.isPlaying ? telemetry.energy : 0.06;

    // 1. Turntable platter spin & articulated tonearm kinematics
    const targetSpin = telemetry.isPlaying ? 1.85 : this.currentPreset === 'title' ? 0.45 : 0.0;
    this.vinylSpinSpeed = THREE.MathUtils.damp(this.vinylSpinSpeed, targetSpin, 4.5, dt);
    this.turntable.platterGroup.rotation.y -= this.vinylSpinSpeed * dt;

    const targetArmAngle = telemetry.isPlaying
      ? 0.08 + telemetry.progress * 0.24
      : -0.38;
    this.tonearmAngle = THREE.MathUtils.damp(this.tonearmAngle, targetArmAngle, 5.5, dt);
    this.turntable.tonearmPivot.rotation.y = this.tonearmAngle;

    // Strobe, KTV mic ON-AIR ring & vacuum tube glow pulse
    const strobeMat = this.turntable.strobeRing.material as THREE.MeshStandardMaterial;
    strobeMat.emissiveIntensity = 0.75 + beatEnergy * 1.3;
    const micMat = this.microphone.onAirRing.material as THREE.MeshStandardMaterial;
    micMat.emissiveIntensity = telemetry.isPlaying ? 1.4 + beatEnergy * 1.8 : 0.45;
    for (const tube of this.turntable.vacuumTubes) {
      const tMat = tube.material as THREE.MeshStandardMaterial;
      tMat.emissiveIntensity = 1.2 + beatEnergy * 1.4 + Math.sin(this.elapsedSec * 4) * 0.15;
    }

    // 2. Speaker woofer excursion synced to audio energy
    const wooferPush = beatEnergy * 0.065;
    for (const spk of this.speakers) {
      spk.wooferCone.position.z = 0.46 + wooferPush;
      spk.tweeterCone.scale.setScalar(1 + beatEnergy * 0.14);
      const rimMat = spk.accentRim.material as THREE.MeshStandardMaterial;
      rimMat.emissiveIntensity = 0.65 + beatEnergy * 1.5;
    }

    // 3. Equalizer pillars dancing to note frequency & energy
    const notePhase = telemetry.currentMidi > 0 ? (telemetry.currentMidi % 12) / 12 : 0.35;
    for (let i = 0; i < this.eqBars.length; i++) {
      const bar = this.eqBars[i];
      const dist = Math.abs(i / (this.eqBars.length - 1) - notePhase);
      const targetHeight = telemetry.isPlaying
        ? 0.35 + (1 - dist * 0.85) * (0.85 + beatEnergy * 1.45) + Math.sin(this.elapsedSec * 7 + i * 0.9) * 0.25
        : 0.28 + Math.sin(this.elapsedSec * 1.6 + i * 0.55) * 0.1;
      bar.scale.y = THREE.MathUtils.damp(bar.scale.y, Math.max(0.18, targetHeight), 10, dt);
    }

    // 4. Gentle swaying silk lanterns
    for (const l of this.lanterns) {
      l.group.rotation.z = Math.sin(this.elapsedSec * 1.15 + l.phase) * 0.055;
      l.group.rotation.x = Math.cos(this.elapsedSec * 0.95 + l.phase) * 0.035;
      l.coreMaterial.emissiveIntensity = 0.95 + beatEnergy * 0.45;
    }

    // 5. Neon arch rings gentle shimmer
    for (let i = 0; i < this.neonRings.length; i++) {
      const mat = this.neonRings[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + beatEnergy * 0.8 + Math.sin(this.elapsedSec * 2.2 + i) * 0.15;
    }

    // 6. Celebration spotlight recovery
    if (this.celebrationTimer > 0) {
      this.celebrationTimer = Math.max(0, this.celebrationTimer - dt);
      if (this.celebrationTimer === 0) {
        this.spotColorTarget.setHex(0xfff1d6);
      }
    }
    this.spotLight.color.lerp(this.spotColorTarget, 1 - Math.exp(-4 * dt));

    // 7. Pooled Particle simulation (zero GC)
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _scratchObj.scale.setScalar(0);
        _scratchObj.updateMatrix();
        this.particleMesh.setMatrixAt(i, _scratchObj.matrix);
        continue;
      }

      p.life += dt;
      if (p.isBurst) {
        p.vy -= 3.6 * dt; // soft gravity
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.life >= p.maxLife || p.y < 0.05) {
          p.active = false;
          p.isBurst = false;
        }
        const fade = Math.max(0, 1 - p.life / p.maxLife);
        _scratchObj.position.set(p.x, p.y, p.z);
        _scratchObj.rotation.set(p.life * 3, p.life * 2, 0);
        _scratchObj.scale.setScalar(p.scale * fade);
      } else {
        // Gentle ambient floating sparkles
        p.y += p.vy * dt;
        if (p.y > 4.6) p.y = 0.5;
        const bobX = p.x + Math.sin(this.elapsedSec * 0.8 + i) * 0.12;
        const bobZ = p.z + Math.cos(this.elapsedSec * 0.7 + i) * 0.12;
        _scratchObj.position.set(bobX, p.y, bobZ);
        _scratchObj.rotation.set(this.elapsedSec * 0.8 + i, this.elapsedSec + i, 0);
        _scratchObj.scale.setScalar(p.scale * (0.7 + beatEnergy * 0.5));
      }

      _scratchObj.updateMatrix();
      this.particleMesh.setMatrixAt(i, _scratchObj.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // 8. Camera choreography & exponential damping
    if (this.currentPreset === 'title' && !this.userOrbiting) {
      const panAngle = 0.32 + Math.sin(this.elapsedSec * 0.22) * 0.25;
      _targetPos.set(Math.sin(panAngle) * 7.8, 2.85 + Math.cos(this.elapsedSec * 0.3) * 0.18, Math.cos(panAngle) * 8.1);
      _targetLook.set(-1.65, 1.65, -0.85);
      const dampFactor = 1 - Math.exp(-3.0 * dt);
      this.camera.position.lerp(_targetPos, dampFactor);
      this.controls.target.lerp(_targetLook, dampFactor);
      this.controls.update();
    } else if (this.presetTransitioning) {
      const preset = CAMERA_PRESETS[this.currentPreset];
      _targetPos.set(...preset.pos);
      _targetLook.set(...preset.target);
      const dampFactor = 1 - Math.exp(-5.0 * dt);
      this.camera.position.lerp(_targetPos, dampFactor);
      this.controls.target.lerp(_targetLook, dampFactor);
      this.controls.update();
      if (this.camera.position.distanceTo(_targetPos) < 0.04) {
        this.presetTransitioning = false;
      }
    } else {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.controls.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.bumpMap?.dispose();
          std.roughnessMap?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
