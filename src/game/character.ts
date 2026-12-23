import * as THREE from 'three';
import type { ParkourAction } from './types';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
}

/**
 * Multi-joint Invisible Parkour Man:
 * - Articulated hips, spine/torso, shoulders/elbows/gloves, thighs/knees/shins/sneakers
 * - High-contrast translucent shimmer shell with contoured rim bands so pose reads clearly in side and front views
 * - Dynamic 9-segment fluttering dusk scarf
 * - Grounded contact shadow and landing ring directly on the surface below
 * - Expressive run cycle with knee drive, heel kick, shoulder twist, lean, and squash/stretch landings
 */
export class InvisibleRunner {
  public readonly root = new THREE.Group();
  public readonly shadowPlane: THREE.Mesh;
  public readonly landingRing: THREE.Mesh;

  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly leftUpperArm = new THREE.Group();
  private readonly leftForeArm = new THREE.Group();
  private readonly rightUpperArm = new THREE.Group();
  private readonly rightForeArm = new THREE.Group();
  private readonly leftThigh = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly rightThigh = new THREE.Group();
  private readonly rightShin = new THREE.Group();

  private readonly scarfSegments: THREE.Mesh[] = [];
  private readonly scarfWorldPositions: THREE.Vector3[] = [];
  private readonly refractionMat: THREE.MeshPhysicalMaterial;
  private readonly rimBandMat: THREE.MeshBasicMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;

  private stridePhase = 0;
  private flipAngle = 0;
  private landSquash = 0;
  private readonly particles: Particle[] = [];
  private readonly particleGroup = new THREE.Group();
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly dustMat: THREE.MeshBasicMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly _worldAnchor = new THREE.Vector3();
  private readonly _tmpVec = new THREE.Vector3();

