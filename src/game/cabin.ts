import * as THREE from 'three';

/**
 * Composite 3D Car Cabin surrounding the player in the backseat!
 * Framed for BOTH:
 * - Left Backseat Side Window (looking toward -Z)
 * - Front Windshield (looking toward +X down the highway!)
 * Includes animated windshield wipers for Rainy Night mode, warm dashboard glow,
 * driver silhouette, rear-view mirror, armrests, and roof bounce shake.
 */
export class CarCabin {
  public readonly root = new THREE.Group();
  private readonly wiperLeft = new THREE.Group();
  private readonly wiperRight = new THREE.Group();
  private readonly streetLightSpill: THREE.PointLight;
  private readonly rainGlassMat: THREE.MeshBasicMaterial;
  private readonly roofDustMesh: THREE.Mesh;
  private readonly chargerLedMat: THREE.MeshBasicMaterial;
  private readonly chargerCordMat: THREE.MeshStandardMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(glassRainTexture: THREE.CanvasTexture) {
    const trimDark = new THREE.MeshStandardMaterial({
      color: 0x13161f,
      roughness: 0.88,
      metalness: 0.08,
    });
    const plasticMid = new THREE.MeshStandardMaterial({
      color: 0x222735,
      roughness: 0.65,
      metalness: 0.14,
    });
    const fabricMat = new THREE.MeshStandardMaterial({
      color: 0x262632,
      roughness: 0.96,
      metalness: 0.02,
    });
    const dashGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffb866,
      transparent: true,
      opacity: 0.72,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.12,
      metalness: 0.9,
    });
    this.chargerLedMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.85,
    });
    this.chargerCordMat = new THREE.MeshStandardMaterial({
      color: 0x2f3545,
      emissive: 0x0f172a,
      emissiveIntensity: 0.15,
      roughness: 0.55,
    });
    this.rainGlassMat = new THREE.MeshBasicMaterial({
      map: glassRainTexture,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(trimDark, plasticMid, fabricMat, dashGlowMat, mirrorMat, this.chargerLedMat, this.chargerCordMat, this.rainGlassMat);

    const addBox = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      rz = 0,
      ry = 0,
      rx = 0
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      this.disposables.push(g);
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      this.root.add(m);
      return m;
    };

    // === CEILING & FLOOR ===
    addBox(0.3, 1.32, 0, 4.2, 0.18, 2.4, trimDark); // Headliner
    addBox(0.3, -1.05, 0, 4.2, 0.2, 2.4, trimDark); // Floorpan

    // === LEFT SIDE WINDOW (facing -Z: Act 1 & Act 3!) ===
    addBox(-0.1, -0.58, -1.06, 2.9, 0.88, 0.18, trimDark); // Left door inner panel
    addBox(-0.15, -0.18, -0.92, 1.7, 0.12, 0.26, plasticMid); // Door armrest
    addBox(-1.42, 0.44, -1.05, 0.28, 1.75, 0.24, trimDark, -0.12); // C-pillar left
    addBox(1.12, 0.44, -1.04, 0.22, 1.75, 0.22, trimDark, 0.08); // B-pillar divider
    // Window rubber seal lip
    addBox(-0.15, -0.12, -1.04, 2.55, 0.055, 0.12, plasticMid);
    addBox(-0.15, 1.21, -1.04, 2.6, 0.07, 0.14, plasticMid);

    // Subtle rain-streaked glass plane across left window
    const leftGlassGeo = new THREE.PlaneGeometry(2.55, 1.34);
    this.disposables.push(leftGlassGeo);
    const leftGlass = new THREE.Mesh(leftGlassGeo, this.rainGlassMat);
    leftGlass.position.set(-0.15, 0.54, -1.06);
    this.root.add(leftGlass);

    // === RIGHT SIDE DOOR (symmetric silhouette) ===
    addBox(-0.1, -0.58, 1.06, 2.9, 0.88, 0.18, trimDark);
    addBox(1.12, 0.44, 1.04, 0.22, 1.75, 0.22, trimDark, 0.08);
    addBox(-1.42, 0.44, 1.05, 0.28, 1.75, 0.24, trimDark, -0.12);

    // === FRONT WINDSHIELD (facing +X: Act 2 Car-to-Car Highway!) ===
    // Thick A-pillars framing the wide highway vista
    addBox(2.05, 0.54, -1.02, 0.18, 1.75, 0.22, trimDark, -0.45); // Left A-pillar
    addBox(2.05, 0.54, 1.02, 0.18, 1.75, 0.22, trimDark, -0.45);  // Right A-pillar
    // Hood extending slightly ahead of windshield
    addBox(2.95, -0.18, 0, 1.5, 0.14, 2.02, plasticMid, -0.06);
    // Dashboard slab
    addBox(2.0, -0.18, 0, 0.65, 0.44, 2.08, trimDark);
    // Warm instrument cluster glow strip
    addBox(1.74, 0.0, -0.48, 0.05, 0.12, 0.34, dashGlowMat);
    addBox(1.22, -0.58, 0, 0.92, 0.44, 0.34, trimDark);
    addBox(0.95, -0.34, 0, 0.34, 0.06, 0.28, plasticMid);
    addBox(0.84, -0.31, 0, 0.04, 0.03, 0.09, this.chargerLedMat);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, -0.32, 0.02),
      new THREE.Vector3(0.68, -0.22, 0.08),
      new THREE.Vector3(0.42, -0.1, 0.02),
      new THREE.Vector3(0.26, 0.06, -0.02),
    ]);
    const cordGeo = new THREE.TubeGeometry(cordCurve, 12, 0.012, 5, false);
    this.disposables.push(cordGeo);
    this.root.add(new THREE.Mesh(cordGeo, this.chargerCordMat));
    // Rear-view mirror hanging from top center
    addBox(1.88, 1.06, 0, 0.04, 0.18, 0.04, trimDark);
    addBox(1.86, 0.94, 0, 0.06, 0.14, 0.42, mirrorMat);

    // Steering wheel + subtle driver shoulder/headrest silhouette (left-hand drive at z = -0.48)
    const wheelGeo = new THREE.TorusGeometry(0.19, 0.028, 8, 18);
    this.disposables.push(wheelGeo);
    const wheel = new THREE.Mesh(wheelGeo, plasticMid);
    wheel.position.set(1.62, 0.04, -0.48);
    wheel.rotation.y = Math.PI / 2;
    wheel.rotation.x = 0.25;
    this.root.add(wheel);

    // Front seats kept low/tucked so they frame without blocking the highway view!
    addBox(1.12, -0.42, -0.58, 0.28, 0.72, 0.48, fabricMat, 0.14);
    addBox(1.12, -0.42, 0.58, 0.28, 0.72, 0.48, fabricMat, 0.14);
    addBox(1.06, -0.02, -0.58, 0.18, 0.22, 0.26, plasticMid, 0.14); // Driver headrest low
    addBox(1.06, -0.02, 0.58, 0.18, 0.22, 0.26, plasticMid, 0.14);  // Passenger headrest low

    // Windshield glass rain overlay
    const frontGlassGeo = new THREE.PlaneGeometry(2.05, 1.38);
    this.disposables.push(frontGlassGeo);
    const frontGlass = new THREE.Mesh(frontGlassGeo, this.rainGlassMat);
    frontGlass.rotation.y = Math.PI / 2;
    frontGlass.rotation.z = 0;
    frontGlass.position.set(2.06, 0.52, 0);
    this.root.add(frontGlass);

    // Animated Windshield Wipers (pivot at bottom of front glass)
    const bladeGeo = new THREE.BoxGeometry(0.03, 0.62, 0.035);
    this.disposables.push(bladeGeo);
    const setupWiper = (g: THREE.Group, pz: number) => {
      g.position.set(2.14, 0.0, pz);
      const blade = new THREE.Mesh(bladeGeo, trimDark);
      blade.position.y = 0.31;
      g.add(blade);
      this.root.add(g);
    };
    setupWiper(this.wiperLeft, -0.45);
    setupWiper(this.wiperRight, 0.38);

    // Subtle dust cloud flash along upper window edge when runner STOMPS onto your roof!
    const dustGeo = new THREE.PlaneGeometry(2.6, 0.5);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(dustGeo, dustMat);
    this.roofDustMesh = new THREE.Mesh(dustGeo, dustMat);
    this.roofDustMesh.position.set(0.2, 1.15, -0.98);
    this.root.add(this.roofDustMesh);

    // Interior warm streetlamp spill
    this.streetLightSpill = new THREE.PointLight(0xffb566, 0.95, 5.5);
    this.streetLightSpill.position.set(0.4, 0.95, 0.0);
    this.root.add(this.streetLightSpill);
  }

  public update(
    elapsed: number,
    hasRain: boolean,
    roofImpact: number,
    lampColorHex: number,
    chargerActive = false,
    inTunnel = false
  ): void {
    this.rainGlassMat.opacity = hasRain && !inTunnel ? 0.68 : 0.2;
    this.streetLightSpill.color.setHex(inTunnel ? 0xffb35c : lampColorHex);
    const pulseRate = inTunnel ? 7.8 : 2.2;
    this.streetLightSpill.intensity = (inTunnel ? 0.38 : 0.55) + Math.pow(Math.max(0, Math.sin(elapsed * pulseRate)), 4) * (inTunnel ? 1.35 : 0.95);
    this.chargerLedMat.color.setHex(chargerActive ? 0x34d399 : 0x64748b);
    this.chargerCordMat.emissive.setHex(chargerActive ? 0x10b981 : 0x0f172a);
    this.chargerCordMat.emissiveIntensity = chargerActive ? 0.38 + Math.sin(elapsed * 4.5) * 0.14 : 0.1;

    // Sweeping wipers when raining
    if (hasRain) {
      const sweep = Math.sin(elapsed * 3.1) * 0.95;
      this.wiperLeft.rotation.x = sweep * 0.85 - 0.1;
      this.wiperRight.rotation.x = sweep * 0.85 - 0.1;
    } else {
      this.wiperLeft.rotation.x = THREE.MathUtils.damp(this.wiperLeft.rotation.x, -1.35, 6, 0.016);
      this.wiperRight.rotation.x = THREE.MathUtils.damp(this.wiperRight.rotation.x, -1.35, 6, 0.016);
    }

    (this.roofDustMesh.material as THREE.MeshBasicMaterial).opacity = roofImpact * 0.55;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
