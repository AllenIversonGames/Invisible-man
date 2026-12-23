import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { BackdropMode, SurfaceType } from './types';

export interface SideSegment {
  id: number;
  mesh: THREE.Group;
  xStart: number;
  xEnd: number;
  surfaceY: number;
  sag: number; // >0 for catenary power line curve
  surfaceType: SurfaceType;
  obstacle?: {
    xOffset: number; // relative to xStart
    width: number;
    kind: 'vault' | 'slide';
    height: number; // vault obstacle height OR slide clearance height
  };
  echo?: {
    xOffset: number;
    y: number;
    collected: boolean;
    mesh: THREE.Mesh;
  };
}

export interface HighwayVehicle {
  id: number;
  mesh: THREE.Group;
  x: number; // center x ahead of your car
  lane: -1 | 0 | 1;
  laneZ: number;
  length: number;
  width: number;
  roofY: number;
  speedRel: number; // approaches player car along -X at this relative speed
  kind: 'sedan' | 'suv' | 'taxi' | 'van' | 'truck';
  echo?: {
    y: number;
    collected: boolean;
    mesh: THREE.Mesh;
  };
}

export interface HighwayOverheadSign {
  mesh: THREE.Group;
  x: number;
  clearY: number; // slide below this if on a tall truck!
}

export interface ScrollingWorld {
  group: THREE.Group;
  sideSegments: SideSegment[];
  highwayVehicles: HighwayVehicle[];
  highwaySigns: HighwayOverheadSign[];
  resetSideSegments: (isReturnAct: boolean) => void;
  resetHighway: () => void;
  updateSide: (scrollDx: number, elapsed: number, isReturnAct: boolean) => void;
  updateHighway: (scrollDx: number, elapsed: number) => void;
  sampleSideSurfaceAt: (
    x: number
  ) => { segment: SideSegment; y: number } | null;
  getHighwaySurfaceAt: (
    x: number,
    laneZ: number,
    footY: number
  ) => { vehicle: HighwayVehicle; y: number } | null;
  setModeVisibility: (showSide: boolean, showHighway: boolean) => void;
  setBackdropMode: (mode: BackdropMode) => void;
  setTunnelActive: (active: boolean) => void;
  updateTunnel: (scrollDx: number) => void;
  setLampColor: (hex: number) => void;
  dispose: () => void;
}

export const SIDE_LANE_Z = -7.2;
export const HIGHWAY_LANE_ZS: Record<-1 | 0 | 1, number> = {
  '-1': -3.2,
  '0': 0.0,
  '1': 3.2,
};

