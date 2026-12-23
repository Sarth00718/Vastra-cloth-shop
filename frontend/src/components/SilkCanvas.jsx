import { useEffect, useRef } from "react";

export default function SilkCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let rafId = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    let pointer = { x: 0.5, y: 0.5, active: false };
    let smoothPointer = { x: 0.5, y: 0.5 };
    let time = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame() {
      smoothPointer.x += (pointer.x - smoothPointer.x) * 0.06;
      smoothPointer.y += (pointer.y - smoothPointer.y) * 0.06;

      // Deep royal maroon silk base
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#2f0710");
      bg.addColorStop(0.5, "#590c1c");
      bg.addColorStop(1, "#350812");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const isMobile = width < 720;
      const folds = isMobile ? 7 : 12;
      const steps = isMobile ? 28 : 48;

      for (let f = 0; f < folds; f++) {
        const progress = f / (folds - 1);
        const baseY = height * (0.12 + progress * 0.78);
        const amp = (isMobile ? 16 : 24) + Math.sin(progress * Math.PI) * 18;

        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * width;
          const dx = u - smoothPointer.x;
          const dy = baseY / height - smoothPointer.y;
          const dist = Math.hypot(dx, dy);
          const ripple =
            Math.exp(-dist * 4.5) *
            Math.sin(dist * 18 - time * 2.4) *
            (pointer.active ? 22 : 10);

          const wave =
            Math.sin(u * 4.2 + time * 0.9 + f * 0.7) * amp +
            Math.cos(u * 2.1 - time * 0.55 + f * 1.1) * (amp * 0.45) +
            ripple;
          const y = baseY + wave;

          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        // Silk fold shading
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();

        const foldGrad = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 90);
        const highlight = 0.08 + 0.09 * Math.sin(progress * Math.PI + time * 0.4);
        foldGrad.addColorStop(0, `rgba(176, 40, 68, ${highlight})`);
        foldGrad.addColorStop(0.35, "rgba(74, 10, 24, 0.42)");
        foldGrad.addColorStop(1, "rgba(38, 5, 13, 0.65)");
        ctx.fillStyle = foldGrad;
        ctx.fill();

        // Golden zari embroidery thread along selected fold crests
        if (f % 2 === 0) {
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const x = u * width;
            const dx = u - smoothPointer.x;
            const dy = baseY / height - smoothPointer.y;
            const dist = Math.hypot(dx, dy);
            const ripple =
              Math.exp(-dist * 4.5) *
              Math.sin(dist * 18 - time * 2.4) *
              (pointer.active ? 22 : 10);

            const wave =
              Math.sin(u * 4.2 + time * 0.9 + f * 0.7) * amp +
              Math.cos(u * 2.1 - time * 0.55 + f * 1.1) * (amp * 0.45) +
              ripple;
            const y = baseY + wave;

            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          const zariGrad = ctx.createLinearGradient(0, 0, width, 0);
          const shimmerPos = Math.min(0.9, Math.max(0.1, smoothPointer.x));
          zariGrad.addColorStop(0, "rgba(183, 138, 67, 0.12)");
          zariGrad.addColorStop(
            Math.max(0, shimmerPos - 0.18),
            "rgba(201, 154, 66, 0.35)",
          );
          zariGrad.addColorStop(shimmerPos, "rgba(255, 229, 173, 0.85)");
          zariGrad.addColorStop(
            Math.min(1, shimmerPos + 0.18),
            "rgba(201, 154, 66, 0.35)",
          );
          zariGrad.addColorStop(1, "rgba(183, 138, 67, 0.12)");

          ctx.strokeStyle = zariGrad;
          ctx.lineWidth = f === 4 ? 1.8 : 1.1;
          ctx.stroke();
        }
      }

      // Soft warm vignette
      const glow = ctx.createRadialGradient(
        smoothPointer.x * width,
        smoothPointer.y * height,
        12,
        smoothPointer.x * width,
        smoothPointer.y * height,
        width * 0.42,
      );
      glow.addColorStop(0, "rgba(228, 198, 140, 0.16)");
      glow.addColorStop(1, "rgba(228, 198, 140, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    function tick() {
      if (visible && !reduceMotion) {
        time += 0.018;
        drawFrame();
        rafId = requestAnimationFrame(tick);
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !reduceMotion && !rafId) {
          rafId = requestAnimationFrame(tick);
        } else if (!visible && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.05 },
    );

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      pointer.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    resize();
    drawFrame();
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);

    if (!reduceMotion) rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="silkCanvas"
      aria-label="Interactive flowing silk and golden zari fabric"
    />
  );
}
