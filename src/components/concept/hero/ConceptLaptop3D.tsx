'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ConceptLaptop3DProps {
  /** 0 = assembled, 1 = fully exploded hardware stack */
  explodeAmount: number;
  theme: 'dark' | 'light';
  onWebGLUnavailable?: () => void;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  s.moveTo(x + radius, y);
  s.lineTo(x + width - radius, y);
  s.quadraticCurveTo(x + width, y, x + width, y + radius);
  s.lineTo(x + width, y + height - radius);
  s.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  s.lineTo(x + radius, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - radius);
  s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  return s;
}

function makeRoundedSlab(
  width: number,
  depth: number,
  thickness: number,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = createRoundedRectShape(width, depth, radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.018, thickness * 0.3),
    bevelSize: Math.min(0.018, thickness * 0.3),
    bevelSegments: 2,
    curveSegments: 10,
  });
  geom.rotateX(Math.PI / 2);
  geom.center();
  return new THREE.Mesh(geom, material);
}

/**
 * Pure vanilla Three.js interactive modular laptop assembly.
 * Transparent background dissolves seamlessly into both Dark (#141413) and Light (#F6F4EF) themes.
 * Dynamically imported strictly on /concept (0 KB impact on existing storefront routes).
 */
export function ConceptLaptop3D({
  explodeAmount,
  theme,
  onWebGLUnavailable,
}: ConceptLaptop3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const explodeTargetRef = useRef(explodeAmount);
  const themeRef = useRef(theme);
  const onUnavailableRef = useRef(onWebGLUnavailable);
  const [failed, setFailed] = useState(false);

  explodeTargetRef.current = explodeAmount;
  themeRef.current = theme;
  onUnavailableRef.current = onWebGLUnavailable;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      onUnavailableRef.current?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 420);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 720) / (container.clientHeight || 420),
      0.1,
      100
    );
    camera.position.set(5.1, 3.4, 6.2);
    camera.lookAt(0, 0.35, 0);

    // Balanced architectural studio lighting (warm key + cool rim + subtle copper bounce)
    const ambient = new THREE.AmbientLight(0xf6f4ef, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.4);
    keyLight.position.set(4, 7, 5);
    const rimLight = new THREE.DirectionalLight(0xc7d6e6, 1.5);
    rimLight.position.set(-5, 3, -4);
    const copperBounce = new THREE.PointLight(0xd98a5f, 1.3, 12);
    copperBounce.position.set(0.5, 0.8, 1.5);
    const redRim = new THREE.PointLight(0xa83d42, 0.85, 10);
    redRim.position.set(-3, 0.3, 2.6);
    scene.add(ambient, keyLight, rimLight, copperBounce, redRim);

    // Root turntable group
    const root = new THREE.Group();
    scene.add(root);

    // Shared PBR Materials
    const aluBodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b3d40,
      metalness: 0.78,
      roughness: 0.28,
    });
    const aluDarkMat = new THREE.MeshStandardMaterial({
      color: 0x26282a,
      metalness: 0.82,
      roughness: 0.32,
    });
    const keycapMat = new THREE.MeshStandardMaterial({
      color: 0x171819,
      metalness: 0.12,
      roughness: 0.65,
    });
    const screenGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b0c0d,
      metalness: 0.08,
      roughness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    });
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x1c2c24,
      metalness: 0.32,
      roughness: 0.52,
    });
    const siliconMat = new THREE.MeshStandardMaterial({
      color: 0x18191b,
      metalness: 0.4,
      roughness: 0.36,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xc87d55,
      metalness: 0.88,
      roughness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4b05d,
      metalness: 0.9,
      roughness: 0.25,
    });
    const batteryMat = new THREE.MeshStandardMaterial({
      color: 0x202220,
      metalness: 0.15,
      roughness: 0.72,
    });
    const camDotMat = new THREE.MeshBasicMaterial({ color: 0xa5b49d });
    const fanBladeMat = new THREE.MeshStandardMaterial({
      color: 0x1d1f21,
      metalness: 0.35,
      roughness: 0.5,
    });

    // Layer 0: Bottom Aluminum Enclosure
    const bottomLayer = new THREE.Group();
    const bottomChassis = makeRoundedSlab(3.2, 2.18, 0.09, 0.12, aluDarkMat);
    bottomLayer.add(bottomChassis);
    // Subtle corner rubber feet
    const footGeom = new THREE.CylinderGeometry(0.085, 0.09, 0.03, 18);
    for (const [fx, fz] of [
      [-1.3, -0.82],
      [1.3, -0.82],
      [-1.3, 0.82],
      [1.3, 0.82],
    ]) {
      const foot = new THREE.Mesh(footGeom, keycapMat);
      foot.position.set(fx, -0.055, fz);
      bottomLayer.add(foot);
    }
    root.add(bottomLayer);

    // Layer 1: Battery Pack + Modular Internals (Logic board, Copper heatpipes, Fan, RAM, SSD)
    const internalsLayer = new THREE.Group();
    const battery = makeRoundedSlab(2.35, 0.76, 0.075, 0.06, batteryMat);
    battery.position.set(0, 0.02, 0.56);
    internalsLayer.add(battery);
    // Cell seam lines
    for (const bx of [-0.6, 0.05, 0.7]) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.082, 0.62), siliconMat);
      cell.position.set(bx, 0.02, 0.56);
      internalsLayer.add(cell);
    }

    // Main Obsidian Logic Board PCB
    const pcb = makeRoundedSlab(2.55, 0.98, 0.04, 0.04, pcbMat);
    pcb.position.set(-0.08, 0.02, -0.34);
    internalsLayer.add(pcb);

    // SoC Silicon Die + SMD chips
    const soc = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.34), siliconMat);
    soc.position.set(-0.35, 0.055, -0.34);
    internalsLayer.add(soc);
    const vrm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.55), goldMat);
    vrm.position.set(-0.78, 0.05, -0.34);
    internalsLayer.add(vrm);

    // Dual Brushed-Copper Heatpipes + Cooling Fan
    const pipe1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.042, 0.095), copperMat);
    pipe1.position.set(0.18, 0.075, -0.4);
    const pipe2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.042, 0.08), copperMat);
    pipe2.position.set(0.14, 0.075, -0.26);
    internalsLayer.add(pipe1, pipe2);

    const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 28), aluDarkMat);
    fanRing.position.set(0.84, 0.055, -0.34);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.068, 18), copperMat);
    fanHub.position.set(0.84, 0.058, -0.34);
    const fanOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 10, 28),
      fanBladeMat
    );
    fanOuter.rotation.x = Math.PI / 2;
    fanOuter.position.set(0.84, 0.082, -0.34);
    internalsLayer.add(fanRing, fanHub, fanOuter);
    root.add(internalsLayer);

    // Layer 2: Modular RAM + NVMe SSD Sub-layer (pops cleanly between PCB and Keyboard!)
    const modulesLayer = new THREE.Group();
    for (const rz of [-0.1, 0.08]) {
      const ram = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.13), pcbMat);
      ram.position.set(-0.55, 0.06, rz + 0.18);
      const ramGold = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.027, 0.022), goldMat);
      ramGold.position.set(-0.55, 0.06, rz + 0.11);
      for (const cx of [-0.82, -0.64, -0.46, -0.28]) {
        const chip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.07), siliconMat);
        chip.position.set(cx, 0.066, rz + 0.19);
        modulesLayer.add(chip);
      }
      modulesLayer.add(ram, ramGold);
    }
    // NVMe M.2 SSD
    const ssd = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.028, 0.22), siliconMat);
    ssd.position.set(0.58, 0.06, 0.14);
    const ssdConnector = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.19), goldMat);
    ssdConnector.position.set(0.17, 0.06, 0.14);
    const ssdLabel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.12), copperMat);
    ssdLabel.position.set(0.62, 0.06, 0.14);
    modulesLayer.add(ssd, ssdConnector, ssdLabel);
    root.add(modulesLayer);

    // Layer 3: Keyboard Deck + Recessed Trackpad
    const keyboardLayer = new THREE.Group();
    const deck = makeRoundedSlab(3.2, 2.18, 0.075, 0.12, aluBodyMat);
    keyboardLayer.add(deck);
    const keyWell = makeRoundedSlab(2.72, 1.05, 0.02, 0.05, aluDarkMat);
    keyWell.position.set(0, 0.042, -0.26);
    keyboardLayer.add(keyWell);
    const trackpad = makeRoundedSlab(1.06, 0.64, 0.018, 0.04, aluDarkMat);
    trackpad.position.set(0, 0.04, 0.62);
    keyboardLayer.add(trackpad);
    // Crisp sculpted keycap rows
    const keyGeom = new THREE.BoxGeometry(0.155, 0.028, 0.15);
    for (let row = 0; row < 5; row += 1) {
      const count = row === 4 ? 8 : 13;
      for (let col = 0; col < count; col += 1) {
        const w = row === 4 && col === 3 ? 0.62 : 0.155;
        const k = new THREE.Mesh(
          w === 0.155 ? keyGeom : new THREE.BoxGeometry(w, 0.028, 0.15),
          keycapMat
        );
        const startX = -((count - 1) * 0.19) / 2;
        const xOffset =
          row === 4
            ? col < 3
              ? -1.06 + col * 0.24
              : col === 3
                ? 0
                : 0.44 + (col - 4) * 0.22
            : startX + col * 0.19;
        k.position.set(xOffset, 0.058, -0.64 + row * 0.19);
        keyboardLayer.add(k);
      }
    }
    root.add(keyboardLayer);

    // Layer 4: Display Assembly (hinged slightly open behind keyboard!)
    const displayPivot = new THREE.Group();
    displayPivot.position.set(0, 0.08, -1.04);
    displayPivot.rotation.x = -0.3;

    const screenGlass = makeRoundedSlab(3.16, 2.04, 0.045, 0.1, screenGlassMat);
    screenGlass.rotation.x = Math.PI / 2;
    screenGlass.position.set(0, 1.02, 0.03);
    const camDot = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), camDotMat);
    camDot.position.set(0, 1.97, 0.062);

    const lidShell = makeRoundedSlab(3.2, 2.08, 0.055, 0.11, aluBodyMat);
    lidShell.rotation.x = Math.PI / 2;
    lidShell.position.set(0, 1.02, -0.028);

    // Subtle anodized back badge ring
    const lidRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.015, 10, 32),
      copperMat
    );
    lidRing.position.set(0, 1.02, -0.068);
    displayPivot.add(screenGlass, camDot, lidShell, lidRing);
    root.add(displayPivot);

    // Persistent click-and-drag orbit + subtle decoupled hover parallax
    let orbitY = -0.38;
    let orbitX = 0.08;
    let velY = 0;
    let velX = 0;
    let hoverY = 0;
    let hoverX = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragging = false;

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';
    dom.style.display = 'block';
    dom.draggable = false;

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      dragging = true;
      velY = 0;
      velX = 0;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dom.style.cursor = 'grabbing';
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events.
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        velY = dx * 0.0085;
        velX = dy * 0.0065;
        orbitY += velY;
        orbitX = Math.max(-0.45, Math.min(0.85, orbitX + velX));
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        return;
      }
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
        const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
        hoverY = nx * 0.14;
        hoverX = ny * 0.07;
      }
    };

    const endDrag = (e?: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      dom.style.cursor = 'grab';
      if (e) {
        try {
          if (dom.hasPointerCapture(e.pointerId)) {
            dom.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors.
        }
      }
    };

    const onDoubleClick = () => {
      orbitY = -0.38;
      orbitX = 0.08;
      velY = 0;
      velX = 0;
    };

    const onPointerLeave = () => {
      if (!dragging) {
        hoverY = 0;
        hoverX = 0;
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop with smooth damping
    let rafId = 0;
    let currentExplode = explodeTargetRef.current;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      currentExplode += (explodeTargetRef.current - currentExplode) * 0.09;
      const ex = currentExplode;

      // Adapt lighting subtlety between dark and light canvases
      const isDark = themeRef.current === 'dark';
      ambient.intensity = isDark ? 0.9 : 1.15;
      keyLight.intensity = isDark ? 2.55 : 2.15;
      aluBodyMat.color.setHex(isDark ? 0x45484c : 0x35373a);
      redRim.intensity = isDark ? 1.0 : 0.3;

      // Exploded vertical layer separation (kept cleanly inside viewport framing)
      bottomLayer.position.y = -0.38 - ex * 0.36;
      internalsLayer.position.y = -0.22 + ex * 0.02;
      modulesLayer.position.y = -0.1 + ex * 0.34;
      keyboardLayer.position.y = 0.04 + ex * 0.64;
      displayPivot.position.y = 0.08 + ex * 0.78;
      lidShell.position.z = -0.028 - ex * 0.22;
      lidRing.position.z = -0.068 - ex * 0.22;
      screenGlass.position.z = 0.03 + ex * 0.11;
      camDot.position.z = 0.062 + ex * 0.11;

      // Smooth inertia after release + gentle breathing hover
      if (!dragging) {
        orbitY += velY;
        orbitX = Math.max(-0.45, Math.min(0.85, orbitX + velX));
        velY *= 0.92;
        velX *= 0.92;
      }
      const goalY = orbitY + hoverY + Math.sin(t * 0.45) * 0.025;
      const goalX = orbitX + hoverX;
      root.rotation.y += (goalY - root.rotation.y) * 0.12;
      root.rotation.x += (goalX - root.rotation.x) * 0.12;
      root.position.y = -0.3 + Math.sin(t * 0.85) * 0.028;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', endDrag);
      dom.removeEventListener('pointercancel', endDrag);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('resize', onResize);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  if (failed) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D exploded modular laptop model — drag to rotate, double-click to reset"
      className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
    />
  );
}