  constructor(scene: THREE.Scene, shadowTexture: THREE.Texture) {
    this.root.add(this.pelvis);

    // Translucent refraction shell for the invisible silhouette
    this.refractionMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.36,
      roughness: 0.06,
      metalness: 0.14,
      clearcoat: 1.0,
      depthWrite: false,
    });
    // Crisp glowing air-contour rings so limb silhouette reads clearly at speed
    this.rimBandMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const sneakerWhite = new THREE.MeshStandardMaterial({
      color: 0xfaf7f0,
      roughness: 0.34,
      metalness: 0.05,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.25,
    });
    const gearDark = new THREE.MeshStandardMaterial({
      color: 0x161a26,
      roughness: 0.58,
      metalness: 0.2,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.26,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    this.disposables.push(
      this.refractionMat,
      this.rimBandMat,
      sneakerWhite,
      this.accentMat,
      gearDark,
      scarfMat
    );

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };

    // Pelvis / Hips root (0.94m off ground)
    this.pelvis.position.set(0, 0.94, 0);
    const hipCore = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.155, 0.14, 4, 10)), this.refractionMat);
    hipCore.rotation.z = Math.PI / 2;
    this.pelvis.add(hipCore);
    const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.075, 0.22)), gearDark);
    belt.position.y = 0.03;
    this.pelvis.add(belt);
    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.055, 0.04)), this.accentMat);
    buckle.position.set(0, 0.03, 0.118);
    this.pelvis.add(buckle);

    // Tapered athletic torso / chest attached to pelvis
    this.torso.position.set(0, 0.08, 0);
    const waist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.215, 0.165, 0.5, 12)), this.refractionMat);
    waist.position.y = 0.26;
    waist.scale.set(1.06, 1, 0.68);
    this.torso.add(waist);

    // Jacket zipper glint line down center front
    const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.44, 0.02)), this.rimBandMat);
    zip.position.set(0, 0.27, 0.145);
    this.torso.add(zip);

    // Subtle chest and shoulder contour bands
    const chestBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.215, 0.014, 6, 18)), this.rimBandMat);
    chestBand.rotation.x = Math.PI / 2;
    chestBand.scale.set(1.06, 0.68, 1);
    chestBand.position.y = 0.4;
    this.torso.add(chestBand);

    // Sculpted hoodie collar ring
    const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.036, 8, 16)), gearDark);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.52, -0.01);
    this.torso.add(collar);

    // Rounded shoulder caps for stronger silhouette in rear and side views
    for (const sx of [-0.24, 0.24]) {
      const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), this.refractionMat);
      cap.position.set(sx, 0.46, 0);
      this.torso.add(cap);
    }

    // Retro headphones slung around neck
    const hpBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.138, 0.021, 6, 12, Math.PI)), gearDark);
    hpBand.position.set(0, 0.55, 0.055);
    hpBand.rotation.x = Math.PI * 0.45;
    this.torso.add(hpBand);
    for (const sx of [-0.135, 0.135]) {
      const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.042, 10)), this.accentMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.52, 0.065);
      this.torso.add(cup);
    }

    // Compact crossbody sling pack on back with amber strap accent
    const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.27, 0.1)), gearDark);
    pack.position.set(0, 0.31, -0.17);
    pack.rotation.x = 0.1;
    this.torso.add(pack);
    const packStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.028, 0.02)), this.accentMat);
    packStripe.position.set(0, 0.28, -0.222);
    packStripe.rotation.x = 0.1;
    this.torso.add(packStripe);
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.56, 0.022)), gearDark);
    strap.position.set(0.02, 0.29, 0.15);
    strap.rotation.z = 0.55;
    this.torso.add(strap);
    this.pelvis.add(this.torso);

    // Head, beanie, and subtle visor glint
    this.head.position.set(0, 0.6, 0);
    const skull = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.152, 14, 12)), this.refractionMat);
    skull.scale.set(0.95, 1.06, 1.0);
    skull.position.y = 0.14;
    this.head.add(skull);

    const beanie = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      gearDark
    );
    beanie.position.set(0, 0.155, -0.015);
    beanie.rotation.x = -0.22;
    this.head.add(beanie);
    const beanieFold = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.03, 6, 16)), gearDark);
    beanieFold.rotation.x = Math.PI / 2 - 0.22;
    beanieFold.position.set(0, 0.168, -0.015);
    this.head.add(beanieFold);
    const beanieRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.172, 0.016, 6, 16)), this.accentMat);
    beanieRim.rotation.x = Math.PI / 2 - 0.22;
    beanieRim.position.set(0, 0.145, -0.012);
    this.head.add(beanieRim);
    const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.032, 0.025)), this.rimBandMat);
    visor.position.set(0, 0.132, 0.142);
    this.head.add(visor);
    this.torso.add(this.head);

    // Articulated arms: shoulder, elbow, forearm, wrist wrap, glove
    const buildArm = (side: -1 | 1, upperG: THREE.Group, foreG: THREE.Group) => {
      upperG.position.set(side * 0.27, 0.47, 0);
      const upperMesh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.058, 0.21, 5, 8)), this.refractionMat);
      upperMesh.position.y = -0.145;
      upperG.add(upperMesh);

      const elbowBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.058, 0.012, 5, 10)), this.rimBandMat);
      elbowBand.rotation.x = Math.PI / 2;
      elbowBand.position.y = -0.28;
      upperG.add(elbowBand);

      foreG.position.set(0, -0.28, 0);
      const foreMesh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.19, 5, 8)), this.refractionMat);
      foreMesh.position.y = -0.13;
      foreG.add(foreMesh);

      const wrist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.058, 10)), this.accentMat);
      wrist.position.y = -0.245;
      foreG.add(wrist);

      const glove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.082, 0.095, 0.085)), gearDark);
      glove.position.y = -0.315;
      glove.castShadow = true;
      foreG.add(glove);
      const thumb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.05, 0.036)), gearDark);
      thumb.position.set(-side * 0.042, -0.3, 0.03);
      foreG.add(thumb);

      upperG.add(foreG);
      this.torso.add(upperG);
    };
    buildArm(-1, this.leftUpperArm, this.leftForeArm);
    buildArm(1, this.rightUpperArm, this.rightForeArm);

    // Articulated legs: hip, knee, tapered shin, high-top sneaker with toe box and heel tab
    const buildLeg = (side: -1 | 1, thighG: THREE.Group, shinG: THREE.Group) => {
      thighG.position.set(side * 0.125, -0.02, 0);
      const thighMesh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.082, 0.3, 5, 10)), this.refractionMat);
      thighMesh.position.y = -0.2;
      thighG.add(thighMesh);

      const kneeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.078, 0.014, 5, 12)), this.rimBandMat);
      kneeRing.rotation.x = Math.PI / 2;
      kneeRing.position.y = -0.43;
      thighG.add(kneeRing);

      shinG.position.set(0, -0.43, 0);
      const shinMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.052, 0.36, 10)), this.refractionMat);
      shinMesh.position.y = -0.2;
      shinG.add(shinMesh);

      // High-top ankle collar and tongue
      const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.084, 0.135, 12)), sneakerWhite);
      cuff.position.y = -0.39;
      cuff.castShadow = true;
      shinG.add(cuff);
      const ankleStrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.082, 0.012, 5, 12)), this.accentMat);
      ankleStrap.rotation.x = Math.PI / 2;
      ankleStrap.position.y = -0.36;
      shinG.add(ankleStrap);

      // Midfoot body
      const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.155, 0.115, 0.28)), sneakerWhite);
      shoe.position.set(0, -0.452, 0.045);
      shoe.castShadow = true;
      shinG.add(shoe);

      // Rounded sneaker toe box
      const toe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.076, 10, 8)), sneakerWhite);
      toe.scale.set(1.0, 0.68, 1.35);
      toe.position.set(0, -0.462, 0.175);
      shinG.add(toe);

      // Small dark heel pull-tab
      const heelTab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.09, 0.028)), gearDark);
      heelTab.position.set(0, -0.41, -0.098);
      shinG.add(heelTab);

      // Glowing amber outsole
      const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.168, 0.046, 0.39)), this.accentMat);
      sole.position.set(0, -0.515, 0.08);
      shinG.add(sole);

      thighG.add(shinG);
      this.pelvis.add(thighG);
    };
    buildLeg(-1, this.leftThigh, this.leftShin);
    buildLeg(1, this.rightThigh, this.rightShin);

    // Dynamic 9-segment fluttering scarf trail in world space
    const scarfCount = 9;
    for (let i = 0; i < scarfCount; i++) {
      const segW = THREE.MathUtils.lerp(0.2, 0.07, i / (scarfCount - 1));
      const seg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, 0.032, 0.25)), scarfMat);
      seg.castShadow = true;
      scene.add(seg);
      this.scarfSegments.push(seg);
      this.scarfWorldPositions.push(new THREE.Vector3());
    }

    // Grounded contact shadow + subtle landing reticle ring for exact side/front jump precision
    const shMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const lrMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(shMat, lrMat);
    this.shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.45, 1.45)), shMat);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    scene.add(this.shadowPlane);

    this.landingRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.32, 0.44, 18)), lrMat);
    this.landingRing.rotation.x = -Math.PI / 2;
    scene.add(this.landingRing);

    // Pooled VFX particles
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 1 });
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xeee9df, transparent: true, opacity: 0.68 });
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    this.disposables.push(this.sparkMat, this.dustMat, this.ringMat);
    scene.add(this.particleGroup);
  }

  public triggerLandingSquash(): void {
    this.landSquash = 1.0;
  }

  public setSlowMoGlow(active: boolean): void {
    this.refractionMat.emissive.setHex(active ? 0xfbbf24 : 0x38bdf8);
    this.refractionMat.emissiveIntensity = active ? 0.45 : 0.22;
    this.rimBandMat.opacity = active ? 0.78 : 0.42;
  }

  public spawnBurst(pos: THREE.Vector3, kind: 'spark' | 'dust' | 'ring', count = 6): void {
    const geo =
      kind === 'ring'
        ? new THREE.RingGeometry(0.28, 0.42, 16)
        : new THREE.BoxGeometry(0.085, 0.085, 0.085);
    this.disposables.push(geo);
    const mat = kind === 'spark' ? this.sparkMat : kind === 'ring' ? this.ringMat : this.dustMat;

    if (kind === 'ring') {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.copy(pos);
      m.rotation.x = -Math.PI / 2;
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(0, 0.45, 0),
        life: 0,
        maxLife: 0.36,
        scale0: 0.9,
        gravity: 0,
      });
      return;
    }

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set(
        pos.x + (Math.random() - 0.5) * 0.26,
        pos.y + Math.random() * 0.14,
        pos.z + (Math.random() - 0.5) * 0.26
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'spark' ? 2.4 + Math.random() * 4.2 : 1.0 + Math.random() * 2.2;
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(ang) * spd - 2.0,
          kind === 'spark' ? 1.4 + Math.random() * 2.6 : 0.7 + Math.random() * 1.4,
          Math.sin(ang) * spd
        ),
        life: 0,
        maxLife: kind === 'spark' ? 0.28 + Math.random() * 0.22 : 0.38 + Math.random() * 0.24,
        scale0: kind === 'spark' ? 0.95 : 1.35,
        gravity: kind === 'spark' ? 12.0 : 2.0,
      });
    }
  }

  public resetScarfAt(pos: THREE.Vector3): void {
    for (const p of this.scarfWorldPositions) {
      p.copy(pos);
      p.y += 1.45;
    }
  }

  public update(
    simDt: number,
    realElapsed: number,
    action: ParkourAction,
    runSpeed: number,
    laneTilt: number,
    shadowY: number,
    heightAboveShadow: number,
    windTrailWorld: THREE.Vector3
  ): void {
    // Soft shimmer breathing
    this.refractionMat.opacity = 0.32 + Math.sin(realElapsed * 5.2) * 0.04;
    this.landSquash = Math.max(0, this.landSquash - simDt * 5.5);
    const squashDip = Math.sin(this.landSquash * Math.PI) * 0.24;

    let pelvisY = 0.94 - squashDip;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let torsoRoll = laneTilt * 0.26;
    let headPitch = 0;

    let lThigh = 0;
    let lShin = 0;
    let rThigh = 0;
    let rShin = 0;
    let lArm = 0;
    let lFore = -0.35;
    let rArm = 0;
    let rFore = -0.35;
    let lArmZ = -0.14;
    let rArmZ = 0.14;

    if (action === 'run' || action === 'sprint' || action === 'lane_shift') {
      const rate = 8.2 + runSpeed * 0.65;
      this.stridePhase += simDt * rate;
      const s = Math.sin(this.stridePhase);
      const c = Math.cos(this.stridePhase);
      const amp = THREE.MathUtils.clamp(runSpeed / 14, 0.72, 1.18);

      // True athletic sprinting cycle: high knee drive on forward swing, deep heel tuck behind!
      lThigh = -s * 0.98 * amp;
      lShin = s > 0 ? 0.15 + s * 1.15 * amp : Math.max(0.08, -c * 0.48);
      rThigh = s * 0.98 * amp;
      rShin = s < 0 ? 0.15 + -s * 1.15 * amp : Math.max(0.08, c * 0.48);

      // Counter-swinging elbows bent sharply at 90 deg
      lArm = s * 0.92 * amp;
      lFore = -0.85 - Math.max(0, -s) * 0.45;
      rArm = -s * 0.92 * amp;
      rFore = -0.85 - Math.max(0, s) * 0.45;

      torsoPitch = 0.28 + (action === 'sprint' ? 0.14 : 0);
      torsoYaw = -s * 0.18;
      headPitch = -torsoPitch * 0.65;
      pelvisY = 0.91 + Math.abs(c) * 0.13 * amp - squashDip;
      this.flipAngle = 0;
    } else if (action === 'wire_grind') {
      // Iconic tightrope sprint balancing effortlessly on sagging power lines!
      this.stridePhase += simDt * (9.0 + runSpeed * 0.55);
      const s = Math.sin(this.stridePhase);
      const c = Math.cos(this.stridePhase);
      lThigh = -s * 0.78;
      lShin = s > 0 ? 0.35 + s * 0.85 : 0.18;
      rThigh = s * 0.78;
      rShin = s < 0 ? 0.35 + -s * 0.85 : 0.18;

      // Arms spread wide balancing dynamically!
      lArmZ = -1.22 + Math.sin(realElapsed * 7.5) * 0.16;
      rArmZ = 1.22 + Math.sin(realElapsed * 7.5) * 0.16;
      lArm = -0.15;
      rArm = 0.15;
      lFore = -0.18;
      rFore = -0.18;
      torsoPitch = 0.32;
      torsoRoll = Math.sin(realElapsed * 6.0) * 0.11;
      pelvisY = 0.9 + Math.abs(c) * 0.08;
      this.flipAngle = 0;
    } else if (action === 'slide') {
      // Sleek baseball parkour slide under low billboards/overpasses!
      pelvisY = 0.34;
      torsoPitch = -1.08;
      headPitch = 0.82;
      lThigh = -1.28;
      lShin = 0.12;
      rThigh = -0.58;
      rShin = 1.15;
      lArm = 0.65;
      lFore = -0.35;
      rArm = -0.78;
      rFore = -0.2;
      lArmZ = -0.4;
      rArmZ = 0.4;
      this.flipAngle = 0;
    } else if (action === 'vault') {
      // One-hand dynamic kong/speed vault
      pelvisY = 1.15;
      torsoPitch = 0.82;
      torsoRoll = 0.32;
      lThigh = -1.25;
      lShin = 1.05;
      rThigh = -0.8;
      rShin = 0.7;
      lArm = -0.9;
      lFore = -0.2;
      rArm = 0.65;
      rFore = -0.8;
    } else if (action === 'double_jump' || action === 'roll') {
      // Crisp full front flip!
      this.flipAngle += simDt * (action === 'roll' ? 14.0 : 12.2);
      torsoPitch = this.flipAngle;
      pelvisY = action === 'roll' ? 0.62 : 1.0;
      lThigh = -1.1;
      lShin = 1.2;
      rThigh = -1.05;
      rShin = 1.2;
      lArm = -0.85;
      lFore = -1.05;
      rArm = -0.85;
      rFore = -1.05;
    } else if (action === 'jump' || action === 'car_hop') {
      // Heroic mid-air parkour split leap
      torsoPitch = 0.24;
      lThigh = -0.88;
      lShin = 0.92;
      rThigh = 0.56;
      rShin = 0.45;
      lArm = 0.62;
      lFore = -0.9;
      rArm = -0.98;
      rFore = -0.75;
      lArmZ = -0.24;
      rArmZ = 0.24;
      this.flipAngle = 0;
    } else if (action === 'roof_stomp') {
      // Heavy superhero crouch slamming onto your car roof!
      pelvisY = 0.58;
      torsoPitch = 0.58;
      lThigh = -1.15;
      lShin = 1.35;
      rThigh = -0.6;
      rShin = 0.95;
      lArm = -0.85;
      rArm = -0.85;
      lFore = -0.35;
      rFore = -0.35;
    } else if (action === 'fall') {
      torsoPitch = -0.06;
      lThigh = -0.28;
      lShin = 0.45;
      rThigh = 0.35;
      rShin = 0.68;
      lArm = -0.5;
      rArm = -0.5;
      lArmZ = -0.75;
      rArmZ = 0.75;
      lFore = -0.35;
      rFore = -0.35;
      this.flipAngle = 0;
    } else {
      pelvisY = 0.94 + Math.sin(realElapsed * 2.5) * 0.025;
      this.flipAngle = 0;
    }

    // Apply joints cleanly with snappy spring damping (except spin flips)
    const dampK = action === 'slide' || action === 'roof_stomp' ? 22 : 17;
    const step = Math.max(simDt, 0.001);
    this.pelvis.position.y = THREE.MathUtils.damp(this.pelvis.position.y, pelvisY, dampK, step);

    if (action === 'double_jump' || action === 'roll') {
      this.torso.rotation.x = torsoPitch;
    } else {
      this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, torsoPitch, dampK, step);
    }
    this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, torsoYaw, dampK, step);
    this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, torsoRoll, dampK, step);
    this.head.rotation.x = THREE.MathUtils.damp(this.head.rotation.x, headPitch, dampK, step);

    this.leftThigh.rotation.x = THREE.MathUtils.damp(this.leftThigh.rotation.x, lThigh, 22, step);
    this.leftShin.rotation.x = THREE.MathUtils.damp(this.leftShin.rotation.x, lShin, 22, step);
    this.rightThigh.rotation.x = THREE.MathUtils.damp(this.rightThigh.rotation.x, rThigh, 22, step);
    this.rightShin.rotation.x = THREE.MathUtils.damp(this.rightShin.rotation.x, rShin, 22, step);

    this.leftUpperArm.rotation.x = THREE.MathUtils.damp(this.leftUpperArm.rotation.x, lArm, 22, step);
    this.leftForeArm.rotation.x = THREE.MathUtils.damp(this.leftForeArm.rotation.x, lFore, 22, step);
    this.leftUpperArm.rotation.z = THREE.MathUtils.damp(this.leftUpperArm.rotation.z, lArmZ, 18, step);
    this.rightUpperArm.rotation.x = THREE.MathUtils.damp(this.rightUpperArm.rotation.x, rArm, 22, step);
    this.rightForeArm.rotation.x = THREE.MathUtils.damp(this.rightForeArm.rotation.x, rFore, 22, step);
    this.rightUpperArm.rotation.z = THREE.MathUtils.damp(this.rightUpperArm.rotation.z, rArmZ, 18, step);

    // Update fluttering dynamic scarf whipping behind world velocity
    this._worldAnchor.set(0, 0.56, -0.14);
    this.torso.localToWorld(this._worldAnchor);
    for (let i = 0; i < this.scarfSegments.length; i++) {
      const seg = this.scarfSegments[i];
      const pos = this.scarfWorldPositions[i];
      const target = i === 0 ? this._worldAnchor : this.scarfWorldPositions[i - 1];
      const flutter = Math.sin(realElapsed * 14 + i * 0.9) * 0.055;
      const desiredX = target.x + windTrailWorld.x * 0.22;
      const desiredY = target.y + windTrailWorld.y * 0.14 + flutter;
      const desiredZ = target.z + windTrailWorld.z * 0.22 + Math.cos(realElapsed * 11 + i * 0.7) * 0.035;
      const k = 22 - i * 1.4;
      pos.x = THREE.MathUtils.damp(pos.x, desiredX, k, step);
      pos.y = THREE.MathUtils.damp(pos.y, desiredY, k, step);
      pos.z = THREE.MathUtils.damp(pos.z, desiredZ, k, step);
      seg.position.copy(pos);
      seg.lookAt(target);
    }

    // Contact shadow + landing guide ring directly beneath runner
    const h = Math.max(0, heightAboveShadow);
    const shScale = THREE.MathUtils.clamp(1.0 - h * 0.06, 0.38, 1.08);
    this.shadowPlane.position.set(this.root.position.x, shadowY + 0.035, this.root.position.z);
    this.shadowPlane.scale.set(shScale, shScale, 1);
    (this.shadowPlane.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(
      0.8 - h * 0.08,
      0.16,
      0.8
    );

    this.landingRing.position.set(this.root.position.x, shadowY + 0.045, this.root.position.z);
    const ringMat = this.landingRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = h > 0.35 ? THREE.MathUtils.clamp(0.55 - h * 0.04, 0.12, 0.55) : 0;
    const rs = 0.8 + Math.min(0.65, h * 0.08);
    this.landingRing.scale.set(rs, rs, 1);

    // Update VFX particles (drift backward relative to car speed so sparks fly past window!)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += simDt;
      if (p.life >= p.maxLife) {
        this.particleGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const norm = p.life / p.maxLife;
      p.vel.y -= p.gravity * simDt;
      this._tmpVec.copy(p.vel).multiplyScalar(simDt);
      p.mesh.position.add(this._tmpVec);
      const s = p.gravity === 0 ? p.scale0 * (1 + norm * 2.2) : p.scale0 * (1 - norm);
      p.mesh.scale.set(s, s, s);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - norm) * 0.9;
    }
  }

  public dispose(): void {
    this.scarfSegments.forEach((s) => s.parent?.remove(s));
    this.shadowPlane.parent?.remove(this.shadowPlane);
    this.landingRing.parent?.remove(this.landingRing);
    this.particleGroup.parent?.remove(this.particleGroup);
    this.particles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.disposables.forEach((d) => d.dispose());
  }
}
