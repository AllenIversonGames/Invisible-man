import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { CarCabin } from './cabin';
import { InvisibleRunner } from './character';
import { HIGHWAY_LANE_ZS, SIDE_LANE_Z, createScrollingWorld, type ScrollingWorld } from './scrollingWorld';
import { clearProgress, loadProgress, saveProgress } from './storage';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { THEMES } from './themes';
import type {
  BackdropMode,
  DaydreamArea,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  ParkourAction,
  PlayerProgress,
  RunSummary,
  StageKind,
  SurfaceType,
  ThemeId,
  TunnelPhase,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onProgressChange: (progress: PlayerProgress) => void;
  onRunComplete: (summary: RunSummary) => void;
}

const GRAVITY = 28.5;
const STAGE_LENGTH_METERS = 280; // Crisp, exciting pacing to hit the Roof Hop & Highway shift!

const _lookTarget = new THREE.Vector3();
const _windTrail = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

function createSkyDome(): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; geo: THREE.SphereGeometry } {
  const geo = new THREE.SphereGeometry(260, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x151b32) },
      midColor: { value: new THREE.Color(0x45314a) },
      horizonColor: { value: new THREE.Color(0xd97d48) },
      glowColor: { value: new THREE.Color(0xffc870) },
      sunDir: { value: new THREE.Vector3(0.42, 0.14, -0.89).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 glowColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.84, h));
        float sunAmt = max(dot(normalize(vWorldDir), sunDir), 0.0);
        col += glowColor * pow(sunAmt, 12.0) * 0.68;
        col += vec3(1.0, 0.94, 0.78) * pow(sunAmt, 120.0) * 0.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), mat, geo };
}

