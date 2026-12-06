import * as THREE from 'three';
import {
  TRACK_CONFIGS,
  TRACK_HALF_WIDTH,
  TrackCurveParams,
  createRng,
  getTrackCurveParams,
  hashSeed,
  iceRutOffsetX,
  trackCenterX,
  trackElevationY,
} from '../data/gameData';
import { TrackModeId } from '../types/game';
import {
  createIceRutTexture,
  createSnowAlbedoTexture,
  createSnowNormalTexture,
} from './proceduralTextures';

export interface ObstacleRock {
  z: number;
  x: number;
  radius: number;
  hit: boolean;
  nearMissed?: boolean;
}

export interface SpeedGate {
  z: number;
  x: number;
  halfWidth: number;
  passed: boolean;
}

export interface JumpRamp {
  z: number;
  x: number;
  width: number;
  length: number;
  height: number;
}

export interface CollectibleItem {
  id: number;
  kind: 'coin' | 'crystal';
  z: number;
  x: number;
  y: number;
  collected: boolean;
  meshIndex: number;
}

export interface TrackWorld {
  group: THREE.Group;
  curve: TrackCurveParams;
  trackLength: number;
  rocks: ObstacleRock[];
  ramps: JumpRamp[];
  speedGates: SpeedGate[];
  collectibles: CollectibleItem[];
  coinInstanced: THREE.InstancedMesh;
  crystalInstanced: THREE.InstancedMesh;
  dispose: () => void;
}

