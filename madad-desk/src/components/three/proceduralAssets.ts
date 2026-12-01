import * as THREE from 'three';

export interface DistrictTelemetryNode {
  id: string;
  nameEn: string;
  nameUr: string;
  angleRad: number;
  radius: number;
  status: 'verified' | 'watch' | 'alert';
  approvedCases: number;
  scamsBlocked: number;
  activeHelpers: number;
  summaryEn: string;
  summaryUr: string;
}

export const DISTRICT_NODES: DistrictTelemetryNode[] = [
  {
    id: 'karachi-south',
    nameEn: 'Karachi South Hub',
    nameUr: 'کراچی ساؤتھ مرکز',
    angleRad: 0.25,
    radius: 6.8,
    status: 'verified',
    approvedCases: 1420,
    scamsBlocked: 89,
    activeHelpers: 18,
    summaryEn: 'High digital payout verification rate with active shared-phone helper kiosks.',
    summaryUr: 'مشترکہ فون ہیلپر ڈیسک کے ساتھ تیز اور محفوظ امدادی تصدیق۔',
  },
  {
    id: 'lahore',
    nameEn: 'Lahore Central Node',
    nameUr: 'لاہور سنٹرل نوڈ',
    angleRad: 1.52,
    radius: 7.2,
    status: 'alert',
    approvedCases: 1185,
    scamsBlocked: 214,
    activeHelpers: 14,
    summaryEn: 'Elevated fake-8171 SMS activity intercepted; officer human-review queue active.',
    summaryUr: 'جعلی 8171 ایس ایم ایس کی روک تھام اور افسران کا خصوصی جائزہ جاری ہے۔',
  },
  {
    id: 'multan',
    nameEn: 'Multan Field Desk',
    nameUr: 'ملتان فیلڈ ڈیسک',
    angleRad: 2.75,
    radius: 6.5,
    status: 'watch',
    approvedCases: 760,
    scamsBlocked: 52,
    activeHelpers: 11,
    summaryEn: 'Proof-request follow-ups running with offline-first community sync.',
    summaryUr: 'آف لائن کمیونٹی سنک کے ذریعے دستاویزات کی تصدیق جاری ہے۔',
  },
  {
    id: 'quetta',
    nameEn: 'Quetta Relief Beacon',
    nameUr: 'کوئٹہ امدادی مرکز',
    angleRad: 4.02,
    radius: 7.0,
    status: 'verified',
    approvedCases: 540,
    scamsBlocked: 31,
    activeHelpers: 9,
    summaryEn: 'Solar-backed kiosk online with bilingual Urdu voice guidance.',
    summaryUr: 'شمسی توانائی اور اردو صوتی رہنمائی کے ساتھ فعال ڈیسک۔',
  },
  {
    id: 'peshawar',
    nameEn: 'Peshawar Hub',
    nameUr: 'پشاور مرکز',
    angleRad: 5.25,
    radius: 6.7,
    status: 'watch',
    approvedCases: 890,
    scamsBlocked: 64,
    activeHelpers: 12,
    summaryEn: 'Signed QR relief slips verified across mobile community clinics.',
    summaryUr: 'موبائل کلینکس میں دستخط شدہ کیو آر سلپس کی تصدیق جاری ہے۔',
  },
];

function groundGroupToZero(group: THREE.Object3D): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (Number.isFinite(box.min.y)) {
    group.position.y -= box.min.y;
  }
}