export class ParkourGameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly sky: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; geo: THREE.SphereGeometry };
  private readonly textures: ProceduralTextureSet;
  private readonly world: ScrollingWorld;
  private readonly cabin: CarCabin;
  private readonly runner: InvisibleRunner;
  private readonly sound = new SoundEngine();
  private readonly isSoftwareGl: boolean;

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private realElapsed = 0;
  private hudEmitTimer = 0;

  // Game State
  private phase: GamePhase = 'intro_phone';
  private mode: GameMode = 'story';
  private stage: StageKind = 'side_powerlines';
  private progress: PlayerProgress;

  // Intro & Transition timers
  private introTimer = 0;
  private phoneDiePlayed = false;
  private transitionTimer = 0;
  private roofImpact = 0;
  private roofThudPlayed = false;
  private backdropMode: BackdropMode = 'city';
  private tunnelPhase: TunnelPhase | null = null;
  private tunnelTimer = 0;
  private chargerConnected = false;

  private camViewBlend = 0;
  private camShake = 0;

  // Slow-Mo Vision ("Focus / Daydream")
  private slowMoHeld = false;
  private slowMoToggled = false;
  private timeScale = 1.0;
  private focusEnergy = 1.0;
  private wasSlowMo = false;

  // Runner Kinematics (shared cleanly across Side & Front views)
  private rX = 0.2;
  private rY = 4.45;
  private rZ = SIDE_LANE_Z;
  private vY = 0;
  private grounded = true;
  private currentSurface: SurfaceType = 'wire';
  private shadowY = 4.45;
  private hasDoubleJump = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private highwayGraceTimer = 0;
  private sideGraceTimer = 0;
  private slideTimer = 0;
  private vaultTimer = 0;
  private laneShiftTimer = 0;
  private highwayLane: -1 | 0 | 1 = 0;
  private action: ParkourAction = 'wire_grind';
  private footstepTimer = 0;
  private sparkTimer = 0;
  private lastObstacleId = '';

  // Scrolling & Run Stats
  private baseSpeed = 14.5;
  private distance = 0;
  private stageStartDistance = 0;
  private echoesRun = 0;
  private runVaults = 0;
  private runWireGrinds = 0;
  private runCarHops = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private runBestCombo = 0;
  private lastWireId = -1;
  private lastCarId = -1;
  private notification: { title: string; detail?: string; id: number } | null = null;
  private notificationTimer = 0;
  private notifCounter = 1;

  // Inputs
  private keys = new Set<string>();
  private gamepadConnected = false;
  private prevGpButtons: boolean[] = [];
  private touchRightDown = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.progress = loadProgress();
    this.sound.setVolumes(this.progress.settings.musicVolume, this.progress.settings.sfxVolume);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, Math.max(1, container.clientHeight || window.innerHeight));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.progress.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2d2a42);
    this.scene.fog = new THREE.FogExp2(0x4a3548, 0.0085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      360
    );

    this.hemiLight = new THREE.HemisphereLight(0x91acd9, 0x3b2926, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffb36b, 2.15);
    this.keyLight.position.set(32, 34, -28);
    this.keyLight.castShadow = !this.isSoftwareGl && this.progress.settings.shadows;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x80aaff, 0.65);
    this.rimLight.position.set(-28, 18, 22);
    this.scene.add(this.rimLight);

    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);

    this.textures = createProceduralTextures(this.renderer);
    this.world = createScrollingWorld(this.textures);
    this.scene.add(this.world.group);

    this.cabin = new CarCabin(this.textures.glassRain);
    this.cabin.root.position.set(0, 1.32, 0);
    this.scene.add(this.cabin.root);

    this.runner = new InvisibleRunner(this.scene, this.textures.contactShadow);
    this.scene.add(this.runner.root);

    this.applyTheme(this.progress.settings.theme);
    this.world.setModeVisibility(true, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.callbacks.onProgressChange(this.progress);
    this.callbacks.onPhaseChange(this.phase);
    this.emitHud();

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public applyTheme(themeId: ThemeId): void {
    const t = THEMES[themeId];
    this.sky.mat.uniforms.topColor.value.setHex(t.skyTop);
    this.sky.mat.uniforms.midColor.value.setHex(t.skyMid);
    this.sky.mat.uniforms.horizonColor.value.setHex(t.skyHorizon);
    this.sky.mat.uniforms.glowColor.value.setHex(t.skyGlow);
    this.scene.background = new THREE.Color(t.fogColor);
    this.scene.fog = new THREE.FogExp2(t.fogColor, t.fogDensity);
    this.keyLight.color.setHex(t.keyLightColor);
    this.keyLight.intensity = t.keyLightIntensity;
    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.hemiLight.intensity = t.hemiIntensity;
    this.rimLight.color.setHex(t.rimColor);
    this.rimLight.intensity = t.rimIntensity;
    this.world.setLampColor(t.lampColor);
    this.sound.setRainAmbient(t.hasRain && this.phase !== 'intro_phone');
    if (this.progress.settings.theme !== themeId) {
      this.progress = {
        ...this.progress,
        settings: { ...this.progress.settings, theme: themeId },
      };
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
    }
    this.emitHud();
  }

  public advanceIntroPhase(): void {
    this.sound.unlock();
    if (this.phase === 'intro_phone') {
      this.phase = 'intro_window';
      this.introTimer = 0;
      this.sound.playPhoneDie();
      this.sound.setCarAmbient(true, 1.0);
      this.sound.setRainAmbient(THEMES[this.progress.settings.theme].hasRain);
      this.sound.startMusic();
      this.callbacks.onPhaseChange(this.phase);
    } else if (this.phase === 'intro_window') {
      this.phase = 'intro_powerline';
      this.introTimer = 0;
      this.callbacks.onPhaseChange(this.phase);
    } else if (this.phase === 'intro_powerline') {
      this.enterMenu();
    }
  }

  public skipIntro(): void {
    this.sound.unlock();
    this.sound.setCarAmbient(true, 0.85);
    this.sound.setRainAmbient(THEMES[this.progress.settings.theme].hasRain);
    this.sound.startMusic();
    this.enterMenu();
  }

  public replayIntro(): void {
    this.sound.unlock();
    this.phase = 'intro_phone';
    this.introTimer = 0;
    this.phoneDiePlayed = false;
    this.camViewBlend = 0;
    this.stage = 'side_powerlines';
    this.resetWorldAtmosphere();
    this.world.setModeVisibility(true, false);
    this.world.resetSideSegments(false);
    this.sound.setCarAmbient(false);
    this.sound.setWireGrind(false);
    this.sound.setTimeScale(1.0);
    this.callbacks.onPhaseChange(this.phase);
    this.emitHud();
  }

  public enterMenu(): void {
    this.phase = 'menu';
    this.slowMoToggled = false;
    this.slowMoHeld = false;
    this.timeScale = 1.0;
    this.sound.setTimeScale(1.0);
    this.sound.setWireGrind(false);
    this.stage = 'side_powerlines';
    this.camViewBlend = 0;
    this.resetWorldAtmosphere();
    this.world.setModeVisibility(true, false);
    this.rX = 0.4;
    this.rZ = SIDE_LANE_Z;
    this.rY = 4.45;
    this.callbacks.onPhaseChange(this.phase);
    this.emitHud();
  }

  private resetWorldAtmosphere(): void {
    this.backdropMode = 'city';
    this.tunnelPhase = null;
    this.tunnelTimer = 0;
    this.chargerConnected = false;
    this.sideGraceTimer = 0;
    this.sound.setTunnelMuffle(false);
    this.world.setBackdropMode('city');
    this.world.setTunnelActive(false);
  }

  public startFromCountrysideCheckpoint(): void {
    this.sound.unlock();
    this.startRun('story');
    this.switchToCountrysideBackdrop();
    this.stage = 'side_countryside';
    this.stageStartDistance = 0;
    this.distance = 0;
    this.snapRunnerToSideGround(0.4);
    this.sideGraceTimer = 2.8;
    this.coyoteTimer = 0.35;
    this.baseSpeed = 16.5;
    this.showNotification('Countryside Checkpoint', 'Back on the quiet wire');
    this.emitHud();
  }

  public switchDaydreamArea(area: DaydreamArea): void {
    if (this.phase !== 'playing' || this.mode !== 'daydream') return;
    this.sound.unlock();
    this.sound.setTunnelMuffle(false);
    this.world.setTunnelActive(false);
    this.tunnelPhase = null;
    this.tunnelTimer = 0;
    this.sound.playStageShift();

    if (area === 'highway') {
      this.backdropMode = 'city';
      this.world.setBackdropMode('city');
      this.world.resetHighway();
      this.world.setModeVisibility(false, true);
      this.stage = 'front_highway';
      this.camViewBlend = 1.0;
      this.highwayLane = 0;
      this.rX = 10.5;
      this.rZ = 0.0;
      this.rY = 1.58;
      this.vY = 0;
      this.grounded = true;
      this.hasDoubleJump = true;
      this.highwayGraceTimer = 2.8;
      this.coyoteTimer = 0.35;
    } else if (area === 'countryside') {
      this.switchToCountrysideBackdrop();
      this.stage = 'side_countryside';
      this.camViewBlend = 0;
      this.snapRunnerToSideGround(0.4);
      this.sideGraceTimer = 2.8;
      this.coyoteTimer = 0.35;
    } else {
      this.backdropMode = 'city';
      this.world.setBackdropMode('city');
      this.world.resetSideSegments(false);
      this.world.setModeVisibility(true, false);
      this.stage = 'side_powerlines';
      this.camViewBlend = 0;
      this.snapRunnerToSideGround(0.2);
      this.sideGraceTimer = 2.8;
      this.coyoteTimer = 0.35;
    }
    this.runner.resetScarfAt(new THREE.Vector3(this.rX, this.rY, this.rZ));
    this.emitHud();
  }

  private snapRunnerToSideGround(x: number): void {
    const surf = this.world.sampleSideSurfaceAt(x);
    this.rX = x;
    this.rZ = SIDE_LANE_Z;
    this.rY = surf ? surf.y : 4.45;
    this.shadowY = this.rY;
    this.vY = 0;
    this.grounded = true;
    this.hasDoubleJump = true;
    this.currentSurface = surf ? surf.segment.surfaceType : 'wire';
  }

  public advanceTunnelPhase(): void {
    if (this.phase !== 'playing' || this.stage !== 'tunnel_charger') return;
    this.sound.unlock();
    if (this.tunnelPhase === 'entering') {
      this.tunnelTimer = 2.2;
      this.tunnelPhase = 'phone';
    } else if (this.tunnelPhase === 'phone') {
      this.tunnelTimer = 5.0;
      this.tunnelPhase = 'plugged';
      this.chargerConnected = true;
      this.sound.playCollectible();
    } else if (this.tunnelPhase === 'plugged') {
      this.tunnelTimer = 7.6;
      this.tunnelPhase = 'lookup';
      this.switchToCountrysideBackdrop();
    } else if (this.tunnelPhase === 'lookup') {
      this.finishTunnelCutscene();
    }
    this.emitHud();
  }

  public startRun(mode: GameMode): void {
    this.sound.unlock();
    this.sound.startMusic();
    this.sound.setCarAmbient(true, 1.0);
    this.sound.setRainAmbient(THEMES[this.progress.settings.theme].hasRain);
    this.mode = mode;
    this.phase = 'playing';
    this.distance = 0;
    this.stageStartDistance = 0;
    this.echoesRun = 0;
    this.runVaults = 0;
    this.runWireGrinds = 0;
    this.runCarHops = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.runBestCombo = 0;
    this.lastWireId = -1;
    this.lastCarId = -1;
    this.lastObstacleId = '';
    this.focusEnergy = 1.0;
    this.slowMoHeld = false;
    this.slowMoToggled = false;
    this.timeScale = 1.0;
    this.sound.setTimeScale(1.0);
    this.roofImpact = 0;
    this.camShake = 0;

    this.resetWorldAtmosphere();
    this.world.resetSideSegments(false);
    this.world.resetHighway();

    if (mode === 'highway_start') {
      // Jump straight into the Car-Roof Hop and Front Windshield Stage 2
      this.stage = 'transition_to_front';
      this.transitionTimer = 0;
      this.roofThudPlayed = false;
      this.camViewBlend = 0;
      this.world.setModeVisibility(true, true);
      this.rX = -1.5;
      this.rY = 4.6;
      this.rZ = SIDE_LANE_Z;
      this.highwayLane = 0;
      this.showNotification('Stage 2: Highway Leap', 'Hold on, he is jumping onto the roof!');
    } else {
      this.stage = 'side_powerlines';
      this.camViewBlend = 0;
      this.world.setModeVisibility(true, false);
      this.rX = 0.0;
      this.rY = 4.6;
      this.rZ = SIDE_LANE_Z;
      this.vY = 0;
      this.grounded = true;
      this.hasDoubleJump = true;
      this.baseSpeed = mode === 'daydream' ? 12.8 : 14.8;
      this.showNotification(
        mode === 'daydream' ? 'Daydream Cruise' : mode === 'side_endless' ? 'Endless Power Lines' : 'Stage 1: Side Window',
        'Hold Shift or F to slow down your vision'
      );
    }

    this.runner.resetScarfAt(new THREE.Vector3(this.rX, this.rY, this.rZ));
    this.callbacks.onPhaseChange(this.phase);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.setWireGrind(false);
      this.sound.setTimeScale(1.0);
      this.callbacks.onPhaseChange(this.phase);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.callbacks.onPhaseChange(this.phase);
      this.emitHud();
    }
  }

  public toggleSlowMo(): void {
    if (this.phase !== 'playing') return;
    this.slowMoToggled = !this.slowMoToggled;
  }

  public triggerMobileJump(): void {
    this.sound.unlock();
    if (this.phase === 'playing') this.jumpBufferTimer = 0.16;
  }

  public triggerMobileSlide(): void {
    this.sound.unlock();
    if (this.phase === 'playing') this.startSlideOrFastFall();
  }

  public shiftHighwayLane(dir: -1 | 1): void {
    if (this.phase !== 'playing' || this.stage !== 'front_highway') return;
    const next = THREE.MathUtils.clamp(this.highwayLane + dir, -1, 1) as -1 | 0 | 1;
    if (next !== this.highwayLane) {
      this.highwayLane = next;
      this.laneShiftTimer = 0.22;
      this.vY = Math.max(this.vY, 4.2);
      this.sound.playJump(false);
      this.runner.spawnBurst(this.runner.root.position, 'dust', 4);
      this.bumpCombo();
    }
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    if (partial.theme) {
      this.applyTheme(partial.theme);
    }
    this.progress = {
      ...this.progress,
      settings: {
        ...this.progress.settings,
        ...partial,
      },
    };
    this.sound.setVolumes(this.progress.settings.musicVolume, this.progress.settings.sfxVolume);
    const sh = !this.isSoftwareGl && this.progress.settings.shadows;
    this.renderer.shadowMap.enabled = sh;
    this.keyLight.castShadow = sh;
    saveProgress(this.progress);
    this.callbacks.onProgressChange(this.progress);
  }

  public resetAllProgress(): void {
    this.progress = clearProgress();
    this.applyTheme(this.progress.settings.theme);
    this.callbacks.onProgressChange(this.progress);
    this.showNotification('Progress Reset', 'Records cleared');
  }

  private showNotification(title: string, detail?: string): void {
    this.notification = { title, detail, id: this.notifCounter++ };
    this.notificationTimer = 2.8;
  }

  private bumpCombo(): void {
    this.comboCount += 1;
    this.comboTimer = 3.8;
    if (this.comboCount > this.runBestCombo) this.runBestCombo = this.comboCount;
    this.focusEnergy = Math.min(1.0, this.focusEnergy + 0.08);
  }

  private startSlideOrFastFall(): void {
    if (this.grounded) {
      this.slideTimer = 0.62;
      this.sound.playSlide();
      this.runner.spawnBurst(this.runner.root.position, 'dust', 5);
    } else {
      // Snappy fast-fall straight down onto wires/cars!
      this.vY = Math.min(this.vY, -18.5);
      this.slideTimer = 0.35;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
  }

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.sound.unlock();

    if (this.phase === 'intro_phone' || this.phase === 'intro_window' || this.phase === 'intro_powerline') {
      if (code === 'Space' || code === 'Enter') this.advanceIntroPhase();
      else if (code === 'Escape') this.skipIntro();
      return;
    }

    if (this.stage === 'tunnel_charger' && this.phase === 'playing') {
      if (code === 'Space' || code === 'Enter') {
        this.advanceTunnelPhase();
        return;
      }
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
      return;
    }

    if (code === 'KeyR' && this.phase === 'playing') {
      this.startRun(this.mode);
      return;
    }

    if (!this.keys.has(code) && this.phase === 'playing') {
      if (this.mode === 'daydream') {
        if (code === 'Digit1') this.switchDaydreamArea('powerlines');
        if (code === 'Digit2') this.switchDaydreamArea('highway');
        if (code === 'Digit3') this.switchDaydreamArea('countryside');
      }
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this.jumpBufferTimer = 0.16;
      }
      if (code === 'KeyS' || code === 'KeyC' || code === 'ArrowDown' || code === 'ControlLeft') {
        this.startSlideOrFastFall();
      }
      if (this.stage === 'front_highway') {
        if (code === 'KeyA' || code === 'ArrowLeft') this.shiftHighwayLane(-1);
        if (code === 'KeyD' || code === 'ArrowRight') this.shiftHighwayLane(1);
      }
      if (code === 'KeyF' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.slowMoHeld = true;
      }
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.slowMoHeld = false;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (e.button === 2) {
      this.touchRightDown = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.touchRightDown = false;
    }
  };

  private onGamepadConnected = (): void => {
    this.gamepadConnected = true;
  };

  private onGamepadDisconnected = (): void => {
    this.gamepadConnected = false;
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.frameId = requestAnimationFrame(this.tick);
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick = (now: number): void => {
    if (this.disposed) return;
    const realDt = Math.min(Math.max((now - this.lastTimestamp) / 1000, 0.001), 0.05);
    this.lastTimestamp = now;
    this.realElapsed += realDt;

    if (this.notificationTimer > 0) {
      this.notificationTimer -= realDt;
      if (this.notificationTimer <= 0) this.notification = null;
    }

    this.pollGamepad();

    // Update Slow-Mo Vision energy & dreamy timeScale!
    const wantsSlowMo =
      this.phase === 'playing' &&
      (this.slowMoHeld || this.slowMoToggled || this.touchRightDown) &&
      (this.mode === 'daydream' || this.focusEnergy > 0.02);

    if (wantsSlowMo) {
      if (this.mode !== 'daydream') {
        this.focusEnergy = Math.max(0, this.focusEnergy - realDt * 0.24);
        if (this.focusEnergy <= 0) this.slowMoToggled = false;
      }
    } else {
      this.focusEnergy = Math.min(1, this.focusEnergy + realDt * 0.17);
    }

    if (wantsSlowMo !== this.wasSlowMo && this.phase === 'playing') {
      this.sound.playSlowMoToggle(wantsSlowMo);
      this.runner.setSlowMoGlow(wantsSlowMo);
      this.wasSlowMo = wantsSlowMo;
    }
    const targetScale = wantsSlowMo ? 0.32 : 1.0;
    this.timeScale = THREE.MathUtils.damp(this.timeScale, targetScale, 9.5, realDt);
    this.sound.setTimeScale(this.timeScale);

    const simDt = realDt * this.timeScale;
    this.roofImpact = Math.max(0, this.roofImpact - realDt * 2.2);
    this.camShake = Math.max(0, this.camShake - realDt * 2.8);

    // Subtle moving car suspension bob
    const theme = THEMES[this.progress.settings.theme];
    const bump =
      Math.sin(this.realElapsed * 13.5) * 0.015 +
      Math.sin(this.realElapsed * 5.8) * 0.01 +
      Math.sin(this.realElapsed * 42) * this.camShake * 0.08;
    this.cabin.root.position.y = 1.32 + bump - this.roofImpact * 0.12;
    this.cabin.update(
      this.realElapsed,
      theme.hasRain,
      this.roofImpact,
      theme.lampColor,
      this.chargerConnected,
      this.stage === 'tunnel_charger' && this.tunnelPhase !== 'lookup'
    );

    if (
      this.phase === 'intro_phone' ||
      this.phase === 'intro_window' ||
      this.phase === 'intro_powerline'
    ) {
      this.updateIntro(realDt);
    } else if (this.phase === 'menu') {
      this.updateMenuShowcase(realDt);
    } else if (this.phase === 'playing') {
      this.updateGameplay(simDt, realDt);
    }

    this.updateCabinCamera(realDt, bump);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += realDt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  private pollGamepad(): void {
    const pad = (navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    this.gamepadConnected = Boolean(pad);
    if (!pad) return;
    const btn = (i: number) => Boolean(pad.buttons[i]?.pressed);
    const justPressed = (i: number) => btn(i) && !this.prevGpButtons[i];

    if (this.phase === 'playing') {
      if (justPressed(0)) this.jumpBufferTimer = 0.16;
      if (justPressed(1)) this.startSlideOrFastFall();
      if (this.stage === 'front_highway') {
        if (justPressed(14)) this.shiftHighwayLane(-1);
        if (justPressed(15)) this.shiftHighwayLane(1);
      }
      if (justPressed(9)) this.togglePause();
      this.slowMoHeld = btn(4) || btn(6) || btn(7) || this.keys.has('ShiftLeft') || this.keys.has('KeyF');
    } else if (this.phase === 'paused' && justPressed(9)) {
      this.togglePause();
    } else if (
      (this.phase === 'intro_phone' || this.phase === 'intro_window' || this.phase === 'intro_powerline') &&
      justPressed(0)
    ) {
      this.advanceIntroPhase();
    }
    this.prevGpButtons = pad.buttons.map((b) => b.pressed);
  }

  private updateIntro(dt: number): void {
    this.introTimer += dt;
    this.world.setModeVisibility(true, false);
    this.world.updateSide(14.5 * dt, this.realElapsed, false);
    this.camViewBlend = 0;

    if (this.phase === 'intro_phone') {
      this.runner.root.position.set(-22, 4.4, SIDE_LANE_Z);
      this.runner.update(dt, this.realElapsed, 'idle', 0, 0, 4.4, 0, _windTrail.set(-1, 0, 0));
      if (this.introTimer > 2.35 && !this.phoneDiePlayed) {
        this.phoneDiePlayed = true;
        this.sound.playPhoneDie();
      }
      if (this.introTimer > 3.5) {
        this.phase = 'intro_window';
        this.introTimer = 0;
        this.sound.setCarAmbient(true, 1.0);
        this.sound.setRainAmbient(THEMES[this.progress.settings.theme].hasRain);
        this.sound.startMusic();
        this.callbacks.onPhaseChange(this.phase);
      }
    } else if (this.phase === 'intro_window') {
      this.runner.root.position.set(-18, 4.4, SIDE_LANE_Z);
      this.runner.update(dt, this.realElapsed, 'sprint', 15, 0, 4.4, 0, _windTrail.set(-1, 0, 0));
      if (this.introTimer > 2.4) {
        this.phase = 'intro_powerline';
        this.introTimer = 0;
        this.callbacks.onPhaseChange(this.phase);
      }
    } else if (this.phase === 'intro_powerline') {
      const t = THREE.MathUtils.clamp(this.introTimer / 3.8, 0, 1);
      const rx = THREE.MathUtils.lerp(-14, 0.2, THREE.MathUtils.smoothstep(t, 0, 0.85));
      const surf = this.world.sampleSideSurfaceAt(rx);
      const ry = surf ? surf.y : 4.2 + Math.sin(t * Math.PI) * 0.8;
      this.runner.root.position.set(rx, ry, SIDE_LANE_Z);
      this.runner.root.rotation.set(0, Math.PI / 2, 0);
      this.runner.update(dt, this.realElapsed, surf?.segment.surfaceType === 'wire' ? 'wire_grind' : 'sprint', 15.5, 0, ry, 0, _windTrail.set(-1, 0, 0));
      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0 && surf?.segment.surfaceType === 'wire') {
        this.sparkTimer = 0.08;
        this.runner.spawnBurst(this.runner.root.position, 'spark', 2);
      }
      if (this.introTimer > 4.0) {
        this.enterMenu();
      }
    }
  }

  private updateMenuShowcase(dt: number): void {
    this.world.setModeVisibility(true, false);
    this.world.updateSide(13.5 * dt, this.realElapsed, false);
    const rx = 0.5 + Math.sin(this.realElapsed * 0.7) * 0.8;
    const surf = this.world.sampleSideSurfaceAt(rx);
    const ry = surf ? surf.y : 4.2;
    this.runner.root.position.set(rx, ry, SIDE_LANE_Z);
    this.runner.root.rotation.set(0, Math.PI / 2, 0);
    const act: ParkourAction = surf?.segment.surfaceType === 'wire' ? 'wire_grind' : 'sprint';
    this.runner.update(dt, this.realElapsed, act, 14, 0, ry, 0, _windTrail.set(-1, 0, 0));
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0 && act === 'wire_grind') {
      this.sparkTimer = 0.14;
      this.runner.spawnBurst(this.runner.root.position, 'spark', 1);
    }
  }

  private updateGameplay(simDt: number, realDt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= realDt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    if (this.stage === 'transition_to_front') {
      this.updateTransitionToFront(simDt, realDt);
      return;
    }
    if (this.stage === 'transition_to_side') {
      this.updateTransitionToSide(simDt, realDt);
      return;
    }

    if (this.stage === 'tunnel_charger') {
      this.updateTunnelCharger(simDt, realDt);
      return;
    }

    if (this.stage === 'side_powerlines' || this.stage === 'side_return' || this.stage === 'side_countryside') {
      this.stepSideRunner(simDt);
    } else if (this.stage === 'front_highway') {
      this.stepFrontHighway(simDt);
    }
  }

  private stepSideRunner(simDt: number): void {
    const isReturn = this.stage === 'side_return' || this.stage === 'side_countryside';
    const stageSpeed = isReturn ? 18.0 : this.baseSpeed + Math.min(3.5, (this.distance - this.stageStartDistance) * 0.01);
    const scrollDx = stageSpeed * simDt;
    this.distance += scrollDx;
    this.world.updateSide(scrollDx, this.realElapsed, isReturn);

    // Subtle horizontal drift across the window view (A/D)
    const leanRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const leanLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const targetX = leanRight ? 3.2 : leanLeft ? -2.8 : 0.2;
    this.rX = THREE.MathUtils.damp(this.rX, targetX, 5.5, simDt);
    this.rZ = SIDE_LANE_Z;

    if (this.slideTimer > 0) this.slideTimer -= simDt;
    if (this.vaultTimer > 0) this.vaultTimer -= simDt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= simDt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= simDt;
    if (this.sideGraceTimer > 0) this.sideGraceTimer -= simDt;

    const jumpHeld = this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');

    // Variable jump height + Double jump flip!
    if (this.jumpBufferTimer > 0) {
      if (this.grounded || this.coyoteTimer > 0) {
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.grounded = false;
        this.slideTimer = 0;
        this.vY = 12.6;
        this.sound.playJump(false);
        this.runner.spawnBurst(this.runner.root.position, 'dust', 5);
        this.action = 'jump';
      } else if (this.hasDoubleJump) {
        this.jumpBufferTimer = 0;
        this.hasDoubleJump = false;
        this.vY = 11.4;
        this.sound.playJump(true);
        this.runner.spawnBurst(this.runner.root.position, 'ring', 1);
        this.action = 'double_jump';
      }
    }

    // Apply gravity (lighter if jump held ascending for great game-feel!)
    const gravMult = this.vY > 0 && jumpHeld ? 0.82 : 1.08;
    this.vY -= GRAVITY * gravMult * simDt;
    const prevGrounded = this.grounded;
    const prevY = this.rY;
    this.rY += this.vY * simDt;

    // Collide with scrolling side segments (power lines, roofs, fences!)
    const surf = this.world.sampleSideSurfaceAt(this.rX);
    this.grounded = false;
    this.shadowY = surf && this.rY >= surf.y - 0.5 ? surf.y : 0.12;

    if (surf && this.vY <= 0 && prevY >= surf.y - 0.72 && this.rY <= surf.y + 0.18) {
      this.rY = surf.y;
      this.vY = 0;
      this.grounded = true;
      this.currentSurface = surf.segment.surfaceType;
      if (!prevGrounded) {
        this.hasDoubleJump = true;
        this.runner.triggerLandingSquash();
        this.sound.playLand(this.currentSurface, 10);
        this.runner.spawnBurst(
          new THREE.Vector3(this.rX, this.rY, this.rZ),
          this.currentSurface === 'wire' ? 'spark' : 'dust',
          6
        );
      }
      if (this.currentSurface === 'wire' && surf.segment.id !== this.lastWireId) {
        this.lastWireId = surf.segment.id;
        this.runWireGrinds++;
        this.progress.totalWireGrinds++;
        this.bumpCombo();
      }
    }

    // Check Obstacles (Vault AC units, Slide under billboards!)
    if (surf?.segment.obstacle && this.grounded) {
      const obs = surf.segment.obstacle;
      const obsWorldX = surf.segment.xStart + obs.xOffset;
      const obsKey = `${surf.segment.id}_${obs.kind}`;
      if (Math.abs(this.rX - obsWorldX) < obs.width * 0.55) {
        if (obs.kind === 'vault') {
          // Auto-vault cleanly over AC units with style boost!
          if (this.lastObstacleId !== obsKey) {
            this.lastObstacleId = obsKey;
            this.vaultTimer = 0.34;
            this.vY = 7.4;
            this.grounded = false;
            this.runVaults++;
            this.progress.totalVaults++;
            this.sound.playVault();
            this.runner.spawnBurst(this.runner.root.position, 'dust', 5);
            this.bumpCombo();
          }
        } else if (obs.kind === 'slide' && this.slideTimer <= 0) {
          // Bonked the overhead billboard!
          if (this.lastObstacleId !== obsKey) {
            this.lastObstacleId = obsKey;
            this.slideTimer = 0.35;
            this.comboCount = 0;
            this.camShake = 0.45;
            this.sound.playLand('metal', 14);
            this.showNotification('Slide Under!', 'Press S / C / Down under signs');
          }
        }
      }
    }

    // Check Golden Memory Echoes
    for (const seg of this.world.sideSegments) {
      if (seg.echo && !seg.echo.collected) {
        const ex = seg.xStart + seg.echo.xOffset;
        const ey = seg.echo.y;
        if (Math.hypot(this.rX - ex, this.rY + 0.9 - ey) < 1.55) {
          seg.echo.collected = true;
          seg.echo.mesh.visible = false;
          this.echoesRun++;
          this.progress.totalEchoes++;
          this.focusEnergy = Math.min(1.0, this.focusEnergy + 0.28);
          this.sound.playCollectible();
          this.runner.spawnBurst(new THREE.Vector3(ex, ey, SIDE_LANE_Z), 'spark', 10);
          this.bumpCombo();
        }
      }
    }

    if (prevGrounded && !this.grounded && this.vY <= 0) {
      this.coyoteTimer = 0.14;
    }

    if (this.rY <= 0.15) {
      if (this.mode === 'daydream' || this.sideGraceTimer > 0) {
        this.rY = 0.25;
        this.vY = 14.8;
        this.hasDoubleJump = true;
        this.coyoteTimer = 0.28;
        this.sound.playJump(true);
        this.runner.spawnBurst(new THREE.Vector3(this.rX, 0.2, this.rZ), 'ring', 1);
      } else {
        this.finishRun();
        return;
      }
    }

    // Action selection driven by exact physics state
    this.sound.setWireGrind(this.grounded && this.currentSurface === 'wire', 0.72);
    if (this.vaultTimer > 0) this.action = 'vault';
    else if (this.slideTimer > 0 && this.grounded) this.action = 'slide';
    else if (this.grounded) {
      this.action = this.currentSurface === 'wire' ? 'wire_grind' : 'sprint';
      this.footstepTimer -= simDt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = this.currentSurface === 'wire' ? 0.22 : 0.24;
        this.sound.playFootstep(this.currentSurface, 0.7);
      }
      if (this.currentSurface === 'wire') {
        this.sparkTimer -= simDt;
        if (this.sparkTimer <= 0) {
          this.sparkTimer = 0.085;
          this.runner.spawnBurst(new THREE.Vector3(this.rX, this.rY, this.rZ), 'spark', 2);
        }
      }
    } else if (this.action !== 'double_jump') {
      this.action = this.vY > 0 ? 'jump' : 'fall';
    }

    this.runner.root.position.set(this.rX, this.rY, this.rZ);
    this.runner.root.rotation.set(0, Math.PI / 2, 0);
    this.runner.update(
      simDt,
      this.realElapsed,
      this.action,
      stageSpeed,
      0,
      this.shadowY,
      Math.max(0, this.rY - this.shadowY),
      _windTrail.set(-1, 0, 0)
    );

    if (
      this.mode === 'side_endless' &&
      this.distance - this.stageStartDistance >= 260
    ) {
      this.stageStartDistance = this.distance;
      const nextMode: BackdropMode = this.backdropMode === 'city' ? 'countryside' : 'city';
      this.backdropMode = nextMode;
      this.world.setBackdropMode(nextMode);
      this.world.resetSideSegments(nextMode === 'countryside');
      this.snapRunnerToSideGround(this.rX);
      this.sideGraceTimer = 2.6;
      this.coyoteTimer = 0.3;
      this.sound.playStageShift();
      this.showNotification(
        nextMode === 'countryside' ? 'Countryside Line' : 'Back in the City',
        nextMode === 'countryside' ? 'Rolling hills ahead' : 'Neon skyline returns'
      );
    }

    if (
      this.mode === 'story' &&
      this.distance - this.stageStartDistance >= STAGE_LENGTH_METERS
    ) {
      if (this.stage === 'side_powerlines') {
        this.stage = 'transition_to_front';
        this.transitionTimer = 0;
        this.roofThudPlayed = false;
        this.sound.setWireGrind(false);
        this.sound.playStageShift();
        this.world.resetHighway();
        this.world.setModeVisibility(true, true);
        this.showNotification('Roof Hop!', 'He is leaping onto your car roof');
      } else if (this.stage === 'side_return') {
        this.stage = 'tunnel_charger';
        this.tunnelTimer = 0;
        this.tunnelPhase = 'entering';
        this.chargerConnected = false;
        this.slowMoHeld = false;
        this.slowMoToggled = false;
        this.timeScale = 1.0;
        this.sound.setTimeScale(1.0);
        this.sound.setTunnelMuffle(true);
        this.sound.setWireGrind(false);
        this.sound.playStageShift();
        this.world.setModeVisibility(false, false);
        this.world.setTunnelActive(true);
      }
    }
  }

  private switchToCountrysideBackdrop(): void {
    this.backdropMode = 'countryside';
    this.world.setBackdropMode('countryside');
    this.world.setTunnelActive(false);
    this.sound.setTunnelMuffle(false);
    this.world.resetSideSegments(true);
    this.world.setModeVisibility(true, false);
  }

  private finishTunnelCutscene(): void {
    this.switchToCountrysideBackdrop();
    this.stage = 'side_countryside';
    this.stageStartDistance = this.distance;
    this.tunnelPhase = null;
    this.tunnelTimer = 0;
    this.camViewBlend = 0;
    this.snapRunnerToSideGround(0.4);
    this.sideGraceTimer = 3.0;
    this.coyoteTimer = 0.35;
    this.progress.reachedCountryside = true;
    saveProgress(this.progress);
    this.callbacks.onProgressChange(this.progress);
    this.runner.resetScarfAt(new THREE.Vector3(this.rX, this.rY, this.rZ));
    this.showNotification('Countryside Line', 'Fresh charge. Still running.');
  }

  private updateTunnelCharger(simDt: number, realDt: number): void {
    this.tunnelTimer += realDt;
    const scrollDx = 15.5 * simDt;
    this.world.updateTunnel(scrollDx);

    if (this.tunnelTimer < 2.2) {
      this.tunnelPhase = 'entering';
      this.runner.root.position.set(-28, 4.4, SIDE_LANE_Z);
      this.camViewBlend = THREE.MathUtils.damp(this.camViewBlend, 0.35, 3.2, realDt);
    } else if (this.tunnelTimer < 5.0) {
      this.tunnelPhase = 'phone';
      this.runner.root.position.set(-28, 4.4, SIDE_LANE_Z);
      this.camViewBlend = THREE.MathUtils.damp(this.camViewBlend, 0.2, 4.0, realDt);
    } else if (this.tunnelTimer < 7.6) {
      if (!this.chargerConnected) {
        this.chargerConnected = true;
        this.sound.playCollectible();
      }
      this.tunnelPhase = 'plugged';
      this.runner.root.position.set(-28, 4.4, SIDE_LANE_Z);
    } else if (this.tunnelTimer < 9.6) {
      if (this.tunnelPhase !== 'lookup') {
        this.tunnelPhase = 'lookup';
        this.switchToCountrysideBackdrop();
      }
      this.world.updateSide(15.0 * simDt, this.realElapsed, true);
      this.camViewBlend = THREE.MathUtils.damp(this.camViewBlend, 0.0, 4.2, realDt);
      const surf = this.world.sampleSideSurfaceAt(0.4);
      const ry = surf ? surf.y : 4.45;
      this.runner.root.position.set(0.4, ry, SIDE_LANE_Z);
      this.runner.root.rotation.set(0, Math.PI / 2, 0);
      this.runner.update(simDt, this.realElapsed, 'sprint', 15, 0, ry, 0, _windTrail.set(-1, 0, 0));
    } else {
      this.finishTunnelCutscene();
    }
  }

  /**
   * Unforgettable transition: Runner launches off the side power line,
   * STOMPS squarely onto YOUR car roof with camera shake & dust,
   * then leaps forward over the windshield hood as camera turns to face the highway!
   */
  private updateTransitionToFront(simDt: number, realDt: number): void {
    this.transitionTimer += realDt;
    const t = THREE.MathUtils.clamp(this.transitionTimer / 3.4, 0, 1);
    this.world.updateSide(15.5 * simDt, this.realElapsed, false);
    this.world.updateHighway(15.5 * simDt, this.realElapsed);

    if (t < 0.34) {
      // Phase A: High arc leaping from power line onto your car roof!
      const lt = t / 0.34;
      this.rX = THREE.MathUtils.lerp(0.2, 0.2, lt);
      this.rZ = THREE.MathUtils.lerp(SIDE_LANE_Z, 0.0, lt);
      this.rY = THREE.MathUtils.lerp(4.4, 2.55, lt) + Math.sin(lt * Math.PI) * 1.9;
      this.action = 'double_jump';
      this.runner.root.rotation.set(0, Math.PI * 0.9, 0);
    } else if (t < 0.56) {
      // Phase B: Heavy landing right ON YOUR ROOF! Cabin shakes & thuds!
      if (!this.roofThudPlayed) {
        this.roofThudPlayed = true;
        this.roofImpact = 1.0;
        this.camShake = 0.85;
        this.sound.playRoofThud();
        this.runner.spawnBurst(new THREE.Vector3(0.2, 2.5, -0.8), 'dust', 10);
        this.runner.spawnBurst(new THREE.Vector3(0.2, 2.5, 0.0), 'spark', 8);
      }
      this.rX = THREE.MathUtils.lerp(0.2, 1.4, (t - 0.34) / 0.22);
      this.rZ = 0.0;
      this.rY = 2.6;
      this.action = 'roof_stomp';
      this.runner.root.rotation.set(0, Math.PI / 2, 0);
    } else {
      // Phase C: Camera smoothly turns 90° to FRONT WINDSHIELD as he bounds off the hood onto traffic!
      const lt = (t - 0.56) / 0.44;
      this.camViewBlend = THREE.MathUtils.smoothstep(lt, 0.0, 0.9);
      this.rX = THREE.MathUtils.lerp(1.4, 10.5, lt);
      this.rZ = 0.0;
      this.rY = THREE.MathUtils.lerp(2.6, 1.56, lt) + Math.sin(lt * Math.PI) * 2.1;
      this.action = 'car_hop';
      this.runner.root.rotation.set(0, Math.PI / 2, 0);
    }

    this.runner.root.position.set(this.rX, this.rY, this.rZ);
    this.runner.update(simDt, this.realElapsed, this.action, 17, 0, this.rY, 0, _windTrail.set(-1, 0, 0));

    if (t >= 1.0) {
      this.stage = 'front_highway';
      this.stageStartDistance = this.distance;
      this.camViewBlend = 1.0;
      this.highwayLane = 0;
      this.rX = 10.5;
      this.rZ = 0.0;
      this.rY = 1.58;
      this.vY = 0;
      this.grounded = true;
      this.hasDoubleJump = true;
      this.coyoteTimer = 0.3;
      this.highwayGraceTimer = 2.8;
      this.world.setModeVisibility(false, true);
      this.progress.reachedHighway = true;
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
      this.showNotification('Highway Rush', 'A / D to switch lanes · Space to jump cars');
    }
  }

  private stepFrontHighway(simDt: number): void {
    const hwSpeed = 16.5 + Math.min(4.0, (this.distance - this.stageStartDistance) * 0.01);
    const scrollDx = hwSpeed * simDt;
    this.distance += scrollDx;
    this.world.updateHighway(scrollDx, this.realElapsed);

    // Smooth lateral lane interpolation in front of the windshield
    const targetZ = HIGHWAY_LANE_ZS[this.highwayLane];
    const zDiff = targetZ - this.rZ;
    this.rZ = THREE.MathUtils.damp(this.rZ, targetZ, 12.5, simDt);
    this.rX = THREE.MathUtils.damp(this.rX, 11.2, 6, simDt);

    if (this.slideTimer > 0) this.slideTimer -= simDt;
    if (this.laneShiftTimer > 0) this.laneShiftTimer -= simDt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= simDt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= simDt;
    if (this.highwayGraceTimer > 0) this.highwayGraceTimer -= simDt;

    if (this.jumpBufferTimer > 0) {
      if (this.grounded || this.coyoteTimer > 0) {
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.grounded = false;
        this.slideTimer = 0;
        this.vY = 12.2;
        this.sound.playJump(false);
        this.runner.spawnBurst(this.runner.root.position, 'spark', 5);
        this.action = 'car_hop';
      } else if (this.hasDoubleJump) {
        this.jumpBufferTimer = 0;
        this.hasDoubleJump = false;
        this.vY = 11.2;
        this.sound.playJump(true);
        this.runner.spawnBurst(this.runner.root.position, 'ring', 1);
        this.action = 'double_jump';
      }
    }

    this.vY -= GRAVITY * simDt;
    const prevGrounded = this.grounded;
    const prevY = this.rY;
    this.rY += this.vY * simDt;

    // Land on moving car roofs straight ahead!
    const carHit = this.world.getHighwaySurfaceAt(this.rX, this.rZ, prevY);
    this.grounded = false;
    this.shadowY = carHit ? carHit.y : 0.08;

    if (carHit && this.vY <= 0 && this.rY <= carHit.y + 0.22) {
      this.rY = carHit.y;
      this.vY = 0;
      this.grounded = true;
      this.currentSurface = 'car';
      if (!prevGrounded) {
        this.hasDoubleJump = true;
        this.runner.triggerLandingSquash();
        this.sound.playLand('car', 11);
        this.runner.spawnBurst(new THREE.Vector3(this.rX, this.rY, this.rZ), 'spark', 6);
        this.camShake = 0.22;
      }
      if (carHit.vehicle.id !== this.lastCarId) {
        this.lastCarId = carHit.vehicle.id;
        this.runCarHops++;
        this.progress.totalCarHops++;
        this.bumpCombo();
      }
    }

    // Highway overhead exit gantry sign duck check!
    for (const sign of this.world.highwaySigns) {
      if (Math.abs(this.rX - sign.x) < 1.1 && this.rY + (this.slideTimer > 0 ? 0.85 : 1.75) > sign.clearY) {
        if (this.lastObstacleId !== `sign_${sign.x.toFixed(0)}`) {
          this.lastObstacleId = `sign_${sign.x.toFixed(0)}`;
          this.camShake = 0.35;
          this.slideTimer = 0.4;
          this.comboCount = 0;
          this.sound.playLand('metal', 13);
        }
      }
    }

    // Collect Memory Echoes atop car roofs!
    for (const v of this.world.highwayVehicles) {
      if (v.echo && !v.echo.collected) {
        if (Math.hypot(this.rX - v.x, this.rZ - v.laneZ) < 1.9 && Math.abs(this.rY + 0.9 - v.echo.y) < 1.6) {
          v.echo.collected = true;
          v.echo.mesh.visible = false;
          this.echoesRun++;
          this.progress.totalEchoes++;
          this.focusEnergy = Math.min(1.0, this.focusEnergy + 0.28);
          this.sound.playCollectible();
          this.runner.spawnBurst(new THREE.Vector3(v.x, v.echo.y, v.laneZ), 'spark', 10);
          this.bumpCombo();
        }
      }
    }

    if (prevGrounded && !this.grounded && this.vY <= 0) {
      // Generous coyote time on moving highway cars so stepping off a bumper still feels responsive
      this.coyoteTimer = 0.3;
    }

    // Falling onto asphalt bounces safely in Daydream or during the opening grace window
    if (this.rY <= 0.12) {
      if (this.mode === 'daydream' || this.highwayGraceTimer > 0) {
        this.rY = 0.2;
        this.vY = 14.5;
        this.hasDoubleJump = true;
        this.coyoteTimer = 0.24;
        this.sound.playJump(true);
        this.runner.spawnBurst(new THREE.Vector3(this.rX, 0.2, this.rZ), 'ring', 1);
      } else {
        this.finishRun();
        return;
      }
    }

    if (this.slideTimer > 0 && this.grounded) this.action = 'slide';
    else if (this.laneShiftTimer > 0) this.action = 'lane_shift';
    else if (this.grounded) {
      this.action = 'sprint';
      this.footstepTimer -= simDt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.22;
        this.sound.playFootstep('car', 0.65);
      }
    } else if (this.action !== 'double_jump') {
      this.action = this.vY > 0 ? 'car_hop' : 'fall';
    }

    this.runner.root.position.set(this.rX, this.rY, this.rZ);
    this.runner.root.rotation.set(0, Math.PI / 2, 0);
    this.runner.update(
      simDt,
      this.realElapsed,
      this.action,
      hwSpeed,
      THREE.MathUtils.clamp(-zDiff * 0.45, -1, 1),
      this.shadowY,
      Math.max(0, this.rY - this.shadowY),
      _windTrail.set(-1, 0, 0)
    );

    // Shift back to SIDE WINDOW power lines after highway stretch!
    if (this.distance - this.stageStartDistance >= STAGE_LENGTH_METERS) {
      this.stage = 'transition_to_side';
      this.transitionTimer = 0;
      this.sound.playStageShift();
      this.world.resetSideSegments(true);
      this.world.setModeVisibility(true, true);
      this.showNotification('Back to the Power Lines', 'Shifting to side window view');
    }
  }

  /**
   * Shift back from Front Windshield Highway to Side Window Power Lines
   */
  private updateTransitionToSide(simDt: number, realDt: number): void {
    this.transitionTimer += realDt;
    const t = THREE.MathUtils.clamp(this.transitionTimer / 2.6, 0, 1);
    this.world.updateHighway(16.5 * simDt, this.realElapsed);
    this.world.updateSide(16.5 * simDt, this.realElapsed, true);

    this.camViewBlend = 1.0 - THREE.MathUtils.smoothstep(t, 0.1, 0.92);
    this.rX = THREE.MathUtils.lerp(11.2, 0.4, t);
    this.rZ = THREE.MathUtils.lerp(HIGHWAY_LANE_ZS[this.highwayLane], SIDE_LANE_Z, t);
    this.rY = THREE.MathUtils.lerp(2.0, 4.45, t) + Math.sin(t * Math.PI) * 2.4;
    this.action = 'double_jump';
    this.runner.root.position.set(this.rX, this.rY, this.rZ);
    this.runner.root.rotation.set(0, Math.PI * 0.25 + t * Math.PI * 0.25, 0);
    this.runner.update(simDt, this.realElapsed, this.action, 17, 0, this.rY, 0, _windTrail.set(-1, 0, 0));

    if (t >= 1.0) {
      this.stage = 'side_return';
      this.stageStartDistance = this.distance;
      this.camViewBlend = 0.0;
      this.rX = 0.4;
      this.rZ = SIDE_LANE_Z;
      this.rY = 4.6;
      this.vY = 0;
      this.grounded = true;
      this.hasDoubleJump = true;
      this.world.setModeVisibility(true, false);
      this.progress.reachedReturn = true;
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
      this.showNotification('Skyline Power Lines', 'Full speed. Stay on the wires.');
    }
  }

  private finishRun(): void {
    this.sound.setWireGrind(false);
    this.sound.setTimeScale(1.0);
    this.phase = 'run_over';

    const dist = Math.round(this.distance);
    let best = 0;
    let isNewBest = false;
    if (this.mode === 'story') {
      isNewBest = dist > this.progress.bestDistanceStory;
      if (isNewBest) this.progress.bestDistanceStory = dist;
      best = this.progress.bestDistanceStory;
    } else if (this.mode === 'highway_start') {
      isNewBest = dist > this.progress.bestDistanceHighway;
      if (isNewBest) this.progress.bestDistanceHighway = dist;
      best = this.progress.bestDistanceHighway;
    } else {
      isNewBest = dist > this.progress.bestDistanceEndless;
      if (isNewBest) this.progress.bestDistanceEndless = dist;
      best = this.progress.bestDistanceEndless;
    }
    if (this.runBestCombo > this.progress.bestCombo) {
      this.progress.bestCombo = this.runBestCombo;
    }
    saveProgress(this.progress);
    this.callbacks.onProgressChange(this.progress);
    this.callbacks.onPhaseChange(this.phase);
    this.callbacks.onRunComplete({
      mode: this.mode,
      distance: dist,
      isNewBest,
      bestDistance: best,
      echoes: this.echoesRun,
      vaults: this.runVaults,
      wireGrinds: this.runWireGrinds,
      carHops: this.runCarHops,
      bestCombo: this.runBestCombo,
      stageReached: this.getStageLabel(),
    });
  }

  private updateCabinCamera(realDt: number, bump: number): void {
    const b = this.camViewBlend;
    const phoneTilt =
      this.phase === 'intro_phone'
        ? 1.0
        : this.phase === 'intro_window'
        ? Math.max(0, 1 - this.introTimer / 1.8)
        : 0;
    const consoleTilt =
      this.stage === 'tunnel_charger' && (this.tunnelPhase === 'phone' || this.tunnelPhase === 'plugged')
        ? 1.0
        : 0;
    const upForwardTilt =
      this.stage === 'transition_to_front'
        ? Math.sin(THREE.MathUtils.clamp(this.transitionTimer / 3.4, 0, 1) * Math.PI)
        : 0;

    const camX = THREE.MathUtils.lerp(-0.22, 0.12, b) + upForwardTilt * 0.14;
    const camY = THREE.MathUtils.lerp(1.86, 1.84, b) + upForwardTilt * 0.08 + bump * 0.7 - this.roofImpact * 0.08;
    const camZ = THREE.MathUtils.lerp(0.18, 0.0, b);
    this.camera.position.set(camX, camY, camZ);

    const sideLookX = this.rX * 0.16 + 0.25;
    const sideLookY = THREE.MathUtils.lerp(2.72 + Math.max(0, this.rY - 2.5) * 0.3, 0.65, phoneTilt);
    const sideLookZ = THREE.MathUtils.lerp(-7.2, -1.8, phoneTilt);

    const frontLookX = 16.5;
    const frontLookY = 2.42 + upForwardTilt * 0.65 + Math.max(0, this.rY - 1.5) * 0.3;
    const frontLookZ = this.rZ * 0.35;

    let targetX = THREE.MathUtils.lerp(sideLookX, frontLookX, b);
    let targetY = THREE.MathUtils.lerp(sideLookY, frontLookY, b);
    let targetZ = THREE.MathUtils.lerp(sideLookZ, frontLookZ, b);

    if (consoleTilt > 0) {
      targetX = THREE.MathUtils.lerp(targetX, 1.25, consoleTilt);
      targetY = THREE.MathUtils.lerp(targetY, 0.78, consoleTilt);
      targetZ = THREE.MathUtils.lerp(targetZ, 0.0, consoleTilt);
    }

    _lookTarget.set(targetX, targetY, targetZ);
    this.camera.lookAt(_lookTarget);

    const slowZoom = (1.0 - this.timeScale) * (this.progress.settings.reducedMotion ? 0 : 7.0);
    const baseFov = THREE.MathUtils.lerp(62, 66, b);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov - slowZoom, 8, realDt);
    this.camera.updateProjectionMatrix();
  }

  private getStageLabel(): string {
    switch (this.stage) {
      case 'side_powerlines':
        return 'Side Window · Power Lines';
      case 'transition_to_front':
        return 'Roof Hop Transition';
      case 'front_highway':
        return 'Front Windshield · Highway';
      case 'transition_to_side':
        return 'Returning to Power Lines';
      case 'side_return':
        return 'Side Window · Skyline Return';
      case 'tunnel_charger':
        return 'Tunnel · Middle Console';
      case 'side_countryside':
        return 'Side Window · Countryside';
    }
  }

  private getContextHint(): string | null {
    if (!this.progress.settings.showHints || this.phase !== 'playing') return null;
    if (this.mode === 'daydream') {
      return '1 Lines · 2 Cars · 3 Country · Space jump · Shift slow-mo';
    }
    if (this.stage === 'front_highway') return 'A/D switch lanes · Space jump cars · Shift slow-mo';
    if (this.stage === 'side_powerlines' || this.stage === 'side_return' || this.stage === 'side_countryside') {
      return 'Space jump · S/C slide · Hold Shift/F for slow-mo vision';
    }
    return null;
  }

  private emitHud(): void {
    const stageDist = Math.max(0, this.distance - this.stageStartDistance);
    const stageProgress = THREE.MathUtils.clamp(stageDist / STAGE_LENGTH_METERS, 0, 1);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      stage: this.stage,
      stageLabel: this.getStageLabel(),
      action: this.action,
      speedMph: Math.round((this.stage === 'front_highway' ? 58 : 42) * this.timeScale),
      distance: Math.round(this.distance),
      stageProgress,
      focusEnergy: this.focusEnergy,
      slowMoActive: this.timeScale < 0.75,
      timeScale: this.timeScale,
      echoesRun: this.echoesRun,
      comboCount: this.comboCount,
      comboTimer: this.comboTimer,
      theme: this.progress.settings.theme,
      notification: this.notification,
      introProgress:
        this.phase === 'intro_phone'
          ? THREE.MathUtils.clamp(this.introTimer / 3.5, 0, 1)
          : this.phase === 'intro_window'
          ? THREE.MathUtils.clamp(this.introTimer / 2.4, 0, 1)
          : THREE.MathUtils.clamp(this.introTimer / 4.0, 0, 1),
      gamepadConnected: this.gamepadConnected,
      contextHint: this.getContextHint(),
      highwayLane: this.highwayLane,
      roofImpact: this.roofImpact,
      wipersActive: THEMES[this.progress.settings.theme].hasWipers,
      tunnelPhase: this.tunnelPhase,
      tunnelProgress:
        this.tunnelPhase === 'plugged'
          ? THREE.MathUtils.clamp((this.tunnelTimer - 5.0) / 2.6, 0, 1)
          : 0,
      backdropMode: this.backdropMode,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);

    this.sound.dispose();
    this.cabin.dispose();
    this.runner.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.sky.geo.dispose();
    this.sky.mat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