export function buildTrackWorld(
  seedStr: string,
  trackId: TrackModeId,
  maxAnisotropy: number
): TrackWorld {
  const cfg = TRACK_CONFIGS[trackId];
  const trackLength = cfg.length;
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const curve = getTrackCurveParams(seedStr, trackId);
  const rng = createRng(hashSeed(`${seedStr}_${trackId}_props`));

  // 1. Continuous alpine valley terrain mesh with normal-mapped snow relief
  const zSegments = 480;
  const xSegments = 28;
  const totalWidth = 128;
  const zStart = -55;
  const zEnd = trackLength + 220;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const colorSnow = new THREE.Color(cfg.snowCenterColor);
  const colorBank = new THREE.Color(cfg.snowBankColor);
  const colorRidge = new THREE.Color(cfg.snowRidgeColor);
  const tmpColor = new THREE.Color();

  for (let iz = 0; iz <= zSegments; iz++) {
    const zFrac = iz / zSegments;
    const z = zStart + zFrac * (zEnd - zStart);
    const cx = trackCenterX(Math.max(0, z), curve);
    const cy = trackElevationY(z, curve);

    for (let ix = 0; ix <= xSegments; ix++) {
      const xFrac = ix / xSegments;
      const localX = (xFrac - 0.5) * totalWidth;
      const absX = Math.abs(localX);

      let yOffset = 0;
      if (absX <= TRACK_HALF_WIDTH) {
        const tNorm = absX / TRACK_HALF_WIDTH;
        yOffset = Math.pow(tNorm, 2.4) * 1.95;
        tmpColor.copy(colorSnow).lerp(colorBank, tNorm * 0.34);
      } else {
        const cliffDist = absX - TRACK_HALF_WIDTH;
        const undulation = Math.sin(z * 0.065 + ix * 1.1) * 1.8;
        yOffset = 1.95 + Math.pow(cliffDist * 0.24, 1.38) * 3.1 + undulation;
        tmpColor.copy(colorBank).lerp(colorRidge, Math.min(1, cliffDist / 22));
      }

      positions.push(cx + localX, cy + yOffset, z);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      uvs.push(xFrac * 2.5, zFrac);
    }
  }

  for (let iz = 0; iz < zSegments; iz++) {
    for (let ix = 0; ix < xSegments; ix++) {
      const a = iz * (xSegments + 1) + ix;
      const b = a + 1;
      const c = a + (xSegments + 1);
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const snowTex = createSnowAlbedoTexture(maxAnisotropy);
  const snowNormalTex = createSnowNormalTexture(maxAnisotropy);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: snowTex,
    normalMap: snowNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    vertexColors: true,
    roughness: trackId === 'aurora' ? 0.65 : 0.72,
    metalness: 0.04,
  });
  disposables.push(terrainGeo, snowTex, snowNormalTex, terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Distant Monumental Alpine Mountain Peaks flanking the valley
  const peakCount = 58;
  const peakRockGeo = new THREE.ConeGeometry(34, 68, 6);
  peakRockGeo.translate(0, 34, 0);
  const peakSnowGeo = new THREE.ConeGeometry(16, 30, 6);
  peakSnowGeo.translate(0, 53, 0);

  const peakRockMat = new THREE.MeshStandardMaterial({
    color: trackId === 'aurora' ? 0x16243d : 0x3b4e6b,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const peakSnowMat = new THREE.MeshStandardMaterial({
    color: trackId === 'aurora' ? 0x99d5ff : 0xeaf2ff,
    roughness: 0.65,
    metalness: 0.04,
    flatShading: true,
  });
  disposables.push(peakRockGeo, peakSnowGeo, peakRockMat, peakSnowMat);

  const peakRockInst = new THREE.InstancedMesh(peakRockGeo, peakRockMat, peakCount);
  const peakSnowInst = new THREE.InstancedMesh(peakSnowGeo, peakSnowMat, peakCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < peakCount; i++) {
    const z = -120 + (i / peakCount) * (trackLength + 480);
    const side = i % 2 === 0 ? 1 : -1;
    const cx = trackCenterX(Math.max(0, Math.min(trackLength, z)), curve);
    const cy = trackElevationY(z, curve);
    const dist = 62 + rng() * 54;
    const scale = 0.85 + rng() * 0.95;

    dummy.position.set(cx + side * dist, cy - 8, z);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(scale * 1.15, scale, scale * 1.15);
    dummy.updateMatrix();
    peakRockInst.setMatrixAt(i, dummy.matrix);
    peakSnowInst.setMatrixAt(i, dummy.matrix);
  }
  peakRockInst.computeBoundingSphere();
  peakSnowInst.computeBoundingSphere();
  group.add(peakRockInst, peakSnowInst);

  // 3. Gleaming Carved Ice Rut Ribbon
  const rutSegs = 440;
  const rutHalfW = 2.1;
  const rutPos: number[] = [];
  const rutUvs: number[] = [];
  const rutIdx: number[] = [];

  for (let i = 0; i <= rutSegs; i++) {
    const f = i / rutSegs;
    const z = f * (trackLength + 40);
    const cx = trackCenterX(z, curve);
    const rx = iceRutOffsetX(z, curve);
    const worldX = cx + rx;
    const y =
      trackElevationY(z, curve) +
      0.08 +
      Math.pow(Math.abs(rx) / TRACK_HALF_WIDTH, 2.4) * 1.95;

    rutPos.push(worldX - rutHalfW, y, z);
    rutPos.push(worldX + rutHalfW, y, z);
    rutUvs.push(0, f);
    rutUvs.push(1, f);

    if (i < rutSegs) {
      const base = i * 2;
      rutIdx.push(base, base + 2, base + 1);
      rutIdx.push(base + 1, base + 2, base + 3);
    }
  }

  const rutGeo = new THREE.BufferGeometry();
  rutGeo.setAttribute('position', new THREE.Float32BufferAttribute(rutPos, 3));
  rutGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rutUvs, 2));
  rutGeo.setIndex(rutIdx);
  rutGeo.computeVertexNormals();

  const rutTex = createIceRutTexture(maxAnisotropy);
  const rutMat = new THREE.MeshPhysicalMaterial({
    map: rutTex,
    emissive: trackId === 'aurora' ? 0x2dd4bf : 0x0ea5e9,
    emissiveIntensity: trackId === 'aurora' ? 0.38 : 0.16,
    transparent: true,
    opacity: 0.92,
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.4,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(rutGeo, rutTex, rutMat);

  const rutMesh = new THREE.Mesh(rutGeo, rutMat);
  rutMesh.receiveShadow = true;
  group.add(rutMesh);

  // 4. 3-Tier Snow-Dusted Alpine Pine Trees
  const treeCount = 245;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 2.3, 7);
  trunkGeo.translate(0, 1.15, 0);
  const cone1Geo = new THREE.ConeGeometry(1.9, 3.3, 8);
  cone1Geo.translate(0, 2.9, 0);
  const cone2Geo = new THREE.ConeGeometry(1.42, 2.9, 8);
  cone2Geo.translate(0, 4.45, 0);
  const cone3Geo = new THREE.ConeGeometry(0.95, 2.4, 8);
  cone3Geo.translate(0, 5.8, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1a4736, roughness: 0.78 });
  const snowCapPineMat = new THREE.MeshStandardMaterial({
    color: trackId === 'aurora' ? 0xbae6fd : 0xe2efff,
    roughness: 0.68,
  });
  disposables.push(trunkGeo, cone1Geo, cone2Geo, cone3Geo, trunkMat, pineMat, snowCapPineMat);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const cone1Inst = new THREE.InstancedMesh(cone1Geo, pineMat, treeCount);
  const cone2Inst = new THREE.InstancedMesh(cone2Geo, pineMat, treeCount);
  const cone3Inst = new THREE.InstancedMesh(cone3Geo, snowCapPineMat, treeCount);
  cone1Inst.castShadow = true;
  cone2Inst.castShadow = true;
  cone3Inst.castShadow = true;

  const tintColor = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const z = (i / treeCount) * (trackLength + 90) + (rng() - 0.5) * 14;
    const side = i % 2 === 0 ? 1 : -1;
    const offset = TRACK_HALF_WIDTH + 2.0 + rng() * 24;
    const cx = trackCenterX(Math.max(0, z), curve);
    const wx = cx + side * offset;
    const cliffDist = offset - TRACK_HALF_WIDTH;
    const wy = trackElevationY(z, curve) + 1.85 + Math.pow(cliffDist * 0.24, 1.38) * 2.75;
    const scale = 0.88 + rng() * 0.62;

    dummy.position.set(wx, wy, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(i, dummy.matrix);
    cone1Inst.setMatrixAt(i, dummy.matrix);
    cone2Inst.setMatrixAt(i, dummy.matrix);
    cone3Inst.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(0.42 + (rng() - 0.5) * 0.04, 0.44, 0.19 + rng() * 0.08);
    cone1Inst.setColorAt(i, tintColor);
    cone2Inst.setColorAt(i, tintColor);
  }
  trunkInst.computeBoundingSphere();
  cone1Inst.computeBoundingSphere();
  cone2Inst.computeBoundingSphere();
  cone3Inst.computeBoundingSphere();
  group.add(trunkInst, cone1Inst, cone2Inst, cone3Inst);

  // 5. Slalom Gate Flags lining track shoulders
  const gateCount = 48;
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8);
  poleGeo.translate(0, 1.3, 0);
  const flagGeo = new THREE.BoxGeometry(0.75, 0.46, 0.04);
  flagGeo.translate(0.38, 2.25, 0);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: trackId === 'aurora' ? 0x1e293b : 0x000000,
    roughness: 0.5,
  });
  disposables.push(poleGeo, flagGeo, poleMat, flagMat);

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, gateCount);
  const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, gateCount);
  poleInst.castShadow = true;

  for (let i = 0; i < gateCount; i++) {
    const z = 50 + (i / gateCount) * (trackLength - 90);
    const side = i % 2 === 0 ? 1 : -1;
    const localX = side * (TRACK_HALF_WIDTH - 1.4);
    const cx = trackCenterX(z, curve);
    const wx = cx + localX;
    const wy = trackElevationY(z, curve) + Math.pow(Math.abs(localX) / TRACK_HALF_WIDTH, 2.4) * 1.95;

    dummy.position.set(wx, wy, z);
    dummy.rotation.set(0, side > 0 ? Math.PI : 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    flagInst.setMatrixAt(i, dummy.matrix);

    tintColor.setHex(i % 2 === 0 ? 0xef4444 : 0x0ea5e9);
    flagInst.setColorAt(i, tintColor);
  }
  poleInst.computeBoundingSphere();
  flagInst.computeBoundingSphere();
  group.add(poleInst, flagInst);

  // 6. Ski Jump Ramps
  const ramps: JumpRamp[] = [];
  const rampGeo = new THREE.BoxGeometry(4.4, 0.65, 6.4);
  const rampMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    emissive: 0x0284c7,
    emissiveIntensity: trackId === 'aurora' ? 0.75 : 0.4,
    roughness: 0.25,
    metalness: 0.25,
    clearcoat: 0.7,
  });
  const rampTrimGeo = new THREE.BoxGeometry(4.55, 0.18, 0.72);
  const rampTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const railGeo = new THREE.BoxGeometry(0.18, 0.38, 6.45);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  disposables.push(rampGeo, rampMat, rampTrimGeo, rampTrimMat, railGeo, railMat);

  for (let rz = 270; rz < trackLength - 180; rz += cfg.rampSpacing) {
    const cx = trackCenterX(rz, curve);
    const rx = (rng() - 0.5) * 11;
    const wx = cx + rx;
    const wy = trackElevationY(rz, curve) + Math.pow(Math.abs(rx) / TRACK_HALF_WIDTH, 2.4) * 1.95;

    const rampGroup = new THREE.Group();
    rampGroup.position.set(wx, wy + 0.18, rz);
    rampGroup.rotation.x = -0.32;

    const deck = new THREE.Mesh(rampGeo, rampMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    rampGroup.add(deck);

    [-2.2, 2.2].forEach((sx) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(sx, 0.36, 0);
      rampGroup.add(rail);
    });

    [-1.4, 0.6, 2.65].forEach((cz) => {
      const lip = new THREE.Mesh(rampTrimGeo, rampTrimMat);
      lip.position.set(0, 0.33, cz);
      rampGroup.add(lip);
    });

    group.add(rampGroup);
    ramps.push({
      z: rz,
      x: wx,
      width: 4.5,
      length: 6.5,
      height: 1.5,
    });
  }

  // 7. Snow-Capped Granite Boulders
  const rocks: ObstacleRock[] = [];
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 1);
  const rockCapGeo = new THREE.SphereGeometry(0.88, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const rockCapMat = new THREE.MeshStandardMaterial({
    color: trackId === 'aurora' ? 0xcbe4ff : 0xf1f5f9,
    roughness: 0.7,
    metalness: 0.02,
    flatShading: true,
  });

  const rockCount = cfg.rockCount;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const rockCapInst = new THREE.InstancedMesh(rockCapGeo, rockCapMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockCapInst.castShadow = true;
  disposables.push(rockGeo, rockCapGeo, rockMat, rockCapMat);

  let placedRocks = 0;
  for (let attempt = 0; attempt < 260 && placedRocks < rockCount; attempt++) {
    const z = 140 + rng() * (trackLength - 240);
    if (ramps.some((r) => Math.abs(r.z - z) < 28)) continue;

    const cx = trackCenterX(z, curve);
    const rutX = iceRutOffsetX(z, curve);
    let localX = (rng() - 0.5) * (TRACK_HALF_WIDTH * 1.65);
    if (Math.abs(localX - rutX) < 2.2) {
      localX += localX >= rutX ? 3.2 : -3.2;
    }
    const wx = cx + localX;
    const wy = trackElevationY(z, curve) + Math.pow(Math.abs(localX) / TRACK_HALF_WIDTH, 2.4) * 1.95;
    const scale = 0.85 + rng() * 0.55;

    dummy.position.set(wx, wy + 0.55 * scale, z);
    dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
    dummy.scale.set(scale * 1.15, scale * 0.85, scale);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);

    dummy.position.set(wx, wy + 0.82 * scale, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(scale * 1.05, scale * 0.58, scale * 0.95);
    dummy.updateMatrix();
    rockCapInst.setMatrixAt(placedRocks, dummy.matrix);

    tintColor.setHex(rng() > 0.4 ? 0x64748b : 0x475569);
    rockInst.setColorAt(placedRocks, tintColor);

    rocks.push({
      z,
      x: wx,
      radius: 1.08 * scale,
      hit: false,
      nearMissed: false,
    });
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockCapInst.count = placedRocks;
  rockInst.computeBoundingSphere();
  rockCapInst.computeBoundingSphere();
  group.add(rockInst, rockCapInst);

  // 8. Gold FROST Coins & Cyan Crystals
  const collectibles: CollectibleItem[] = [];
  const coinGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.15, 16);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: trackId === 'aurora' ? 0.85 : 0.55,
    metalness: 0.9,
    roughness: 0.14,
    clearcoat: 0.8,
  });

  const crystalGeo = new THREE.OctahedronGeometry(0.66, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: trackId === 'aurora' ? 0x2dd4bf : 0x38bdf8,
    emissive: trackId === 'aurora' ? 0x0d9488 : 0x0284c7,
    emissiveIntensity: trackId === 'aurora' ? 1.15 : 0.75,
    metalness: 0.25,
    roughness: 0.08,
    clearcoat: 1.0,
    iridescence: 0.6,
  });

  const maxCoins = 72;
  const maxCrystals = 28;
  const coinInstanced = new THREE.InstancedMesh(coinGeo, coinMat, maxCoins);
  const crystalInstanced = new THREE.InstancedMesh(crystalGeo, crystalMat, maxCrystals);
  disposables.push(coinGeo, coinMat, crystalGeo, crystalMat);

  let coinIdx = 0;
  let crystalIdx = 0;

  for (let z = 95; z < trackLength - 80 && coinIdx < maxCoins; z += 42) {
    const cx = trackCenterX(z, curve);
    const nearRamp = ramps.find((r) => Math.abs(r.z + 10 - z) < 12);
    const localX = nearRamp ? nearRamp.x - cx : iceRutOffsetX(z, curve) + (rng() - 0.5) * 3.5;
    const wx = cx + localX;
    const baseY = trackElevationY(z, curve) + Math.pow(Math.abs(localX) / TRACK_HALF_WIDTH, 2.4) * 1.95;
    const wy = nearRamp ? baseY + 3.4 : baseY + 0.95;

    dummy.position.set(wx, wy, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coinInstanced.setMatrixAt(coinIdx, dummy.matrix);

    collectibles.push({
      id: collectibles.length,
      kind: 'coin',
      z,
      x: wx,
      y: wy,
      collected: false,
      meshIndex: coinIdx,
    });
    coinIdx++;
  }

  for (let z = 180; z < trackLength - 120 && crystalIdx < maxCrystals; z += 108) {
    const cx = trackCenterX(z, curve);
    const localX = iceRutOffsetX(z, curve);
    const wx = cx + localX;
    const wy = trackElevationY(z, curve) + Math.pow(Math.abs(localX) / TRACK_HALF_WIDTH, 2.4) * 1.95 + 1.1;

    dummy.position.set(wx, wy, z);
    dummy.rotation.set(0.3, 0, 0.2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crystalInstanced.setMatrixAt(crystalIdx, dummy.matrix);

    collectibles.push({
      id: collectibles.length,
      kind: 'crystal',
      z,
      x: wx,
      y: wy,
      collected: false,
      meshIndex: crystalIdx,
    });
    crystalIdx++;
  }

  coinInstanced.count = coinIdx;
  crystalInstanced.count = crystalIdx;
  coinInstanced.frustumCulled = false;
  crystalInstanced.frustumCulled = false;
  group.add(coinInstanced, crystalInstanced);

  // 9. Finish Archway
  const finCx = trackCenterX(trackLength, curve);
  const finY = trackElevationY(trackLength, curve);
  const archGroup = new THREE.Group();
  archGroup.position.set(finCx, finY, trackLength);

  const postGeo = new THREE.CylinderGeometry(0.42, 0.48, 8.6, 12);
  const postMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.6,
  });
  const bannerGeo = new THREE.BoxGeometry(27, 2.3, 0.72);
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const finLineGeo = new THREE.PlaneGeometry(25, 1.8);
  finLineGeo.rotateX(-Math.PI / 2);
  const finLineMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  disposables.push(postGeo, postMat, bannerGeo, bannerMat, finLineGeo, finLineMat);

  [-13, 13].forEach((px) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, 4.3, 0);
    post.castShadow = true;
    archGroup.add(post);
  });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 7.9, 0);
  archGroup.add(banner);

  const finLine = new THREE.Mesh(finLineGeo, finLineMat);
  finLine.position.set(0, 0.14, 0);
  archGroup.add(finLine);

  group.add(archGroup);

  // 10. Slalom Speed Gates
  const speedGates: SpeedGate[] = [];
  const sgPillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 3.6, 10);
  const sgCrossGeo = new THREE.BoxGeometry(5.0, 0.28, 0.24);
  const sgMat = new THREE.MeshStandardMaterial({
    color: trackId === 'aurora' ? 0x2dd4bf : 0x22d3ee,
    emissive: trackId === 'aurora' ? 0x14b8a6 : 0x06b6d4,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  disposables.push(sgPillarGeo, sgCrossGeo, sgMat);

  for (let gz = 370; gz <= trackLength - 220; gz += 340) {
    const cx = trackCenterX(gz, curve);
    const localX = (rng() - 0.5) * 14;
    const wx = cx + localX;
    const wy = trackElevationY(gz, curve) + Math.pow(Math.abs(localX) / TRACK_HALF_WIDTH, 2.4) * 1.95;

    const gateGroup = new THREE.Group();
    gateGroup.position.set(wx, wy, gz);

    [-2.4, 2.4].forEach((px) => {
      const p = new THREE.Mesh(sgPillarGeo, sgMat);
      p.position.set(px, 1.8, 0);
      gateGroup.add(p);
    });
    const topBar = new THREE.Mesh(sgCrossGeo, sgMat);
    topBar.position.set(0, 3.6, 0);
    gateGroup.add(topBar);

    group.add(gateGroup);
    speedGates.push({ z: gz, x: wx, halfWidth: 2.55, passed: false });
  }

  return {
    group,
    curve,
    trackLength,
    rocks,
    ramps,
    speedGates,
    collectibles,
    coinInstanced,
    crystalInstanced,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