export function createPlazaTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  ctx.fillStyle = '#ddd3c0';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric civic courtyard rings & sandstone tile joints
  const cx = size / 2;
  const cy = size / 2;
  ctx.strokeStyle = 'rgba(130, 118, 98, 0.28)';
  ctx.lineWidth = 2;
  for (let r = 48; r <= 240; r += 48) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let a = 0; a < 12; a++) {
    const theta = (a / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(theta) * 48, cy + Math.sin(theta) * 48);
    ctx.lineTo(cx + Math.cos(theta) * 246, cy + Math.sin(theta) * 246);
    ctx.stroke();
  }

  // Deterministic mineral speckle grain (no external textures)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const shade = Math.floor(175 + rand() * 55);
    ctx.fillStyle = `rgba(${shade}, ${shade - 10}, ${shade - 24}, 0.28)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = Math.min(8, maxAnisotropy);
  albedo.needsUpdate = true;

  // Linear roughness variation map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.floor(185 + rand() * 55);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(x, y, 3, 3);
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = Math.min(4, maxAnisotropy);
  roughnessMap.needsUpdate = true;

  return { albedo, roughnessMap };
}

export function createKioskScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#102b23');
  grad.addColorStop(1, '#194236');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#b77b50';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 296);

  ctx.fillStyle = '#f4efe5';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('MADAD DESK · 8171', 34, 72);

  ctx.fillStyle = '#8ad4ad';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('VERIFIED RELIEF & ANTI-SCAM HUB', 34, 108);

  // Mock QR matrix block
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(34, 140, 124, 124);
  ctx.fillStyle = '#17372e';
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      if ((r + c) % 2 === 0 || (r < 2 && c < 2) || (r > 4 && c < 2)) {
        ctx.fillRect(46 + c * 14, 152 + r * 14, 10, 10);
      }
    }
  }

  // Telemetry bars
  ctx.fillStyle = '#dce6da';
  ctx.font = '18px monospace';
  ctx.fillText('AUTO-VERIFY  91%', 186, 174);
  ctx.fillText('VOICE UR/EN  READY', 186, 212);
  ctx.fillText('CRYPTO QR    ACTIVE', 186, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(18, 28, 24, 0.45)');
  grad.addColorStop(0.55, 'rgba(18, 28, 24, 0.18)');
  grad.addColorStop(1, 'rgba(18, 28, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export interface PavilionAssembly {
  root: THREE.Group;
  canopyGroup: THREE.Group;
  dishPivot: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  kioskMat: THREE.MeshStandardMaterial;
}

export function buildReliefPavilionGroup(
  screenTex: THREE.CanvasTexture
): PavilionAssembly {
  const root = new THREE.Group();
  root.name = 'hub-pavilion';

  // Calibrated PBR material contrast (matte stone >= 0.85, copper 0.28, glass 0.10)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dccb,
    roughness: 0.88,
    metalness: 0.04,
  });
  const forestTrimMat = new THREE.MeshStandardMaterial({
    color: 0x17372e,
    roughness: 0.62,
    metalness: 0.14,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb77b50,
    roughness: 0.28,
    metalness: 0.86,
  });
  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8c3,
    roughness: 0.34,
    metalness: 0.78,
  });
  const solarGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x193848,
    roughness: 0.1,
    metalness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x2f8f66,
    emissive: 0x1e6b4a,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.35,
  });
  const kioskMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0x1d4d3a,
    emissiveMap: screenTex,
    emissiveIntensity: 0.7,
    roughness: 0.22,
    metalness: 0.1,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x52c788,
    emissive: 0x2e9e62,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.2,
  });

  // 1. Beveled octagonal plinth via ExtrudeGeometry
  const octShape = new THREE.Shape();
  const octRadius = 2.65;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * octRadius;
    const y = Math.sin(a) * octRadius;
    if (i === 0) octShape.moveTo(x, y);
    else octShape.lineTo(x, y);
  }
  octShape.closePath();

  const plinthGeo = new THREE.ExtrudeGeometry(octShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.userData = { inspectId: 'hub-center' };
  root.add(plinth);

  // 2. Inner raised brass-edged deck + accessibility ramp
  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.14, 8), forestTrimMat);
  innerDeck.position.y = 0.4;
  innerDeck.rotation.y = Math.PI / 8;
  innerDeck.castShadow = true;
  innerDeck.receiveShadow = true;
  innerDeck.userData = { inspectId: 'hub-center' };
  root.add(innerDeck);

  const rampGeo = new THREE.BoxGeometry(1.1, 0.12, 0.88);
  const ramp = new THREE.Mesh(rampGeo, copperMat);
  ramp.position.set(0, 0.22, 2.35);
  ramp.rotation.x = 0.22;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  ramp.userData = { inspectId: 'hub-center' };
  root.add(ramp);

  // 3. Kiosk Console Stand + Bilingual Screen + Acoustic Lathe Hood
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.56), forestTrimMat);
  stand.position.set(0, 1.12, 0.35);
  stand.castShadow = true;
  stand.receiveShadow = true;
  stand.userData = { inspectId: 'hub-center' };
  root.add(stand);

  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.58), kioskMat);
  screenMesh.position.set(0, 1.34, 0.64);
  screenMesh.userData = { inspectId: 'hub-center' };
  root.add(screenMesh);

  const qrPad = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.28), copperMat);
  qrPad.position.set(0, 0.92, 0.72);
  qrPad.rotation.x = 0.18;
  qrPad.castShadow = true;
  qrPad.userData = { inspectId: 'hub-center' };
  root.add(qrPad);

  // 4. Encrypted Server Core (revealed on cutaway / explode)
  const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 16), coreMat);
  coreMesh.position.set(0, 0.95, -0.55);
  coreMesh.castShadow = true;
  coreMesh.userData = { inspectId: 'hub-center' };
  root.add(coreMesh);

  const coreCollar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 10, 24), copperMat);
  coreCollar.rotation.x = Math.PI / 2;
  coreCollar.position.set(0, 1.15, -0.55);
  root.add(coreCollar);

  // 5. Four Corner Architectural Columns
  const colPositions: [number, number][] = [
    [-1.55, -1.55],
    [1.55, -1.55],
    [-1.55, 1.55],
    [1.55, 1.55],
  ];
  for (const [cx, cz] of colPositions) {
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 8), copperMat);
    colBase.position.set(cx, 0.56, cz);
    colBase.castShadow = true;
    root.add(colBase);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.25, 12), aluminumMat);
    shaft.position.set(cx, 1.75, cz);
    shaft.castShadow = true;
    shaft.userData = { inspectId: 'hub-center' };
    root.add(shaft);
  }

  // 6. Canopy Assembly (Lifts during Exploded Cutaway inspection!)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 2.95, 0);

  const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 3.8), forestTrimMat);
  roofFrame.castShadow = true;
  roofFrame.receiveShadow = true;
  roofFrame.userData = { inspectId: 'hub-center' };
  canopyGroup.add(roofFrame);

  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.08, 3.35), solarGlassMat);
  solarPanel.position.y = 0.16;
  solarPanel.rotation.x = -0.14;
  solarPanel.castShadow = true;
  solarPanel.userData = { inspectId: 'hub-center' };
  canopyGroup.add(solarPanel);

  // Copper framing bars across solar glass
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.04, 0.05), copperMat);
    bar.position.set(0, 0.21 - i * 0.14, i * 1.0);
    bar.rotation.x = -0.14;
    canopyGroup.add(bar);
  }

  // 7. Rooftop Parabolic Satellite Telemetry Dish (LatheGeometry)
  const dishPivot = new THREE.Group();
  dishPivot.position.set(0.85, 0.34, -0.75);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.55, 10), aluminumMat);
  mast.position.y = 0.25;
  mast.castShadow = true;
  dishPivot.add(mast);

  const dishPoints = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.22, 0.04),
    new THREE.Vector2(0.45, 0.14),
    new THREE.Vector2(0.62, 0.3),
    new THREE.Vector2(0.64, 0.32),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPoints, 24);
  const dish = new THREE.Mesh(dishGeo, aluminumMat);
  dish.position.y = 0.52;
  dish.rotation.x = 0.55;
  dish.castShadow = true;
  dish.userData = { inspectId: 'hub-center' };
  dishPivot.add(dish);

  const feedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.38, 8), copperMat);
  feedHorn.position.set(0, 0.72, 0.22);
  feedHorn.rotation.x = 0.55;
  dishPivot.add(feedHorn);

  const beaconOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), beaconMat);
  beaconOrb.position.set(0, 0.92, 0.34);
  dishPivot.add(beaconOrb);

  canopyGroup.add(dishPivot);
  root.add(canopyGroup);

  groundGroupToZero(root);

  return {
    root,
    canopyGroup,
    dishPivot,
    beaconMat,
    coreMat,
    kioskMat,
  };
}

export interface DistrictNodeAssembly {
  node: DistrictTelemetryNode;
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  worldPos: THREE.Vector3;
}

export function buildDistrictNodeGroup(
  node: DistrictTelemetryNode
): DistrictNodeAssembly {
  const group = new THREE.Group();
  const x = Math.cos(node.angleRad) * node.radius;
  const z = Math.sin(node.angleRad) * node.radius;
  group.position.set(x, 0, z);

  const statusColor =
    node.status === 'verified'
      ? 0x2e9e62
      : node.status === 'alert'
        ? 0xd65a47
        : 0xd49546;

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xd8cebc,
    roughness: 0.85,
    metalness: 0.05,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb77b50,
    roughness: 0.28,
    metalness: 0.85,
  });
  const columnMat = new THREE.MeshStandardMaterial({
    color: 0x17372e,
    roughness: 0.52,
    metalness: 0.2,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    emissive: statusColor,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.25,
  });

  // 1. Hex plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.18, 6), baseMat);
  plinth.position.y = 0.09;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.userData = { inspectId: node.id };
  group.add(plinth);

  // 2. Brass ring collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 12), copperMat);
  collar.position.y = 0.24;
  collar.castShadow = true;
  collar.userData = { inspectId: node.id };
  group.add(collar);

  // 3. Tapered column
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.05, 10), columnMat);
  column.position.y = 0.82;
  column.castShadow = true;
  column.userData = { inspectId: node.id };
  group.add(column);

  // 4. Faceted status beacon crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
  crystal.position.y = 1.62;
  crystal.castShadow = true;
  crystal.userData = { inspectId: node.id };
  group.add(crystal);

  // 5. Halo ring around beacon
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 8, 24), copperMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.62;
  ring.userData = { inspectId: node.id };
  group.add(ring);

  groundGroupToZero(group);

  return {
    node,
    group,
    crystal,
    crystalMat,
    worldPos: new THREE.Vector3(x, 1.62, z),
  };
}

export interface NetworkArcAssembly {
  curve: THREE.CatmullRomCurve3;
  tube: THREE.Mesh;
  shuttle: THREE.Mesh;
  speed: number;
  phase: number;
}

export function buildNetworkArc(
  start: THREE.Vector3,
  end: THREE.Vector3,
  status: DistrictTelemetryNode['status'],
  index: number
): NetworkArcAssembly {
  const mid = start.clone().lerp(end, 0.5);
  mid.y += 1.9 + (index % 2) * 0.45;
  const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);

  const arcColor =
    status === 'verified' ? 0x4fb880 : status === 'alert' ? 0xe06a56 : 0xdda14f;

  const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.032, 8, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: arcColor,
    emissive: arcColor,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  const tube = new THREE.Mesh(tubeGeo, tubeMat);

  const shuttleGeo = new THREE.SphereGeometry(0.095, 12, 12);
  const shuttleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: arcColor,
    emissiveIntensity: 1.15,
    roughness: 0.15,
  });
  const shuttle = new THREE.Mesh(shuttleGeo, shuttleMat);

  return {
    curve,
    tube,
    shuttle,
    speed: 0.22 + index * 0.035,
    phase: index * 0.19,
  };
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach(disposeSingleMaterial);
    } else if (mat) {
      disposeSingleMaterial(mat);
    }
  });
}

function disposeSingleMaterial(mat: THREE.Material): void {
  const anyMat = mat as unknown as Record<string, unknown>;
  const mapKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'bumpMap',
    'alphaMap',
  ];
  for (const key of mapKeys) {
    const tex = anyMat[key];
    if (tex && typeof (tex as THREE.Texture).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}
