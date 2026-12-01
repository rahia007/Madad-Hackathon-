import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  MapPin,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { Lang } from '../../lib/i18n.ts';
import {
  buildDistrictNodeGroup,
  buildNetworkArc,
  buildReliefPavilionGroup,
  createContactShadowTexture,
  createKioskScreenTexture,
  createPlazaTextures,
  disposeObjectTree,
  DISTRICT_NODES,
  DistrictNodeAssembly,
  DistrictTelemetryNode,
  NetworkArcAssembly,
} from './proceduralAssets.ts';

interface ReliefHubSceneProps {
  lang: Lang;
  onClose: () => void;
  onJumpToTab?: (tab: string) => void;
}

type CameraPreset = 'overview' | 'kiosk' | 'rooftop' | 'network';
type LightingMode = 'daylight' | 'sunset' | 'night';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; labelEn: string; labelUr: string }
> = {
  overview: {
    pos: [10.5, 7.2, 11.4],
    target: [0, 1.4, 0],
    labelEn: 'Overview',
    labelUr: 'مکمل منظر',
  },
  kiosk: {
    pos: [1.6, 2.25, 5.2],
    target: [0, 1.35, 0.35],
    labelEn: 'Kiosk Entry',
    labelUr: 'کیوسک ڈیسک',
  },
  rooftop: {
    pos: [4.6, 5.1, -4.4],
    target: [0.3, 3.3, -0.3],
    labelEn: 'Solar & Dish',
    labelUr: 'سولر اور ڈش',
  },
  network: {
    pos: [0.2, 13.8, 12.6],
    target: [0, 0.8, 0],
    labelEn: 'District Ring',
    labelUr: 'ضلعی نیٹ ورک',
  },
};

const LIGHTING_PRESETS: Record<
  LightingMode,
  {
    bgHex: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    fogDensity: number;
    exposure: number;
    labelEn: string;
    labelUr: string;
  }
> = {
  daylight: {
    bgHex: 0xd8e2dc,
    sunColor: 0xfff3de,
    sunIntensity: 2.35,
    sunPos: [9, 14, 8],
    hemiSky: 0xddecf7,
    hemiGround: 0x7c725e,
    hemiIntensity: 0.72,
    fogDensity: 0.014,
    exposure: 1.05,
    labelEn: 'Daylight',
    labelUr: 'دن کی روشنی',
  },
  sunset: {
    bgHex: 0x2d2422,
    sunColor: 0xffaa66,
    sunIntensity: 2.55,
    sunPos: [-12, 6.2, 8],
    hemiSky: 0xd98a6c,
    hemiGround: 0x3b302a,
    hemiIntensity: 0.62,
    fogDensity: 0.017,
    exposure: 1.08,
    labelEn: 'Golden Hour',
    labelUr: 'شام',
  },
  night: {
    bgHex: 0x101c18,
    sunColor: 0x9ec0e8,
    sunIntensity: 1.15,
    sunPos: [7, 13, -7],
    hemiSky: 0x416478,
    hemiGround: 0x17241e,
    hemiIntensity: 0.48,
    fogDensity: 0.02,
    exposure: 1.0,
    labelEn: 'Night Watch',
    labelUr: 'رات کا پہرہ',
  },
};

