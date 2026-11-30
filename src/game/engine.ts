import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gameAudio } from './audio';
import { createTextureBundle, TextureBundle } from './materials';
import {
  CityCourseRefs,
  createCityCourse,
  createKitchenEnvironment,
  createOwnerCharacter,
  createRiderScooter,
  KitchenRefs,
  OwnerRig,
  RiderScooterRig,
} from './models';
import {
  DeliveryReport,
  GameMode,
  GamePhase,
  HudSnapshot,
  ORDERS,
  OrderItem,
  OwnerStation,
} from './types';

// Reusable module-scope math objects (zero GC in animation loop)
const _camDesired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 1.3, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function wrapAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onComplete: (report: DeliveryReport) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

export class BaeminGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private textures: TextureBundle;

  private ownerRig: OwnerRig;
  private riderRig: RiderScooterRig;
  private kitchen: KitchenRefs;
  private city: CityCourseRefs;

  private frameId = 0;
  private disposed = false;
  private lastHudPush = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private touchControls = {
    moveX: 0,
    moveY: 0,
    throttle: false,
    brake: false,
    steer: 0,
  };

  // Game state
  private mode: GameMode = 'relay';
  private phase: GamePhase = 'title';
  private order: OrderItem = ORDERS[0];
  private elapsedSec = 0;
  private warmthPct = 100; // 0..100 -> mapped to 0..10 hearts
  private safetyPct = 100;
  private cookQualityScore = 95;
  private safeBumpCount = 0;
  private hazardHits = 0;
  private cameraPreset: 'standard' | 'close' = 'standard';

  // Owner kinematics & camera-relative latched movement
  private ownerPos = new THREE.Vector3(0.4, 0, -2.0);
  private ownerYaw = 0; // 0 faces -Z (into kitchen)
  private ownerCamYaw = 0;
  private ownerMoveRefYaw = 0;
  private ownerWalkCycle = 0;
  private activeStation: OwnerStation = 'none';
  private cookProgress = 0;
  private cookHeatCursor = 20;
  private cookCursorDir = 1;
  private packProgress = 0;
  private carryingFood = false;
  private autoTarget: THREE.Vector3 | null = null;
  private pendingAutoAction: OwnerStation | null = null;

  // Transition & Rider kinematics (Rider faces +Z away from the store!)
  private transitionTimer = 0;
  private riderPos = new THREE.Vector3(0, 0, 4.2);
  private riderSpeed = 0;
  private riderHeading = 0; // 0 = straight along +Z (away from store)
  private riderLean = 0;
  private riderWheelAngle = 0;
  private bumpShake = 0;
  private feedbackBanner: string | null = null;
  private feedbackTone: 'mint' | 'amber' | 'danger' = 'mint';
  private feedbackTimer = 0;

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x1b2638);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x1b2638, 0.0095);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.1, 220);
    this.camera.position.set(2.8, 2.35, 8.0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x9ec5ff, 0x262933, 0.72);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(14, 24, 16);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 70;
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const kitchenWarmLight = new THREE.PointLight(0xffd29d, 2.2, 16, 1.4);
    kitchenWarmLight.position.set(0, 3.1, -4.5);
    this.scene.add(kitchenWarmLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTextureBundle(maxAniso);

    this.kitchen = createKitchenEnvironment(this.textures);
    this.scene.add(this.kitchen.group);

    this.city = createCityCourse(this.textures, ORDERS[0].distanceMeters);
    this.scene.add(this.city.group);

    this.ownerRig = createOwnerCharacter(this.textures);
    this.ownerRig.group.position.copy(this.ownerPos);
    this.scene.add(this.ownerRig.group);

    this.riderRig = createRiderScooter(this.textures);
    this.riderRig.group.position.copy(this.riderPos);
    this.riderRig.group.rotation.y = Math.PI; // Facing +Z away from store!
    this.scene.add(this.riderRig.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost();
    };
    this.handleContextRestoredBound = () => {
      this.callbacks.onContextRestored();
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.pushHud(true);
    this.clock.start();
    this.tick();
  }

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private isMoveKey(code: string): boolean {
    return (
      code === 'KeyW' ||
      code === 'KeyS' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    );
  }

  private onKeyDown(e: KeyboardEvent): void {
    const wasDown = !!this.keys[e.code];
    this.keys[e.code] = true;

    // When pressing a new directional key in Owner mode, latch the current camera orientation!
    if (!wasDown && this.isMoveKey(e.code) && this.phase.startsWith('owner_')) {
      this.ownerMoveRefYaw = this.ownerCamYaw;
    }

    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
      if (this.phase.startsWith('owner_')) {
        e.preventDefault();
        this.triggerPrimaryAction();
      } else if (this.phase === 'rider_delivering' && e.code === 'Space') {
        e.preventDefault();
        this.triggerHorn();
      }
    }
    if (e.code === 'KeyC') {
      this.toggleCameraPreset();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys[e.code] = false;
  }

  public setTouchControls(patch: Partial<typeof this.touchControls>): void {
    const wasIdle = this.touchControls.moveX === 0 && this.touchControls.moveY === 0;
    Object.assign(this.touchControls, patch);
    const nowActive = this.touchControls.moveX !== 0 || this.touchControls.moveY !== 0;
    if (wasIdle && nowActive && this.phase.startsWith('owner_')) {
      this.ownerMoveRefYaw = this.ownerCamYaw;
    }
  }

  public toggleCameraPreset(): void {
    this.cameraPreset = this.cameraPreset === 'standard' ? 'close' : 'standard';
    this.pushHud(true);
  }

  public setBanner(text: string, tone: 'mint' | 'amber' | 'danger' = 'mint', duration = 2.4): void {
    this.feedbackBanner = text;
    this.feedbackTone = tone;
    this.feedbackTimer = duration;
    this.pushHud(true);
  }

  public startGame(mode: GameMode, orderIndex = 0): void {
    this.mode = mode;
    this.order = ORDERS[orderIndex % ORDERS.length];
    this.elapsedSec = 0;
    this.warmthPct = 100;
    this.safetyPct = 100;
    this.cookQualityScore = 95;
    this.safeBumpCount = 0;
    this.hazardHits = 0;
    this.cookProgress = 0;
    this.packProgress = 0;
    this.carryingFood = false;
    this.autoTarget = null;
    this.pendingAutoAction = null;
    this.bumpShake = 0;

    // Rebuild city course extending along +Z away from store
    this.scene.remove(this.city.group);
    this.city = createCityCourse(this.textures, this.order.distanceMeters);
    this.scene.add(this.city.group);

    // Reset owner inside kitchen facing -Z
    this.ownerPos.set(0.4, 0, -2.0);
    this.ownerYaw = 0;
    this.ownerCamYaw = 0;
    this.ownerMoveRefYaw = 0;
    this.ownerRig.group.position.copy(this.ownerPos);
    this.ownerRig.group.rotation.y = this.ownerYaw;
    this.ownerRig.carriedBag.visible = false;
    this.kitchen.counterBag.visible = false;

    // Reset rider outside store at z=4.2 facing +Z (back to the store!)
    this.riderPos.set(0, 0, 4.2);
    this.riderSpeed = 0;
    this.riderHeading = 0;
    this.riderLean = 0;
    this.riderRig.group.position.copy(this.riderPos);
    this.riderRig.group.rotation.set(0, Math.PI, 0);

    if (mode === 'rider') {
      this.kitchen.waitingRider.visible = false;
      this.riderRig.group.visible = true;
      this.phase = 'rider_delivering';
      // Snap camera behind rider immediately
      this.camera.position.set(0, 2.35, this.riderPos.z - 3.65);
      _camCurrentLook.set(0, 1.35, this.riderPos.z + 6.5);
      this.camera.lookAt(_camCurrentLook);
      this.setBanner('배달 출발! 과속방지턱에서는 속도를 줄여 하트를 지켜주세요', 'mint', 3.2);
      gameAudio.playHandoverChime();
    } else {
      this.kitchen.waitingRider.visible = true;
      this.riderRig.group.visible = false;
      this.phase = 'owner_order';
      this.camera.position.set(0.4, 2.25, 0.8);
      _camCurrentLook.set(0.4, 1.38, -3.8);
      this.camera.lookAt(_camCurrentLook);
      this.setBanner('새 주문 도착! POS 기기에서 주문을 접수하세요', 'mint', 3.2);
      gameAudio.playOrderChime();
    }
    this.pushHud(true);
  }

  public returnToTitle(): void {
    this.phase = 'title';
    gameAudio.stopEngine();
    this.kitchen.waitingRider.visible = false;
    this.riderRig.group.visible = true;
    this.riderPos.set(0, 0, 4.2);
    this.riderRig.group.position.copy(this.riderPos);
    this.riderRig.group.rotation.set(0, Math.PI, 0);
    this.ownerPos.set(0.4, 0, -2.0);
    this.ownerRig.group.position.copy(this.ownerPos);
    this.pushHud(true);
  }

  public triggerHorn(): void {
    if (this.phase !== 'rider_delivering') return;
    gameAudio.playHorn();
    this.setBanner('따르릉~ 안전 배달 중입니다!', 'mint', 1.3);
  }

  public triggerPrimaryAction(): void {
    if (this.phase === 'owner_order') {
      if (this.activeStation !== 'pos') {
        this.walkOwnerTo(new THREE.Vector3(-2.5, 0, -3.6), 'pos');
        return;
      }
      gameAudio.playHandoverChime();
      this.phase = 'owner_cook';
      this.cookProgress = 0;
      this.setBanner('화구 앞으로 이동해 음식을 따뜻하게 조리하세요!', 'amber', 2.8);
      this.pushHud(true);
      return;
    }

    if (this.phase === 'owner_cook') {
      if (this.activeStation !== 'stove') {
        this.walkOwnerTo(new THREE.Vector3(-2.3, 0, -6.5), 'stove');
        return;
      }
      const inSweetSpot = this.cookHeatCursor >= 36 && this.cookHeatCursor <= 74;
      const gain = inSweetSpot ? 34 : 20;
      this.cookProgress = Math.min(100, this.cookProgress + gain);
      if (inSweetSpot) {
        this.cookQualityScore = Math.min(100, this.cookQualityScore + 2);
        this.warmthPct = Math.min(100, this.warmthPct + 2.5);
        this.setBanner('최고의 불 조절! 하트가 꽉 채워졌어요', 'mint', 1.4);
      } else {
        this.cookQualityScore = Math.max(70, this.cookQualityScore - 4);
        this.warmthPct = Math.max(20, this.warmthPct - 4);
        this.setBanner('노란 구간에 맞춰 누르면 하트가 식지 않아요', 'amber', 1.4);
      }
      gameAudio.playCookTick(inSweetSpot);

      if (this.cookProgress >= 100) {
        this.phase = 'owner_pack';
        this.packProgress = 0;
        this.setBanner('조리 완료! 보온 포장대로 이동해 열기를 꽉 잡으세요', 'mint', 2.8);
      }
      this.pushHud(true);
      return;
    }

    if (this.phase === 'owner_pack') {
      if (this.activeStation !== 'pack') {
        this.walkOwnerTo(new THREE.Vector3(2.4, 0, -5.3), 'pack');
        return;
      }
      this.packProgress = Math.min(100, this.packProgress + 50);
      gameAudio.playPackSeal();
      if (this.packProgress >= 100) {
        this.carryingFood = true;
        this.ownerRig.carriedBag.visible = true;
        this.phase = 'owner_handover';
        this.setBanner('보온 포장 완료! 앞쪽 픽업대에서 라이더에게 전달하세요', 'mint', 3.0);
      } else {
        this.setBanner('한 번 더! 보온 파우치를 단단히 밀봉하세요', 'amber', 1.5);
      }
      this.pushHud(true);
      return;
    }

    if (this.phase === 'owner_handover') {
      if (this.activeStation !== 'counter') {
        this.walkOwnerTo(new THREE.Vector3(0, 0, -0.55), 'counter');
        return;
      }
      this.carryingFood = false;
      this.ownerRig.carriedBag.visible = false;
      this.kitchen.counterBag.visible = true;
      gameAudio.playHandoverChime();

      if (this.mode === 'owner') {
        this.completeGame(true);
      } else {
        this.phase = 'transition_to_rider';
        this.transitionTimer = 0;
        this.setBanner('라이더에게 전달 완료! 가게를 등지고 안전 배달을 출발합니다', 'mint', 2.8);
      }
      this.pushHud(true);
    }
  }

  private walkOwnerTo(target: THREE.Vector3, autoTrigger: OwnerStation): void {
    this.autoTarget = target.clone();
    this.pendingAutoAction = autoTrigger;
  }

  private getHearts(): number {
    return Math.max(0, Math.min(10, Math.round(this.warmthPct / 10)));
  }

  private completeGame(success: boolean, failReason?: string): void {
    gameAudio.stopEngine();
    this.phase = success ? 'completed' : 'failed';
    if (success) {
      gameAudio.playSuccessFanfare();
    } else {
      gameAudio.playBumpJolt(true);
    }

    const finalHearts = this.getHearts();
    const totalAvg = finalHearts * 10 * 0.45 + this.safetyPct * 0.4 + this.cookQualityScore * 0.15;
    let grade: 'S' | 'A' | 'B' | 'C' = 'C';
    if (totalAvg >= 88 && success) grade = 'S';
    else if (totalAvg >= 74 && success) grade = 'A';
    else if (totalAvg >= 58 && success) grade = 'B';

    const missionMessage = !success
      ? '안전 사고로 배달이 중단되었어요. 다시 한 번 천천히 달려볼까요?'
      : finalHearts >= this.order.targetHearts
        ? `하트 ${finalHearts}개! 사장님의 정성과 라이더의 안전 운전 덕분에 오늘도 모든 것이 식지 않았습니다!`
        : `하트 ${finalHearts}개로 도착했어요. 다음엔 조금 더 빠르고 부드럽게 온기를 지켜보세요!`;

    this.callbacks.onComplete({
      success,
      failReason,
      mode: this.mode,
      order: this.order,
      finalHearts,
      finalSafety: Math.round(this.safetyPct),
      elapsedSec: Number(this.elapsedSec.toFixed(1)),
      cookQualityScore: Math.round(this.cookQualityScore),
      safeBumpCount: this.safeBumpCount,
      hazardHits: this.hazardHits,
      grade,
      missionMessage,
    });
    this.pushHud(true);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDelta = this.clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) {
        this.feedbackBanner = null;
      }
    }

    this.animateKitchenProps(elapsed);

    if (this.phase === 'title') {
      this.updateTitleCamera(dt, elapsed);
    } else if (this.phase.startsWith('owner_')) {
      this.elapsedSec += dt;
      this.updateOwnerPhase(dt, elapsed);
    } else if (this.phase === 'transition_to_rider') {
      this.updateTransitionToRider(dt);
    } else if (this.phase === 'rider_delivering') {
      this.elapsedSec += dt;
      this.updateRiderPhase(dt, elapsed);
    } else {
      this.updateEndCamera(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);

    const now = performance.now();
    if (now - this.lastHudPush > 65) {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (sync && state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private animateKitchenProps(elapsed: number): void {
    this.kitchen.steamPuffs.forEach((puff, idx) => {
      const cycle = (elapsed * 0.65 + idx * 0.22) % 1;
      puff.position.y = 1.15 + cycle * 1.1;
      puff.position.x = -2.3 + Math.sin(elapsed * 2 + idx) * 0.14;
      const scale = 0.6 + cycle * 0.9;
      puff.scale.setScalar(scale);
    });

    if (this.phase === 'owner_cook') {
      this.kitchen.burnerGlowMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 12) * 0.35;
      this.kitchen.panGroup.position.y = 0.97 + Math.abs(Math.sin(elapsed * 10)) * 0.02;
      this.cookHeatCursor += this.cookCursorDir * 85 * 0.016;
      if (this.cookHeatCursor >= 100) {
        this.cookHeatCursor = 100;
        this.cookCursorDir = -1;
      } else if (this.cookHeatCursor <= 0) {
        this.cookHeatCursor = 0;
        this.cookCursorDir = 1;
      }
    } else {
      this.kitchen.burnerGlowMat.emissiveIntensity = 0.35;
      this.kitchen.panGroup.position.y = 0.97;
    }

    const m = this.kitchen.stationMarkers;
    m.pos.visible = this.phase === 'owner_order';
    m.stove.visible = this.phase === 'owner_cook';
    m.pack.visible = this.phase === 'owner_pack';
    m.counter.visible = this.phase === 'owner_handover';
    [m.pos, m.stove, m.pack, m.counter].forEach((ring) => {
      if (ring.visible) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.08;
        ring.scale.set(s, s, 1);
      }
    });
  }

  private updateTitleCamera(dt: number, elapsed: number): void {
    // Showcase storefront & parked scooter facing down the +Z street
    const angle = Math.sin(elapsed * 0.32) * 0.35;
    _camDesired.set(
      Math.sin(angle) * 3.8 + 1.6,
      2.45,
      this.riderPos.z - 3.2,
    );
    _lookDesired.set(0, 1.35, this.riderPos.z + 3.2);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 4, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 4, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 4, dt);
    _camCurrentLook.lerp(_lookDesired, 1 - Math.exp(-4 * dt));
    this.camera.lookAt(_camCurrentLook);
  }

  private resolveOwnerCollisions(x: number, z: number): { x: number; z: number } {
    const r = 0.38;
    // Outer kitchen walls & front pickup wall bounds
    let rx = THREE.MathUtils.clamp(x, -4.95, 4.95);
    let rz = THREE.MathUtils.clamp(z, -8.45, 0.25);

    for (const box of this.kitchen.obstacles) {
      const closestX = THREE.MathUtils.clamp(rx, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, box.minZ, box.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = r - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Center inside AABB: push out along shallowest axis
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBottom = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - r;
          else if (minPen === penRight) rx = box.maxX + r;
          else if (minPen === penTop) rz = box.minZ - r;
          else rz = box.maxZ + r;
        }
      }
    }

    return {
      x: THREE.MathUtils.clamp(rx, -4.95, 4.95),
      z: THREE.MathUtils.clamp(rz, -8.45, 0.25),
    };
  }

  private updateOwnerPhase(dt: number, elapsed: number): void {
    // Gentle warmth decay before handing off
    const coolRate = this.phase === 'owner_handover' ? 0.32 : 0.18;
    this.warmthPct = Math.max(15, this.warmthPct - coolRate * dt);

    const localRight =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) +
      this.touchControls.moveX;
    const localFwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) -
      this.touchControls.moveY;

    let worldMoveX = 0;
    let worldMoveZ = 0;

    if (Math.abs(localRight) > 0.05 || Math.abs(localFwd) > 0.05) {
      // Cancel auto-walk if player presses directional input
      this.autoTarget = null;
      this.pendingAutoAction = null;

      // Apply directional keys relative to the owner's latched camera orientation!
      const refYaw = this.ownerMoveRefYaw;
      const fwdX = -Math.sin(refYaw);
      const fwdZ = -Math.cos(refYaw);
      const rightX = Math.cos(refYaw);
      const rightZ = -Math.sin(refYaw);

      worldMoveX = localFwd * fwdX + localRight * rightX;
      worldMoveZ = localFwd * fwdZ + localRight * rightZ;
    } else if (this.autoTarget) {
      const dx = this.autoTarget.x - this.ownerPos.x;
      const dz = this.autoTarget.z - this.ownerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.26) {
        this.autoTarget = null;
        const action = this.pendingAutoAction;
        this.pendingAutoAction = null;
        if (action) {
          this.updateStationProximity();
          this.triggerPrimaryAction();
        }
      } else {
        worldMoveX = dx / dist;
        worldMoveZ = dz / dist;
      }
    }

    const mag = Math.hypot(worldMoveX, worldMoveZ);
    const speed = 3.9;
    if (mag > 0.05) {
      const nx = worldMoveX / mag;
      const nz = worldMoveZ / mag;

      const resolved = this.resolveOwnerCollisions(
        this.ownerPos.x + nx * speed * dt,
        this.ownerPos.z + nz * speed * dt,
      );
      this.ownerPos.x = resolved.x;
      this.ownerPos.z = resolved.z;

      const targetYaw = Math.atan2(-nx, -nz);
      const diff = wrapAngle(targetYaw - this.ownerYaw);
      this.ownerYaw = wrapAngle(this.ownerYaw + diff * Math.min(1, 10 * dt));

      this.ownerWalkCycle += dt * 11;
      const swing = Math.sin(this.ownerWalkCycle) * 0.55;
      this.ownerRig.leftLeg.rotation.x = swing;
      this.ownerRig.rightLeg.rotation.x = -swing;
      this.ownerRig.leftArm.rotation.x = this.carryingFood ? -0.85 : -swing * 0.45;
      this.ownerRig.rightArm.rotation.x = this.carryingFood ? -0.85 : swing * 0.45;
    } else {
      this.ownerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.ownerRig.leftLeg.rotation.x, 0, 12, dt);
      this.ownerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.ownerRig.rightLeg.rotation.x, 0, 12, dt);
      const idleArm = this.carryingFood ? -0.85 : 0;
      this.ownerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.ownerRig.leftArm.rotation.x, idleArm, 10, dt);
      this.ownerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.ownerRig.rightArm.rotation.x, idleArm, 10, dt);
    }

    // Smoothly align 3rd-person camera behind owner's back-of-head (new facing direction!)
    const camDiff = wrapAngle(this.ownerYaw - this.ownerCamYaw);
    this.ownerCamYaw = wrapAngle(this.ownerCamYaw + camDiff * Math.min(1, 3.6 * dt));

    this.ownerRig.group.position.copy(this.ownerPos);
    this.ownerRig.group.rotation.y = this.ownerYaw;
    this.ownerRig.head.rotation.y = Math.sin(elapsed * 1.4) * 0.04;

    this.updateStationProximity();

    const distBack = this.cameraPreset === 'close' ? 2.1 : 2.75;
    const heightUp = this.cameraPreset === 'close' ? 1.95 : 2.25;
    const camFwdX = -Math.sin(this.ownerCamYaw);
    const camFwdZ = -Math.cos(this.ownerCamYaw);

    _camDesired.set(
      this.ownerPos.x - camFwdX * distBack,
      heightUp,
      this.ownerPos.z - camFwdZ * distBack,
    );
    _camDesired.x = THREE.MathUtils.clamp(_camDesired.x, -4.8, 4.8);
    _camDesired.z = THREE.MathUtils.clamp(_camDesired.z, -8.4, 1.5);

    _lookDesired.set(
      this.ownerPos.x + camFwdX * 2.0,
      1.38,
      this.ownerPos.z + camFwdZ * 2.0,
    );

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 7, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 7, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 7, dt);
    _camCurrentLook.lerp(_lookDesired, 1 - Math.exp(-8 * dt));
    this.camera.lookAt(_camCurrentLook);
  }

  private updateStationProximity(): void {
    const stations: { key: OwnerStation; x: number; z: number; r: number }[] = [
      { key: 'pos', x: -2.5, z: -3.6, r: 1.5 },
      { key: 'stove', x: -2.3, z: -6.5, r: 1.55 },
      { key: 'pack', x: 2.4, z: -5.3, r: 1.55 },
      { key: 'counter', x: 0, z: -0.55, r: 1.65 },
    ];
    let found: OwnerStation = 'none';
    for (const s of stations) {
      if (Math.hypot(this.ownerPos.x - s.x, this.ownerPos.z - s.z) <= s.r) {
        found = s.key;
        break;
      }
    }
    this.activeStation = found;
  }

  private updateTransitionToRider(dt: number): void {
    this.transitionTimer += dt;
    const t = Math.min(1, this.transitionTimer / 1.15);

    this.kitchen.waitingRider.visible = false;
    this.riderRig.group.visible = true;
    this.riderRig.group.rotation.y = Math.PI;

    // Position camera behind the rider (at lower Z) looking down the +Z road away from the store!
    _camDesired.set(0, 2.35, this.riderPos.z - 3.65);
    _lookDesired.set(0, 1.35, this.riderPos.z + 6.5);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 4.5, dt);
    _camCurrentLook.lerp(_lookDesired, 1 - Math.exp(-5 * dt));
    this.camera.lookAt(_camCurrentLook);

    if (t >= 1) {
      this.kitchen.counterBag.visible = false;
      this.phase = 'rider_delivering';
      this.setBanner('가게를 등지고 출발! 과속방지턱에서는 감속하세요', 'mint', 3.2);
    }
  }

  private updateRiderPhase(dt: number, elapsed: number): void {
    const accel = this.keys['KeyW'] || this.keys['ArrowUp'] || this.touchControls.throttle;
    const brake = this.keys['KeyS'] || this.keys['ArrowDown'] || this.touchControls.brake;
    const steerInput =
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) +
      this.touchControls.steer;

    const maxSpeed = 18.0; // ~65 km/h
    if (accel) {
      this.riderSpeed = Math.min(maxSpeed, this.riderSpeed + 10.5 * dt);
    } else if (brake) {
      this.riderSpeed = Math.max(0, this.riderSpeed - 18.5 * dt);
    } else {
      this.riderSpeed = Math.max(0, this.riderSpeed - 3.6 * dt);
    }

    this.riderRig.tailLightMat.emissiveIntensity = brake ? 2.4 : 0.65;

    // Facing +Z: A (+1) turns toward +X (screen left), D (-1) turns toward -X (screen right)
    const steerFactor = Math.min(1, 0.35 + this.riderSpeed / 10);
    const targetHeading = THREE.MathUtils.clamp(steerInput * 0.42 * steerFactor, -0.55, 0.55);
    this.riderHeading = THREE.MathUtils.damp(this.riderHeading, targetHeading, 7.5, dt);
    this.riderLean = THREE.MathUtils.damp(
      this.riderLean,
      steerInput * 0.22 * (this.riderSpeed / maxSpeed),
      8,
      dt,
    );

    const vx = Math.sin(this.riderHeading) * this.riderSpeed;
    const vz = Math.cos(this.riderHeading) * this.riderSpeed;
    this.riderPos.x = THREE.MathUtils.clamp(this.riderPos.x + vx * dt, -5.2, 5.2);
    this.riderPos.z = Math.max(3.2, this.riderPos.z + vz * dt);

    // Local forward in scooter model is -Z, so rolling forward rotates wheels negatively around local X
    this.riderWheelAngle -= (this.riderSpeed * dt) / 0.3;
    this.riderRig.frontWheel.rotation.x = this.riderWheelAngle;
    this.riderRig.rearWheel.rotation.x = this.riderWheelAngle;
    this.riderRig.frontAssembly.rotation.y = this.riderHeading * 0.65;
    this.riderRig.leanGroup.rotation.z = this.riderLean;

    this.bumpShake = Math.max(0, this.bumpShake - dt * 2.5);
    const shakeY = this.bumpShake > 0 ? Math.sin(elapsed * 45) * 0.08 * this.bumpShake : 0;

    this.riderRig.group.position.set(this.riderPos.x, shakeY, this.riderPos.z);
    this.riderRig.group.rotation.y = Math.PI + this.riderHeading;
    this.riderRig.riderHead.rotation.y = this.riderHeading * 0.35;

    gameAudio.updateEngine(true, this.riderSpeed / maxSpeed);

    // Gentle warmth decay over time (slower while riding smoothly, faster when stopped)
    const coolingPerSec = this.riderSpeed > 4 ? 0.55 : 1.05;
    this.warmthPct = Math.max(0, this.warmthPct - coolingPerSec * dt);

    // Traffic cars along +Z
    for (const car of this.city.trafficCars) {
      car.z += car.speed * dt;
      if (car.z > this.city.destinationZ - 20) car.z = 35;
      if (car.z < 20) car.z = this.city.destinationZ - 35;
      car.group.position.z = car.z;

      const dx = Math.abs(this.riderPos.x - car.laneX);
      const dz = Math.abs(this.riderPos.z - car.z);
      if (dx < car.halfW + 0.36 && dz < car.halfL + 0.72) {
        this.riderSpeed = Math.min(this.riderSpeed, 4.5);
        this.riderPos.x += this.riderPos.x >= car.laneX ? 1.4 : -1.4;
        this.riderPos.x = THREE.MathUtils.clamp(this.riderPos.x, -5.2, 5.2);
        this.safetyPct = Math.max(0, this.safetyPct - 20);
        this.warmthPct = Math.max(0, this.warmthPct - 15);
        this.hazardHits++;
        this.bumpShake = 1.0;
        gameAudio.playBumpJolt(true);
        this.setBanner('차량 접촉! 안전 거리를 유지하며 주행하세요 (-하트)', 'danger', 2.2);
      }
    }

    // Hazards (speed bumps & cones)
    for (const h of this.city.hazards) {
      if (h.triggered) continue;
      const dz = Math.abs(this.riderPos.z - h.z);
      const dx = Math.abs(this.riderPos.x - h.x);
      if (dz < h.length * 0.5 + 0.4 && dx < h.width * 0.5 + 0.32) {
        h.triggered = true;
        const speedKmh = this.riderSpeed * 3.6;
        if (h.kind === 'bump') {
          if (speedKmh <= 30) {
            this.safeBumpCount++;
            this.safetyPct = Math.min(100, this.safetyPct + 3);
            this.warmthPct = Math.min(100, this.warmthPct + 3);
            gameAudio.playSafeBonus();
            this.setBanner('안전 감속 통과! 하트와 안전도를 지켰어요', 'mint', 1.8);
          } else {
            this.hazardHits++;
            this.safetyPct = Math.max(0, this.safetyPct - 9);
            this.warmthPct = Math.max(0, this.warmthPct - 10);
            this.bumpShake = 0.85;
            gameAudio.playBumpJolt(false);
            this.setBanner('과속방지턱 충격! 브레이크(S)로 감속해주세요 (-1 하트)', 'amber', 2.2);
          }
        } else if (h.kind === 'cone') {
          this.hazardHits++;
          this.safetyPct = Math.max(0, this.safetyPct - 12);
          this.warmthPct = Math.max(0, this.warmthPct - 10);
          this.riderSpeed *= 0.65;
          this.bumpShake = 0.9;
          gameAudio.playBumpJolt(true);
          this.setBanner('라바콘 충돌! 조향에 유의하세요 (-1 하트)', 'danger', 2.0);
        }
      }
    }

    if (this.safetyPct <= 0) {
      this.completeGame(false, '안전도가 0%가 되어 배달을 멈추고 음식을 점검해야 합니다.');
      return;
    }

    if (this.riderPos.z >= this.city.destinationZ - 1.5) {
      this.riderSpeed = 0;
      this.completeGame(true);
      return;
    }

    // 3rd-person back-of-head chase camera behind the Rider looking +Z
    const distBack = this.cameraPreset === 'close' ? 2.75 : 3.65;
    const heightUp = this.cameraPreset === 'close' ? 1.95 : 2.35;
    const targetFov = 56 + (this.riderSpeed / maxSpeed) * 9;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    _camDesired.set(
      this.riderPos.x - Math.sin(this.riderHeading) * distBack * 0.55,
      heightUp + shakeY * 0.4,
      this.riderPos.z - Math.cos(this.riderHeading) * distBack,
    );
    _lookDesired.set(
      this.riderPos.x + Math.sin(this.riderHeading) * 6.5,
      1.35,
      this.riderPos.z + Math.cos(this.riderHeading) * 6.5,
    );

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 8, dt);
    _camCurrentLook.lerp(_lookDesired, 1 - Math.exp(-9 * dt));
    this.camera.lookAt(_camCurrentLook);
  }

  private updateEndCamera(dt: number, elapsed: number): void {
    const focusZ = this.mode === 'owner' ? -0.5 : this.riderPos.z;
    const focusX = this.mode === 'owner' ? 0 : this.riderPos.x;
    _camDesired.set(
      focusX + Math.sin(elapsed * 0.45) * 3.4,
      2.5,
      focusZ - 3.6,
    );
    _lookDesired.set(focusX, 1.25, focusZ);
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-3 * dt));
    _camCurrentLook.lerp(_lookDesired, 1 - Math.exp(-3 * dt));
    this.camera.lookAt(_camCurrentLook);
  }

  private pushHud(force: boolean): void {
    if (!force && this.phase === 'title') return;
    this.lastHudPush = performance.now();

    const distRem =
      this.phase === 'rider_delivering'
        ? Math.max(0, Math.round(this.city.destinationZ - this.riderPos.z))
        : this.phase === 'completed'
          ? 0
          : this.order.distanceMeters;

    this.callbacks.onHudUpdate({
      mode: this.mode,
      phase: this.phase,
      order: this.order,
      elapsedSec: this.elapsedSec,
      hearts: this.getHearts(),
      warmthPct: Math.round(this.warmthPct),
      safetyPct: Math.round(this.safetyPct),
      speedKmh: Math.round(this.riderSpeed * 3.6),
      distanceRemaining: distRem,
      totalDistance: this.order.distanceMeters,
      activeStation: this.activeStation,
      cookProgress: Math.round(this.cookProgress),
      cookHeatCursor: Math.round(this.cookHeatCursor),
      packProgress: Math.round(this.packProgress),
      carryingFood: this.carryingFood,
      feedbackBanner: this.feedbackBanner,
      feedbackTone: this.feedbackTone,
      cameraPreset: this.cameraPreset,
      safeBumpCount: this.safeBumpCount,
      hazardHits: this.hazardHits,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    gameAudio.stopEngine();

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      }
    });
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
