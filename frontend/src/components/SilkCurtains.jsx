import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

function createCurtainTextures(side) {
  const width = 512;
  const height = 512;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext("2d");

  // Rich royal maroon silk base with subtle vertical sheen
  const baseGrad = ctx.createLinearGradient(0, 0, width, 0);
  baseGrad.addColorStop(0, "#3b0611");
  baseGrad.addColorStop(0.25, "#6b0e21");
  baseGrad.addColorStop(0.5, "#831329");
  baseGrad.addColorStop(0.75, "#630d1e");
  baseGrad.addColorStop(1, "#370510");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle woven silk micro-striations
  ctx.fillStyle = "rgba(255, 220, 180, 0.025)";
  for (let y = 0; y < height; y += 3) {
    ctx.fillRect(0, y, width, 1);
  }

  // Roughness map (lower roughness = glossier zari gold)
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext("2d");
  rctx.fillStyle = "#8a8a8a";
  rctx.fillRect(0, 0, width, height);

  // Antique gold embroidered zari border on inner meeting edge
  const borderX = side === "left" ? width - 38 : 0;
  const goldGrad = ctx.createLinearGradient(borderX, 0, borderX + 38, 0);
  goldGrad.addColorStop(0, "#9c6d27");
  goldGrad.addColorStop(0.35, "#ebd08c");
  goldGrad.addColorStop(0.65, "#c59843");
  goldGrad.addColorStop(1, "#8f611f");

  ctx.fillStyle = goldGrad;
  ctx.fillRect(borderX, 0, 38, height);
  rctx.fillStyle = "#2d2d2d";
  rctx.fillRect(borderX, 0, 38, height);

  // Fine zari diamond embroidery motifs along vertical border
  ctx.strokeStyle = "#4d0b18";
  ctx.lineWidth = 2;
  const cx = borderX + 19;
  for (let y = 18; y < height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(cx, y - 10);
    ctx.lineTo(cx + 9, y);
    ctx.lineTo(cx, y + 10);
    ctx.lineTo(cx - 9, y);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#fff1c6";
    ctx.beginPath();
    ctx.arc(cx, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer double zari piping near the border
  const pipX = side === "left" ? width - 48 : 46;
  ctx.fillStyle = "#d9b363";
  ctx.fillRect(pipX, 0, 3, height);
  ctx.fillRect(side === "left" ? pipX - 7 : pipX + 7, 0, 1.5, height);

  // Matching antique gold bottom hem border
  const hemY = height - 36;
  const hemGrad = ctx.createLinearGradient(0, hemY, 0, height);
  hemGrad.addColorStop(0, "#8f611f");
  hemGrad.addColorStop(0.45, "#f0d696");
  hemGrad.addColorStop(1, "#9c6d27");
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, hemY, width, 36);
  rctx.fillStyle = "#2f2f2f";
  rctx.fillRect(0, hemY, width, 36);

  ctx.strokeStyle = "#4d0b18";
  ctx.lineWidth = 2;
  for (let x = 20; x < width; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x - 10, hemY + 18);
    ctx.lineTo(x, hemY + 9);
    ctx.lineTo(x + 10, hemY + 18);
    ctx.lineTo(x, hemY + 27);
    ctx.closePath();
    ctx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  return { colorMap, roughnessMap };
}

function CurtainPanel({ side, progressRef, pointerRef, isMobile }) {
  const meshRef = useRef(null);
  const { viewport } = useThree();

  const segX = isMobile ? 28 : 48;
  const segY = isMobile ? 24 : 36;
  const dir = side === "left" ? -1 : 1;

  const { geometry, basePositions } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(1, 1, segX, segY);
    return {
      geometry: geom,
      basePositions: Float32Array.from(geom.attributes.position.array),
    };
  }, [segX, segY]);

  const { colorMap, roughnessMap } = useMemo(
    () => createCurtainTextures(side),
    [side],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      colorMap.dispose();
      roughnessMap.dispose();
    };
  }, [geometry, colorMap, roughnessMap]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const t = clock.getElapsedTime();
    const open = progressRef.current;
    const ease = 1 - Math.pow(1 - open, 3);

    const halfW = viewport.width * 0.56;
    const fullH = viewport.height * 1.06;

    const pos = mesh.geometry.attributes.position;
    const arr = pos.array;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    for (let i = 0; i < arr.length; i += 3) {
      const bx = basePositions[i]; // -0.5 .. 0.5
      const by = basePositions[i + 1]; // -0.5 .. 0.5

      const u = side === "left" ? bx + 0.5 : 0.5 - bx; // 0 outer -> 1 inner edge
      const v = by + 0.5; // 0 bottom -> 1 top

      // Slight graceful swag/bunching as curtain opens
      const verticalCurve = Math.sin((1 - v) * Math.PI) * 0.16 * ease;
      const gatherFactor = 1 - ease * (0.58 - verticalCurve * 0.4);
      const localX = bx * halfW * gatherFactor;

      // Rich pleated folds that deepen as curtain gathers
      const pleatFreq = 18.0;
      const pleatDepth = (0.14 + ease * 0.22) * (0.7 + (1 - v) * 0.45);
      const sway =
        Math.sin(t * 1.15 + u * 5.2 + v * 2.1 + (side === "left" ? 0 : 1.4)) *
        0.045 *
        (1 - v * 0.6);

      // Cursor-responsive fabric ripple
      const worldApproxX = dir * (halfW * 0.5 + ease * halfW * 0.85) + localX;
      const dist = Math.hypot(
        worldApproxX / (viewport.width * 0.5) - px,
        by * 2 - py,
      );
      const ripple =
        Math.exp(-dist * 2.6) *
        Math.sin(dist * 10 - t * 3.8) *
        0.16 *
        (1 - v * 0.55);

      arr[i] = localX;
      arr[i + 1] = by * fullH;
      arr[i + 2] =
        Math.sin(u * pleatFreq + (side === "left" ? 0.4 : -0.4)) * pleatDepth +
        sway +
        ripple;
    }

    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();

    // Slide each curtain cleanly off its side edge (tight overlap when closed)
    const closedCenter = dir * (viewport.width * 0.245);
    const openOffset = dir * (viewport.width * 0.6 * ease);
    mesh.position.x = closedCenter + openOffset;
  });

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshStandardMaterial
        map={colorMap}
        roughnessMap={roughnessMap}
        roughness={0.56}
        metalness={0.18}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function CurtainScene({ skipRef, onReady, onOpening, onDone, isMobile }) {
  const progressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const lightRef = useRef(null);
  const elapsedRef = useRef(0);
  const readyRef = useRef(false);
  const openingRef = useRef(false);
  const finishedRef = useRef(false);

  useFrame(({ pointer }, delta) => {
    if (!readyRef.current) {
      readyRef.current = true;
      onReady?.();
    }

    // Clamp frame delta so shader compile or tab lag never jumps the curtains open
    elapsedRef.current += Math.min(delta, 0.05);

    pointerRef.current.x += (pointer.x - pointerRef.current.x) * 0.08;
    pointerRef.current.y += (pointer.y - pointerRef.current.y) * 0.08;

    if (lightRef.current) {
      lightRef.current.position.x = pointerRef.current.x * 4.5;
      lightRef.current.position.y = pointerRef.current.y * 2.5 + 1.2;
    }

    if (skipRef.current) {
      progressRef.current = Math.min(1, progressRef.current + 0.14);
    } else {
      // Hold fully closed briefly after logo splash, then smoothly part open
      const openElapsed = Math.max(0, elapsedRef.current - 0.55);
      progressRef.current = Math.min(1, openElapsed / 2.4);
    }

    if (progressRef.current > 0.04 && !openingRef.current) {
      openingRef.current = true;
      onOpening?.();
    }

    if (progressRef.current >= 1 && !finishedRef.current) {
      finishedRef.current = true;
      onDone();
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} color="#7a2c38" />
      <directionalLight
        position={[3, 4, 6]}
        intensity={1.9}
        color="#fff0d4"
      />
      <directionalLight
        position={[-4, 2, 4]}
        intensity={0.9}
        color="#e6b96c"
      />
      <pointLight
        ref={lightRef}
        position={[0, 1.2, 3.2]}
        intensity={14}
        distance={10}
        color="#ffe2a3"
      />
      <CurtainPanel
        side="left"
        progressRef={progressRef}
        pointerRef={pointerRef}
        isMobile={isMobile}
      />
      <CurtainPanel
        side="right"
        progressRef={progressRef}
        pointerRef={pointerRef}
        isMobile={isMobile}
      />
    </>
  );
}

export default function SilkCurtains({ onComplete }) {
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(false);
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const skipRef = useRef(false);
  const isMobile =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 720px)").matches;

  const finish = () => {
    if (fading) return;
    setFading(true);
    try {
      sessionStorage.setItem("vastra-curtains-seen", "1");
    } catch {
      // ignore storage errors in private browsing
    }
    setTimeout(() => {
      setGone(true);
      onComplete?.();
    }, 450);
  };

  const skip = () => {
    skipRef.current = true;
    finish();
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone || webglError) return null;

  return (
    <div
      className={`silkCurtainsOverlay${!ready ? " initializing" : ""}${opening ? " opening" : ""}${fading ? " fading" : ""}`}
      aria-label="Opening silk curtains revealing Vastra campaign"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 5], fov: 42 }}
        gl={{ alpha: true, antialias: !isMobile, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", () => {
            setWebglError(true);
            onComplete?.();
          });
        }}
      >
        <CurtainScene
          skipRef={skipRef}
          onReady={() => setReady(true)}
          onOpening={() => setOpening(true)}
          onDone={finish}
          isMobile={isMobile}
        />
      </Canvas>

      <div className="silkCurtainsBrand" aria-hidden="true">
        <span>VASTRA</span>
      </div>

      <button
        type="button"
        className="silkSkipBtn"
        onClick={skip}
        aria-label="Skip curtain intro"
      >
        Skip intro
      </button>
    </div>
  );
}