export function createScrollingWorld(textures: ProceduralTextureSet): ScrollingWorld {
  const group = new THREE.Group();
  const sideGroup = new THREE.Group();
  const highwayGroup = new THREE.Group();
  const backdropGroup = new THREE.Group();
  const cityBackdropGroup = new THREE.Group();
  const countrysideGroup = new THREE.Group();
  const tunnelGroup = new THREE.Group();
  countrysideGroup.visible = false;
  tunnelGroup.visible = false;
  backdropGroup.add(cityBackdropGroup, countrysideGroup);
  group.add(backdropGroup, sideGroup, highwayGroup, tunnelGroup);
  let backdropMode: BackdropMode = 'city';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials
  const matAsphalt = trackMat(new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.9, metalness: 0.04 }));
  const matGround = trackMat(new THREE.MeshStandardMaterial({ color: 0x222530, roughness: 0.96, metalness: 0.02 }));
  const matSidewalk = trackMat(new THREE.MeshStandardMaterial({ color: 0x62646f, roughness: 0.85 }));
  const matBrick = trackMat(new THREE.MeshStandardMaterial({ map: textures.brickWall, roughness: 0.88 }));
  const matBrickDark = trackMat(new THREE.MeshStandardMaterial({ map: textures.brickDarkWall, roughness: 0.88 }));
  const matConcrete = trackMat(new THREE.MeshStandardMaterial({ map: textures.concreteRoof, roughness: 0.82 }));
  const matWood = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.86 }));
  const matPole = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.92 }));
  const matMetal = trackMat(new THREE.MeshStandardMaterial({ map: textures.metalCorrugated, roughness: 0.42, metalness: 0.65 }));
  const matSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b313e, roughness: 0.48, metalness: 0.72 }));
  const matWire = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2028, roughness: 0.35, metalness: 0.85 }));
  const matCaution = trackMat(new THREE.MeshStandardMaterial({ map: textures.cautionStripe, roughness: 0.58 }));
  const matAmberCue = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.55, roughness: 0.4 }));
  const matBillboardA = trackMat(new THREE.MeshStandardMaterial({ map: textures.billboardA, emissive: 0xffffff, emissiveMap: textures.billboardA, emissiveIntensity: 0.5 }));
  const matBillboardB = trackMat(new THREE.MeshStandardMaterial({ map: textures.billboardB, emissive: 0xffffff, emissiveMap: textures.billboardB, emissiveIntensity: 0.5 }));
  const matEcho = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.0, roughness: 0.22, metalness: 0.82 }));
  const matLamp = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd185 }));
  const matHeadlight = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0c2 }));
  const matTaillight = trackMat(new THREE.MeshBasicMaterial({ color: 0xff4545 }));
  const matGlassCar = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c2536, roughness: 0.14, metalness: 0.75 }));
  const matSignGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d5c48, emissive: 0x0c2e24, emissiveIntensity: 0.45, roughness: 0.45 }));

  const echoGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.36, 0.16));

  // === CONTINUOUS GROUND & HIGHWAY ROAD ===
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(420, 260)), matGround);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(50, -0.04, -20);
  ground.receiveShadow = true;
  backdropGroup.add(ground);

  const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(360, 12.6)), matAsphalt);
  road.rotation.x = -Math.PI / 2;
  road.position.set(45, 0.01, 0);
  road.receiveShadow = true;
  backdropGroup.add(road);

  // Scrolling dashed highway lane markers (for unmistakable speed feel!)
  const laneStripes: THREE.Mesh[] = [];
  const stripeGeo = trackGeo(new THREE.PlaneGeometry(3.2, 0.2));
  const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6b566, transparent: true, opacity: 0.75 }));
  for (const lz of [-1.6, 1.6]) {
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(stripeGeo, stripeMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(-20 + i * 8, 0.03, lz);
      backdropGroup.add(m);
      laneStripes.push(m);
    }
  }

  // Sidewalk strip flanking left side of road
  const sidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(360, 0.2, 4.4)), matSidewalk);
  sidewalk.position.set(45, 0.1, -7.8);
  sidewalk.receiveShadow = true;
  backdropGroup.add(sidewalk);

  // Scrolling streetlamps & distant city skyline silhouettes
  const lamps: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6)), matSteel);
    post.position.y = 3.1;
    g.add(post);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.1, 1.6)), matSteel);
    arm.position.set(0, 6.1, 0.75);
    g.add(arm);
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.1, 0.45)), matLamp);
    bulb.position.set(0, 6.02, 1.45);
    g.add(bulb);
    g.position.set(-22 + i * 18, 0, -5.8);
    backdropGroup.add(g);
    lamps.push(g);
  }

  const bgBuildings: THREE.Mesh[] = [];
  const bgGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(bgGeo, i % 2 === 0 ? matBrickDark : matBrick);
    const w = 10 + (i % 4) * 4;
    const h = 11 + ((i * 7) % 6) * 4.2;
    const d = 8 + (i % 3) * 3;
    m.scale.set(w, h, d);
    m.position.set(-36 + i * 11, h / 2, -24 - (i % 3) * 8);
    cityBackdropGroup.add(m);
    bgBuildings.push(m);
  }

  const rightBuildings: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(bgGeo, i % 2 === 0 ? matBrick : matBrickDark);
    const w = 12 + (i % 3) * 4;
    const h = 10 + ((i * 5) % 5) * 4.5;
    m.scale.set(w, h, 8);
    m.position.set(-20 + i * 14, h / 2, 16 + (i % 2) * 5);
    cityBackdropGroup.add(m);
    rightBuildings.push(m);
  }

  const matHillFar = trackMat(new THREE.MeshStandardMaterial({ color: 0x202b24, roughness: 0.98 }));
  const matHillNear = trackMat(new THREE.MeshStandardMaterial({ color: 0x283629, roughness: 0.96 }));
  const matTree = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a261e, roughness: 0.95 }));
  const matBarn = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b2926, roughness: 0.9 }));
  const matSilo = trackMat(new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.72, metalness: 0.25 }));

  const countryHills: THREE.Mesh[] = [];
  const hillGeo = trackGeo(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
  for (let i = 0; i < 14; i++) {
    const near = i % 2 === 0;
    const h = new THREE.Mesh(hillGeo, near ? matHillNear : matHillFar);
    const rx = near ? 18 + (i % 3) * 6 : 28 + (i % 4) * 8;
    const ry = near ? 5.2 + (i % 3) * 1.8 : 9.5 + (i % 3) * 2.8;
    h.scale.set(rx, ry, 14);
    h.position.set(-40 + i * 22, -0.5, near ? -24 : -42);
    countrysideGroup.add(h);
    countryHills.push(h);
  }

  const countryTrees: THREE.Group[] = [];
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 5));
  const crownGeo = trackGeo(new THREE.ConeGeometry(1.4, 3.8, 6));
  for (let i = 0; i < 26; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, matPole);
    trunk.position.y = 0.9;
    tree.add(trunk);
    const crown = new THREE.Mesh(crownGeo, matTree);
    crown.position.y = 3.2;
    tree.add(crown);
    const s = 0.8 + (i % 4) * 0.28;
    tree.scale.setScalar(s);
    tree.position.set(-34 + i * 9.5, 0, -14 - (i % 3) * 4.5);
    countrysideGroup.add(tree);
    countryTrees.push(tree);
  }

  const matFarmWindow = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd58a }));
  const countryProps: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const farm = new THREE.Group();
    const barn = new THREE.Mesh(bgGeo, matBarn);
    barn.scale.set(7.2, 4.2, 5.4);
    barn.position.set(0, 2.1, 0);
    farm.add(barn);
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.8, 2.6, 4)), matConcrete);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 5.2, 0);
    farm.add(roof);
    const winGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.8));
    for (const wx of [-1.7, 1.4]) {
      const win = new THREE.Mesh(winGeo, matFarmWindow);
      win.position.set(wx, 2.25, 2.74);
      farm.add(win);
    }
    const silo = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 6.2, 8)), matSilo);
    silo.position.set(4.9, 3.1, -0.4);
    farm.add(silo);
    farm.position.set(-10 + i * 74, 0, -22 - (i % 2) * 5);
    countrysideGroup.add(farm);
    countryProps.push(farm);
  }

  const starPositions = new Float32Array(72 * 3);
  for (let i = 0; i < 72; i++) {
    starPositions[i * 3] = -90 + (i * 19.7) % 210;
    starPositions[i * 3 + 1] = 11 + ((i * 7.3) % 22);
    starPositions[i * 3 + 2] = -58 - (i % 4) * 9;
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(new THREE.PointsMaterial({ color: 0xfde68a, size: 0.55, transparent: true, opacity: 0.42, sizeAttenuation: true }));
  countrysideGroup.add(new THREE.Points(starGeo, starMat));

  const rightFences: THREE.Mesh[] = [];
  const postGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.15, 0.18));
  for (let i = 0; i < 24; i++) {
    const p = new THREE.Mesh(postGeo, matWood);
    p.position.set(-24 + i * 6.5, 0.57, 7.6);
    countrysideGroup.add(p);
    rightFences.push(p);
  }

  const matTunnelWall = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1f28, roughness: 0.92, metalness: 0.08 }));
  const matTunnelLight = trackMat(new THREE.MeshBasicMaterial({ color: 0xffc275 }));
  const tunnelShellLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(120, 8.2, 0.8)), matTunnelWall);
  tunnelShellLeft.position.set(16, 4.1, -6.9);
  const tunnelShellRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(120, 8.2, 0.8)), matTunnelWall);
  tunnelShellRight.position.set(16, 4.1, 6.9);
  const tunnelCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(120, 0.8, 14.6)), matTunnelWall);
  tunnelCeiling.position.set(16, 8.0, 0);
  const tunnelExitGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffdfb0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const tunnelExitGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.0, 7.6)), tunnelExitGlowMat);
  tunnelExitGlow.rotation.y = Math.PI / 2;
  tunnelExitGlow.position.set(74, 3.9, 0);
  tunnelGroup.add(tunnelShellLeft, tunnelShellRight, tunnelCeiling, tunnelExitGlow);

  const tunnelLights: THREE.Mesh[] = [];
  const tunnelLightGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.5));
  for (let i = 0; i < 12; i++) {
    const strip = new THREE.Mesh(tunnelLightGeo, matTunnelLight);
    strip.position.set(-24 + i * 10, 7.42, 0);
    tunnelGroup.add(strip);
    tunnelLights.push(strip);
  }

  // === SIDE-WINDOW PARKOUR SEGMENTS ===
  let sideSegments: SideSegment[] = [];
  let nextSegId = 1;
  let patternIndex = 0;

  function makeSideSegment(xStart: number, isReturnAct: boolean): SideSegment {
    const p = patternIndex++;
    const mesh = new THREE.Group();
    const id = nextSegId++;

    const rawRoll = p < 2 ? 0 : (p + (isReturnAct ? 1 : 0)) % 5;
    const kindRoll =
      backdropMode === 'countryside'
        ? p < 2
          ? 0
          : p % 3 === 0
          ? 4
          : 0
        : rawRoll;

    let length = 14;
    let surfaceY = 4.2;
    let sag = 0;
    let surfaceType: SurfaceType = 'wire';
    let obstacle: SideSegment['obstacle'];
    let addEchoAt: { xOffset: number; y: number } | undefined;

    if (kindRoll === 0 || kindRoll === 3) {
      // Iconic Power Line Span between wooden utility poles!
      length = isReturnAct ? 16 : 15;
      surfaceY = kindRoll === 0 ? 4.45 : 5.15;
      sag = 0.58;
      surfaceType = 'wire';

      // Start & end poles
      for (const px of [0, length]) {
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, surfaceY + 1.0, 6)), matPole);
        pole.position.set(px, (surfaceY + 1.0) / 2, 0);
        mesh.add(pole);
        const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.8)), matPole);
        cross.position.set(px, surfaceY - 0.1, 0);
        mesh.add(cross);
      }

      // Catenary cable tube
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        pts.push(new THREE.Vector3(t * length, surfaceY - 4 * t * (1 - t) * sag, 0));
      }
      const tubeGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.08, 5, false));
      mesh.add(new THREE.Mesh(tubeGeo, matWire));

      // Secondary lower wire for nostalgic realism
      const pts2 = pts.map((pt) => new THREE.Vector3(pt.x, pt.y - 0.42, 0.18));
      const tube2 = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 10, 0.032, 4, false));
      mesh.add(new THREE.Mesh(tube2, matWire));

      // Glowing amber insulator markers right at pole tips (vaultable cue!)
      addEchoAt = { xOffset: length * 0.5, y: surfaceY + 0.95 };
    } else if (kindRoll === 1) {
      // Mid-rise Brick Apartment Rooftop with AC Vault!
      length = 14.5;
      surfaceY = 3.15;
      surfaceType = 'roof';

      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, surfaceY - 0.3, 4.4)), matBrick);
      body.position.set(length / 2, (surfaceY - 0.3) / 2, 0);
      body.receiveShadow = true;
      mesh.add(body);

      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length + 0.3, 0.32, 4.7)), matConcrete);
      cap.position.set(length / 2, surfaceY - 0.16, 0);
      cap.receiveShadow = true;
      mesh.add(cap);

      // Vaultable AC Unit midway!
      const acX = length * 0.55;
      const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.95, 1.8)), matMetal);
      ac.position.set(acX, surfaceY + 0.475, 0);
      mesh.add(ac);
      const cue = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.08, 1.86)), matAmberCue);
      cue.position.set(acX, surfaceY + 0.94, 0);
      mesh.add(cue);

      obstacle = { xOffset: acX, width: 1.75, kind: 'vault', height: 0.95 };
      addEchoAt = { xOffset: acX, y: surfaceY + 2.05 };
    } else if (kindRoll === 2) {
      // Corrugated Warehouse Deck with LOW BILLBOARD SLIDE!
      length = 16;
      surfaceY = 2.65;
      surfaceType = 'metal';

      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, surfaceY - 0.2, 4.6)), matMetal);
      body.position.set(length / 2, (surfaceY - 0.2) / 2, 0);
      mesh.add(body);

      const billX = length * 0.56;
      // Overhead billboard leaving exact 1.05m slide gap!
      const signMat = p % 2 === 0 ? matBillboardA : matBillboardB;
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.2, 0.45)), signMat);
      sign.position.set(billX, surfaceY + 1.08 + 1.1, 0.1);
      mesh.add(sign);
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.85, 0.22, 0.52)), matCaution);
      stripe.position.set(billX, surfaceY + 1.08, 0.1);
      mesh.add(stripe);
      for (const sx of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.2, 0.18)), matSteel);
        leg.position.set(billX + sx, surfaceY + 1.6, -0.5);
        mesh.add(leg);
      }

      obstacle = { xOffset: billX, width: 3.6, kind: 'slide', height: 1.08 };
      addEchoAt = { xOffset: billX, y: surfaceY + 0.55 };
    } else {
      // Classic Roadside Fence / Bus Shelter Run!
      length = 11.5;
      surfaceY = 1.65;
      surfaceType = 'fence';

      const fence = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 1.5, 0.25)), matWood);
      fence.position.set(length / 2, 0.85, 0);
      mesh.add(fence);
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.16, 0.34)), matAmberCue);
      rail.position.set(length / 2, surfaceY - 0.08, 0);
      mesh.add(rail);
      for (let i = 0; i <= 4; i++) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 1.8, 0.28)), matPole);
        post.position.set((i / 4) * length, 0.9, 0);
        mesh.add(post);
      }
      addEchoAt = { xOffset: length * 0.5, y: surfaceY + 1.25 };
    }

    let echo: SideSegment['echo'];
    if (addEchoAt) {
      const em = new THREE.Mesh(echoGeo, matEcho);
      em.position.set(addEchoAt.xOffset, addEchoAt.y, 0);
      mesh.add(em);
      echo = { xOffset: addEchoAt.xOffset, y: addEchoAt.y, collected: false, mesh: em };
    }

    mesh.position.set(xStart, 0, SIDE_LANE_Z);
    sideGroup.add(mesh);

    return {
      id,
      mesh,
      xStart,
      xEnd: xStart + length,
      surfaceY,
      sag,
      surfaceType,
      obstacle,
      echo,
    };
  }

  function resetSideSegments(isReturnAct: boolean): void {
    sideSegments.forEach((s) => sideGroup.remove(s.mesh));
    sideSegments = [];
    patternIndex = 0;
    let cursor = backdropMode === 'countryside' ? -10 : -16;
    for (let i = 0; i < 8; i++) {
      const seg = makeSideSegment(cursor, isReturnAct);
      sideSegments.push(seg);
      const gap =
        i < 2
          ? 0
          : backdropMode === 'countryside'
          ? 2.0 + (i % 2) * 1.1
          : 2.6 + (i % 2) * 1.4;
      cursor = seg.xEnd + gap;
    }
  }

  function updateSide(scrollDx: number, elapsed: number, isReturnAct: boolean): void {
    for (const s of sideSegments) {
      s.xStart -= scrollDx;
      s.xEnd -= scrollDx;
      s.mesh.position.x = s.xStart;
      if (s.echo && !s.echo.collected) {
        s.echo.mesh.rotation.y = elapsed * 2.4 + s.id;
        s.echo.mesh.position.y = s.echo.y + Math.sin(elapsed * 3.2 + s.id) * 0.18;
      }
    }

    // Recycle passed segments off the left edge
    if (sideSegments.length > 0 && sideSegments[0].xEnd < -28) {
      const old = sideSegments.shift()!;
      sideGroup.remove(old.mesh);
      const last = sideSegments[sideSegments.length - 1];
      const gap =
        backdropMode === 'countryside'
          ? 2.2 + Math.random() * 1.4
          : isReturnAct
          ? 3.2 + Math.random() * 2.4
          : 2.2 + Math.random() * 2.2;
      sideSegments.push(makeSideSegment(last.xEnd + gap, isReturnAct));
    }

    updateBackdropScroll(scrollDx);
  }

  function sampleSideSurfaceAt(x: number): { segment: SideSegment; y: number } | null {
    for (const s of sideSegments) {
      if (x >= s.xStart - 0.35 && x <= s.xEnd + 0.35) {
        const t = THREE.MathUtils.clamp((x - s.xStart) / Math.max(0.1, s.xEnd - s.xStart), 0, 1);
        const y = s.surfaceY - 4 * t * (1 - t) * s.sag;
        return { segment: s, y };
      }
    }
    return null;
  }

  // === FRONT WINDSHIELD HIGHWAY VEHICLES ===
  let highwayVehicles: HighwayVehicle[] = [];
  let highwaySigns: HighwayOverheadSign[] = [];
  let nextVehId = 1;
  const vehColors = [0x9f3f3a, 0x325b78, 0xc4beb0, 0x3b4252, 0xd48b35, 0x2f6b64];

  function buildVehicleMesh(kind: HighwayVehicle['kind'], length: number, width: number, roofY: number): THREE.Group {
    const g = new THREE.Group();
    const color = kind === 'taxi' ? 0xe5a922 : kind === 'truck' ? 0xd9d4ca : vehColors[nextVehId % vehColors.length];
    const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.55 }));

    if (kind === 'truck') {
      // Big box truck! High roof with crisp amber trim
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.72, roofY - 0.5, width)), bodyMat);
      box.position.set(-length * 0.14, 0.5 + (roofY - 0.5) / 2, 0);
      g.add(box);
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.28, 1.65, width * 0.94)), matSteel);
      cab.position.set(length * 0.34, 1.15, 0);
      g.add(cab);
      const cue = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.72, 0.08, width + 0.06)), matAmberCue);
      cue.position.set(-length * 0.14, roofY, 0);
      g.add(cue);
    } else if (kind === 'van' || kind === 'suv') {
      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.78, width)), bodyMat);
      lower.position.y = 0.72;
      g.add(lower);
      const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.78, roofY - 1.1, width * 0.92)), bodyMat);
      upper.position.set(-0.2, 1.1 + (roofY - 1.1) / 2, 0);
      g.add(upper);
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.7, 0.42, width * 0.96)), matGlassCar);
      win.position.set(-0.18, roofY - 0.35, 0);
      g.add(win);
    } else {
      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length, 0.68, width)), bodyMat);
      lower.position.y = 0.66;
      g.add(lower);
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.54, roofY - 1.0, width * 0.88)), bodyMat);
      cabin.position.set(-0.2, 1.0 + (roofY - 1.0) / 2, 0);
      g.add(cabin);
      const rearGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(length * 0.58, 0.36, width * 0.92)), matGlassCar);
      rearGlass.position.set(-0.2, roofY - 0.32, 0);
      g.add(rearGlass);
      if (kind === 'taxi') {
        const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.22, 0.72)), matAmberCue);
        sign.position.set(-0.15, roofY + 0.11, 0);
        g.add(sign);
      }
    }

    // Wheels
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10));
    wheelGeo.rotateX(Math.PI / 2);
    for (const wx of [-length * 0.32, length * 0.32]) {
      for (const wz of [-width * 0.48, width * 0.48]) {
        const w = new THREE.Mesh(wheelGeo, matSteel);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      }
    }

    // Crisp red taillights facing player car (-X)!
    for (const lz of [-width * 0.34, width * 0.34]) {
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.42)), matTaillight);
      tl.position.set(-length / 2 - 0.02, 0.76, lz);
      g.add(tl);
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.42)), matHeadlight);
      hl.position.set(length / 2 + 0.02, 0.74, lz);
      g.add(hl);
    }

    return g;
  }

  function spawnVehicle(x: number, lane: -1 | 0 | 1, kind?: HighwayVehicle['kind'], withEcho = false): HighwayVehicle {
    const id = nextVehId++;
    const kinds: HighwayVehicle['kind'][] = ['sedan', 'suv', 'taxi', 'van', 'truck'];
    const chosen = kind ?? kinds[Math.floor(Math.random() * kinds.length)];
    const spec =
      chosen === 'truck'
        ? { length: 7.4, width: 2.35, roofY: 2.75 }
        : chosen === 'van'
        ? { length: 5.4, width: 2.08, roofY: 2.05 }
        : chosen === 'suv'
        ? { length: 4.9, width: 2.02, roofY: 1.88 }
        : { length: 4.45, width: 1.9, roofY: 1.52 };

    const mesh = buildVehicleMesh(chosen, spec.length, spec.width, spec.roofY);
    const laneZ = HIGHWAY_LANE_ZS[lane];
    mesh.position.set(x, 0, laneZ);
    highwayGroup.add(mesh);

    let echo: HighwayVehicle['echo'];
    if (withEcho) {
      const em = new THREE.Mesh(echoGeo, matEcho);
      em.position.set(0, spec.roofY + 0.9, 0);
      mesh.add(em);
      echo = { y: spec.roofY + 0.9, collected: false, mesh: em };
    }

    return {
      id,
      mesh,
      x,
      lane,
      laneZ,
      length: spec.length,
      width: spec.width,
      roofY: spec.roofY,
      speedRel: 1.0,
      kind: chosen,
      echo,
    };
  }

  function spawnOverheadSign(x: number): HighwayOverheadSign {
    const g = new THREE.Group();
    const clearY = 3.65;
    for (const sz of [-6.0, 6.0]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 6.0, 0.32)), matSteel);
      post.position.set(0, 3.0, sz);
      g.add(post);
    }
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.5, 12.2)), matSignGreen);
    board.position.set(0, clearY + 0.85, 0);
    g.add(board);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.2, 11.6)), matCaution);
    stripe.position.set(0, clearY + 0.05, 0);
    g.add(stripe);
    g.position.set(x, 0, 0);
    highwayGroup.add(g);
    return { mesh: g, x, clearY };
  }

  function resetHighway(): void {
    highwayVehicles.forEach((v) => highwayGroup.remove(v.mesh));
    highwaySigns.forEach((s) => highwayGroup.remove(s.mesh));
    highwayVehicles = [];
    highwaySigns = [];

    // Guaranteed forgiving opener: Center-lane starter sedan right ahead of the windshield
    highwayVehicles.push(spawnVehicle(10.5, 0, 'sedan', false));
    highwayVehicles.push(spawnVehicle(16.8, 0, 'suv', true));
    highwayVehicles.push(spawnVehicle(22.8, 0, 'van', false));
    highwayVehicles.push(spawnVehicle(23.5, -1, 'taxi', true));
    highwayVehicles.push(spawnVehicle(24.0, 1, 'suv', false));

    const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
    for (let x = 30.5; x < 120; x += 6.9) {
      const primaryLane = lanes[Math.floor(Math.random() * 3)];
      highwayVehicles.push(spawnVehicle(x, primaryLane, undefined, Math.random() < 0.45));
      // Always place a second car nearby in an adjacent lane so jumps stay reachable
      const otherLane = lanes.filter((l) => l !== primaryLane)[Math.floor(Math.random() * 2)];
      highwayVehicles.push(spawnVehicle(x + (Math.random() - 0.5) * 1.8, otherLane, undefined, false));
    }

    highwaySigns.push(spawnOverheadSign(52));
    highwaySigns.push(spawnOverheadSign(100));
  }

  function updateHighway(scrollDx: number, elapsed: number): void {
    const hwDx = scrollDx * 0.68; // Traffic moves forward slightly slower than your car so you gain smoothly
    for (const v of highwayVehicles) {
      v.x -= hwDx;
      v.mesh.position.x = v.x;
      if (v.echo && !v.echo.collected) {
        v.echo.mesh.rotation.y = elapsed * 2.6 + v.id;
        v.echo.mesh.position.y = v.echo.y + Math.sin(elapsed * 3.4 + v.id) * 0.14;
      }
    }

    // Recycle passed vehicles far ahead
    let farthestX = 50;
    for (const v of highwayVehicles) if (v.x > farthestX) farthestX = v.x;

    const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
    for (let i = highwayVehicles.length - 1; i >= 0; i--) {
      if (highwayVehicles[i].x < -10) {
        const old = highwayVehicles.splice(i, 1)[0];
        highwayGroup.remove(old.mesh);
        const lane = lanes[Math.floor(Math.random() * 3)];
        const newX = farthestX + 5.8 + Math.random() * 2.4;
        highwayVehicles.push(spawnVehicle(newX, lane, undefined, Math.random() < 0.4));
        farthestX = newX;
      }
    }

    for (const s of highwaySigns) {
      s.x -= scrollDx;
      s.mesh.position.x = s.x;
      if (s.x < -12) {
        s.x += 96;
      }
    }

    updateBackdropScroll(scrollDx);
  }

  function getHighwaySurfaceAt(
    x: number,
    laneZ: number,
    footY: number
  ): { vehicle: HighwayVehicle; y: number } | null {
    let best: { vehicle: HighwayVehicle; y: number } | null = null;
    for (const v of highwayVehicles) {
      if (Math.abs(laneZ - v.laneZ) < 1.85) {
        const halfL = v.length / 2 + 0.95;
        if (x >= v.x - halfL && x <= v.x + halfL && footY >= v.roofY - 1.15) {
          if (!best || v.roofY > best.y) {
            best = { vehicle: v, y: v.roofY };
          }
        }
      }
    }
    return best;
  }

  function updateBackdropScroll(scrollDx: number): void {
    for (const s of laneStripes) {
      s.position.x -= scrollDx;
      if (s.position.x < -28) s.position.x += 144;
    }
    for (const l of lamps) {
      l.position.x -= scrollDx;
      if (l.position.x < -30) l.position.x += 180;
    }
    if (backdropMode === 'city') {
      for (const b of bgBuildings) {
        b.position.x -= scrollDx * 0.42;
        if (b.position.x < -55) b.position.x += 264;
      }
      for (const b of rightBuildings) {
        b.position.x -= scrollDx * 0.48;
        if (b.position.x < -35) b.position.x += 252;
      }
    } else {
      for (const h of countryHills) {
        h.position.x -= scrollDx * 0.22;
        if (h.position.x < -68) h.position.x += 308;
      }
      for (const t of countryTrees) {
        t.position.x -= scrollDx * 0.52;
        if (t.position.x < -46) t.position.x += 247;
      }
      for (const f of countryProps) {
        f.position.x -= scrollDx * 0.36;
        if (f.position.x < -48) f.position.x += 222;
      }
      for (const p of rightFences) {
        p.position.x -= scrollDx;
        if (p.position.x < -32) p.position.x += 156;
      }
    }
  }

  function updateTunnel(scrollDx: number): void {
    for (const s of tunnelLights) {
      s.position.x -= scrollDx;
      if (s.position.x < -28) s.position.x += 120;
    }
  }

  function setModeVisibility(showSide: boolean, showHighway: boolean): void {
    sideGroup.visible = showSide;
    highwayGroup.visible = showHighway;
  }

  function setBackdropMode(mode: BackdropMode): void {
    backdropMode = mode;
    cityBackdropGroup.visible = mode === 'city';
    countrysideGroup.visible = mode === 'countryside';
    for (const l of lamps) {
      l.visible = mode === 'city';
    }
  }

  function setTunnelActive(active: boolean): void {
    tunnelGroup.visible = active;
  }

  function setLampColor(hex: number): void {
    matLamp.color.setHex(hex);
  }

  function dispose(): void {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  resetSideSegments(false);
  resetHighway();

  return {
    group,
    sideSegments,
    highwayVehicles,
    highwaySigns,
    resetSideSegments,
    resetHighway,
    updateSide,
    updateHighway,
    sampleSideSurfaceAt,
    getHighwaySurfaceAt,
    setModeVisibility,
    setBackdropMode,
    setTunnelActive,
    updateTunnel,
    setLampColor,
    dispose,
  };
}