export const ReliefHubScene: React.FC<ReliefHubSceneProps> = ({
  lang,
  onClose,
  onJumpToTab,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [lighting, setLighting] = useState<LightingMode>('daylight');
  const [exploded, setExploded] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [selectedNode, setSelectedNode] = useState<DistrictTelemetryNode | null>(
    DISTRICT_NODES[0]
  );

  // Refs synced into the WebGL controller without re-creating the scene
  const explodedRef = useRef(false);
  const lightingRef = useRef<LightingMode>('daylight');
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });
  const triggerRenderRef = useRef<() => void>(() => {});
  const applyLightingRef = useRef<(mode: LightingMode) => void>(() => {});

  useEffect(() => {
    explodedRef.current = exploded;
    triggerRenderRef.current();
  }, [exploded]);

  useEffect(() => {
    lightingRef.current = lighting;
    applyLightingRef.current(lighting);
    triggerRenderRef.current();
  }, [lighting]);

  const selectCameraPreset = (next: CameraPreset) => {
    setPreset(next);
    const cfg = CAMERA_PRESETS[next];
    cameraGoalRef.current.pos.set(...cfg.pos);
    cameraGoalRef.current.target.set(...cfg.target);
    cameraGoalRef.current.active = true;
    triggerRenderRef.current();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!probeGl) {
        setWebglUnavailable(true);
        return;
      }
      const debugInfo = probeGl.getExtension('WEBGL_debug_renderer_info');
      const glName = debugInfo
        ? String(probeGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
        : String(probeGl.getParameter(probeGl.RENDERER));
      const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(glName);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = LIGHTING_PRESETS.daylight.exposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglUnavailable(true);
      };
      const handleContextRestored = () => {
        setWebglUnavailable(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const initialLight = LIGHTING_PRESETS[lightingRef.current];
      scene.background = new THREE.Color(initialLight.bgHex);
      scene.fog = new THREE.FogExp2(initialLight.bgHex, initialLight.fogDensity);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.65;

      const camera = new THREE.PerspectiveCamera(
        45,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        120
      );
      camera.position.set(...CAMERA_PRESETS.overview.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI * 0.465;
      controls.minDistance = 4.2;
      controls.maxDistance = 24;
      controls.target.set(...CAMERA_PRESETS.overview.target);
      controls.update();

      // Cancel preset animation if user manually interacts
      const cancelCameraGoal = () => {
        cameraGoalRef.current.active = false;
      };
      controls.addEventListener('start', cancelCameraGoal);

      // Lighting rig
      const hemiLight = new THREE.HemisphereLight(
        initialLight.hemiSky,
        initialLight.hemiGround,
        initialLight.hemiIntensity
      );
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(
        initialLight.sunColor,
        initialLight.sunIntensity
      );
      sunLight.position.set(...initialLight.sunPos);
      sunLight.castShadow = true;
      const shadowSize = isSoftwareGl ? 512 : 1024;
      sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      sunLight.shadow.camera.left = -12;
      sunLight.shadow.camera.right = 12;
      sunLight.shadow.camera.top = 12;
      sunLight.shadow.camera.bottom = -12;
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 42;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
      scene.add(sunLight);

      const kioskFillLight = new THREE.PointLight(0x88dfb0, 1.1, 6.5);
      kioskFillLight.position.set(0, 1.85, 0.85);
      scene.add(kioskFillLight);

      // Ground Courtyard Terrain + Outer Landscape
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const { albedo: plazaAlbedo, roughnessMap: plazaRough } =
        createPlazaTextures(maxAniso);

      const groundGroup = new THREE.Group();
      const courtyardGeo = new THREE.CylinderGeometry(10.5, 11.2, 0.25, 48);
      const courtyardMat = new THREE.MeshStandardMaterial({
        map: plazaAlbedo,
        roughnessMap: plazaRough,
        roughness: 0.9,
        metalness: 0.04,
      });
      const courtyard = new THREE.Mesh(courtyardGeo, courtyardMat);
      courtyard.position.y = -0.125;
      courtyard.receiveShadow = true;
      groundGroup.add(courtyard);

      const outerTerrainGeo = new THREE.CircleGeometry(64, 48);
      outerTerrainGeo.rotateX(-Math.PI / 2);
      const outerTerrainMat = new THREE.MeshStandardMaterial({
        color: 0xc2b8a3,
        roughness: 0.95,
        metalness: 0.0,
      });
      const outerTerrain = new THREE.Mesh(outerTerrainGeo, outerTerrainMat);
      outerTerrain.position.y = -0.255;
      outerTerrain.receiveShadow = true;
      groundGroup.add(outerTerrain);
      scene.add(groundGroup);

      // Soft radial contact shadow under central pavilion
      const shadowTex = createContactShadowTexture();
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 7.2),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.72,
        })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.004;
      scene.add(contactShadow);

      // Central Hero Pavilion Assembly
      const screenTex = createKioskScreenTexture();
      const pavilion = buildReliefPavilionGroup(screenTex);
      scene.add(pavilion.root);

      // District Nodes + Network Arcs
      const districtAssemblies: DistrictNodeAssembly[] = [];
      const arcs: NetworkArcAssembly[] = [];
      const inspectableObjects: THREE.Object3D[] = [pavilion.root];

      const hubAnchor = new THREE.Vector3(0.85, 3.55, -0.75);
      DISTRICT_NODES.forEach((node, idx) => {
        const asm = buildDistrictNodeGroup(node);
        scene.add(asm.group);
        districtAssemblies.push(asm);
        inspectableObjects.push(asm.group);

        const arc = buildNetworkArc(hubAnchor, asm.worldPos, node.status, idx);
        scene.add(arc.tube);
        scene.add(arc.shuttle);
        arcs.push(arc);
      });

      // Apply lighting preset dynamically
      applyLightingRef.current = (mode: LightingMode) => {
        const cfg = LIGHTING_PRESETS[mode];
        if (scene.background instanceof THREE.Color) {
          scene.background.setHex(cfg.bgHex);
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(cfg.bgHex);
          scene.fog.density = cfg.fogDensity;
        }
        sunLight.color.setHex(cfg.sunColor);
        sunLight.intensity = cfg.sunIntensity;
        sunLight.position.set(...cfg.sunPos);
        hemiLight.color.setHex(cfg.hemiSky);
        hemiLight.groundColor.setHex(cfg.hemiGround);
        hemiLight.intensity = cfg.hemiIntensity;
        renderer.toneMappingExposure = cfg.exposure;
        kioskFillLight.intensity = mode === 'night' ? 2.4 : mode === 'sunset' ? 1.5 : 1.0;
        pavilion.kioskMat.emissiveIntensity = mode === 'night' ? 1.1 : 0.7;
        pavilion.coreMat.emissiveIntensity = mode === 'night' ? 1.35 : 0.85;
      };
      applyLightingRef.current(lightingRef.current);

      // Raycasting + Pointer interaction (pre-allocated scratch objects)
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const shuttlePos = new THREE.Vector3();
      let downX = 0;
      let downY = 0;
      let lastHoverCheck = 0;

      const computePointerNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (ev: PointerEvent) => {
        downX = ev.clientX;
        downY = ev.clientY;
      };

      const onPointerMove = (ev: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;
        computePointerNdc(ev.clientX, ev.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(inspectableObjects, true);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      };

      const onPointerUp = (ev: PointerEvent) => {
        const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        if (dist > 6) return; // Dragged camera, not a click
        computePointerNdc(ev.clientX, ev.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(inspectableObjects, true);
        if (hits.length > 0) {
          let curr: THREE.Object3D | null = hits[0].object;
          while (curr && !curr.userData?.inspectId) {
            curr = curr.parent;
          }
          const inspectId = curr?.userData?.inspectId as string | undefined;
          if (inspectId && inspectId !== 'hub-center') {
            const found = DISTRICT_NODES.find((n) => n.id === inspectId);
            if (found) {
              setSelectedNode(found);
              const targetX = Math.cos(found.angleRad) * found.radius;
              const targetZ = Math.sin(found.angleRad) * found.radius;
              cameraGoalRef.current.target.set(targetX * 0.65, 1.25, targetZ * 0.65);
              cameraGoalRef.current.pos.set(targetX * 1.45 + 2.2, 4.4, targetZ * 1.45 + 2.2);
              cameraGoalRef.current.active = true;
              triggerRenderRef.current();
            }
          } else if (inspectId === 'hub-center') {
            selectCameraPreset('kiosk');
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        triggerRenderRef.current();
      };
      window.addEventListener('resize', handleResize);

      // Coalesced render + adaptive loop (on-demand for SwiftShader / reduced-motion)
      let rafId = 0;
      let disposed = false;
      let renderRequested = false;
      let lastTime = performance.now();
      let elapsed = 0;
      const baseCanopyY = 2.95;

      const stepFrame = (now: number) => {
        rafId = 0;
        if (disposed || document.visibilityState === 'hidden') return;

        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;

        // Smooth exploded cutaway canopy animation
        const targetCanopyY = explodedRef.current ? baseCanopyY + 1.35 : baseCanopyY;
        const expFactor = 1 - Math.exp(-8 * dt);
        pavilion.canopyGroup.position.y +=
          (targetCanopyY - pavilion.canopyGroup.position.y) * expFactor;

        if (!prefersReducedMotion && !isSoftwareGl) {
          pavilion.dishPivot.rotation.y = Math.sin(elapsed * 0.45) * 0.35;
          districtAssemblies.forEach((asm, idx) => {
            asm.crystal.rotation.y = elapsed * 0.8 + idx;
            asm.crystal.position.y = 1.62 + Math.sin(elapsed * 2 + idx) * 0.05;
          });
          arcs.forEach((arc) => {
            const u = (elapsed * arc.speed + arc.phase) % 1;
            arc.curve.getPointAt(u, shuttlePos);
            arc.shuttle.position.copy(shuttlePos);
          });
        } else {
          // Deterministic resting shuttle positions for static/software-GL renders
          arcs.forEach((arc) => {
            arc.curve.getPointAt((0.35 + arc.phase) % 1, shuttlePos);
            arc.shuttle.position.copy(shuttlePos);
          });
        }

        if (cameraGoalRef.current.active) {
          const camBlend = 1 - Math.exp(-6 * dt);
          camera.position.lerp(cameraGoalRef.current.pos, camBlend);
          controls.target.lerp(cameraGoalRef.current.target, camBlend);
          if (
            camera.position.distanceTo(cameraGoalRef.current.pos) < 0.04 &&
            controls.target.distanceTo(cameraGoalRef.current.target) < 0.04
          ) {
            cameraGoalRef.current.active = false;
          }
        }

        const controlsMoved = controls.update();
        renderer.render(scene, camera);

        const stillMoving =
          cameraGoalRef.current.active ||
          controlsMoved ||
          Math.abs(targetCanopyY - pavilion.canopyGroup.position.y) > 0.005;

        if (!prefersReducedMotion && !isSoftwareGl) {
          rafId = requestAnimationFrame(stepFrame);
        } else if (stillMoving) {
          requestRender();
        }
      };

      const requestRender = () => {
        if (disposed || renderRequested) return;
        renderRequested = true;
        rafId = requestAnimationFrame((now) => {
          renderRequested = false;
          stepFrame(now);
        });
      };

      triggerRenderRef.current = requestRender;
      controls.addEventListener('change', requestRender);

      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          lastTime = performance.now();
          requestRender();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      // Initial draw
      requestRender();

      return () => {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('resize', handleResize);
        controls.removeEventListener('start', cancelCameraGoal);
        controls.removeEventListener('change', requestRender);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        disposeObjectTree(scene);
        envRT.dispose();
        roomEnv.dispose();
        pmremGenerator.dispose();
        renderer.dispose();
      };
    } catch {
      setWebglUnavailable(true);
    }
  }, []);

  const statusBadge = (status: DistrictTelemetryNode['status']) => {
    if (status === 'verified') {
      return lang === 'ur' ? 'تصدیق شدہ' : 'Verified';
    }
    if (status === 'alert') {
      return lang === 'ur' ? 'دھوکہ انتباہ' : 'Scam Watch';
    }
    return lang === 'ur' ? 'جائزہ جاری' : 'Proof Queue';
  };

  return (
    <div className="fixed inset-0 z-40 w-screen h-screen overflow-hidden bg-[#17372E] select-none">
      {/* Full-Bleed WebGL Canvas Mount */}
      {!webglUnavailable ? (
        <div ref={mountRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full flex items-center justify-center p-6 bg-[#F4EFE5] text-[#202923]">
          <div className="max-w-md rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-6 space-y-3 text-center">
            <h2 className="font-editorial text-2xl font-semibold text-[#17372E]">
              {lang === 'ur' ? '3D منظر دستیاب نہیں' : '3D WebGL Viewport Unavailable'}
            </h2>
            <p className="text-sm text-[#4A554E]">
              {lang === 'ur'
                ? 'آپ کا براؤزر فی الحال WebGL سپورٹ نہیں کر رہا۔ تمام درخواستیں اور ڈیش بورڈ معمول کے مطابق کام کر رہے ہیں۔'
                : 'Hardware or browser WebGL context could not be initialized on this device. All portal workflows remain fully active.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#17372E] px-4 py-2 text-sm font-semibold text-white"
            >
              {lang === 'ur' ? 'پورٹل پر واپس جائیں' : 'Return to Portal'}
            </button>
          </div>
        </div>
      )}

      {/* Top Overlay Header + Inspection Readout (Solid Opaque Surfaces, Zero Backdrop-Blur Over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 p-4 sm:p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#CED6CC] bg-[#FAF7F0] px-4 py-2.5 shadow-sm">
          <div>
            <h2 className="font-editorial text-base sm:text-lg font-bold text-[#17372E]">
              {lang === 'ur'
                ? 'مدد ڈیسک · 3D شہری امدادی مرکز'
                : 'Madad Desk · 3D Civic Relief Hub'}
            </h2>
            <p className="text-[11px] text-[#5A655D]">
              {lang === 'ur'
                ? 'گھمانے کے لیے ڈریگ کریں · ضلع پر کلک کر کے تفصیل دیکھیں'
                : 'Drag to orbit · Click any district node or kiosk to inspect'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#17372E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E473C]"
          >
            <X className="h-3.5 w-3.5" />
            <span>{lang === 'ur' ? 'واپس' : 'Exit 3D'}</span>
          </button>
        </div>

        {selectedNode && (
          <div className="pointer-events-auto max-w-xs rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-4 shadow-sm space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#17372E]">
                <MapPin className="h-4 w-4 text-[#B77B50] shrink-0" />
                <span className="font-semibold text-sm">
                  {lang === 'ur' ? selectedNode.nameUr : selectedNode.nameEn}
                </span>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  selectedNode.status === 'verified'
                    ? 'bg-[#DCE6DA] text-[#17372E]'
                    : selectedNode.status === 'alert'
                      ? 'bg-[#A94F40]/15 text-[#A94F40]'
                      : 'bg-[#B77B50]/15 text-[#B77B50]'
                }`}
              >
                {statusBadge(selectedNode.status)}
              </span>
            </div>

            <p className="text-xs text-[#4A554E] leading-relaxed">
              {lang === 'ur' ? selectedNode.summaryUr : selectedNode.summaryEn}
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono-tabular">
              <div className="rounded bg-white border border-[#CED6CC] p-1.5">
                <div className="text-xs font-bold text-[#17372E]">
                  {selectedNode.approvedCases}
                </div>
                <div className="text-[10px] text-[#5A655D]">
                  {lang === 'ur' ? 'منظور' : 'Approved'}
                </div>
              </div>
              <div className="rounded bg-white border border-[#CED6CC] p-1.5">
                <div className="text-xs font-bold text-[#A94F40]">
                  {selectedNode.scamsBlocked}
                </div>
                <div className="text-[10px] text-[#5A655D]">
                  {lang === 'ur' ? 'اسکیم روکے' : 'Scams'}
                </div>
              </div>
              <div className="rounded bg-white border border-[#CED6CC] p-1.5">
                <div className="text-xs font-bold text-[#B77B50]">
                  {selectedNode.activeHelpers}
                </div>
                <div className="text-[10px] text-[#5A655D]">
                  {lang === 'ur' ? 'ہیلپر' : 'Helpers'}
                </div>
              </div>
            </div>

            {onJumpToTab && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToTab(selectedNode.status === 'alert' ? 'scam' : 'apply');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#17372E] bg-white py-1.5 text-xs font-semibold text-[#17372E] hover:bg-[#DCE6DA]/50"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  {selectedNode.status === 'alert'
                    ? lang === 'ur'
                      ? 'اسکیم چیک کھولیں'
                      : 'Open Scam Check'
                    : lang === 'ur'
                      ? 'درخواست فارم کھولیں'
                      : 'Open Relief Form'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Single Compact Collapsible Bottom Control Dock (Zero Backdrop-Blur Over Canvas) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-3">
        <div className="pointer-events-auto max-w-[min(920px,94vw)] rounded-xl border border-[#CED6CC] bg-[#FAF7F0] px-3.5 py-2.5 shadow-sm">
          {dockCollapsed ? (
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#17372E]"
            >
              <ChevronUp className="h-4 w-4" />
              <span>{lang === 'ur' ? '3D کنٹرول دکھائیں' : 'Show 3D Controls'}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {/* Camera Presets */}
              <div className="flex flex-wrap items-center gap-1">
                {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCameraPreset(key)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      preset === key
                        ? 'bg-[#17372E] text-white'
                        : 'border border-[#CED6CC] bg-white text-[#202923] hover:bg-[#DCE6DA]/40'
                    }`}
                  >
                    {lang === 'ur'
                      ? CAMERA_PRESETS[key].labelUr
                      : CAMERA_PRESETS[key].labelEn}
                  </button>
                ))}
              </div>

              <div className="hidden sm:block h-5 w-px bg-[#CED6CC]" />

              {/* Lighting Presets */}
              <div className="flex items-center gap-1">
                <Sun className="h-3.5 w-3.5 text-[#B77B50] me-0.5" />
                {(Object.keys(LIGHTING_PRESETS) as LightingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLighting(mode)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                      lighting === mode
                        ? 'bg-[#B77B50] text-white font-semibold'
                        : 'border border-[#CED6CC] bg-white text-[#202923] hover:bg-[#DCE6DA]/40'
                    }`}
                  >
                    {lang === 'ur'
                      ? LIGHTING_PRESETS[mode].labelUr
                      : LIGHTING_PRESETS[mode].labelEn}
                  </button>
                ))}
              </div>

              <div className="hidden sm:block h-5 w-px bg-[#CED6CC]" />

              {/* Exploded Cutaway + Collapse */}
              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  exploded
                    ? 'bg-[#17372E] text-white'
                    : 'border border-[#CED6CC] bg-white text-[#17372E] hover:bg-[#DCE6DA]/40'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{lang === 'ur' ? 'اندرونی ڈھانچہ' : 'Cutaway'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDockCollapsed(true)}
                aria-label="Collapse 3D controls"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CED6CC] bg-white px-2.5 py-1.5 text-xs text-[#4A554E] hover:text-[#17372E]"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                <span>{lang === 'ur' ? 'چھپائیں' : 'Hide'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
