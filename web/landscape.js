(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./engine.js"));
  } else {
    root.TriadLandscape = factory(root.TriadEngine);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (Engine) {
  "use strict";

  const SQRT3_HALF = Math.sqrt(3.0) * 0.5;
  const Z_SCALE = 0.56;
  const DEFAULT_CAMERA = { yaw: -0.16, pitch: 0.72 };

  const { escapeHtml, fmtPct, ternaryToUV, potentialElevation, potentialGradientUV } = Engine;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function rgbStr(r, g, b, a = 1) {
    return a >= 0.999
      ? `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
      : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a.toFixed(3)})`;
  }

  // Smooth Gaussian corridor bridging the Orwell trough to the Doom well along low-Abundance terrain.
  function zooSpillwayFactor(tO, tD, tA) {
    if (tA > 0.42) return 0;
    const bandA = Math.exp(-((tA - 0.08) * (tA - 0.08)) / 0.028);
    const bandO = Math.exp(-((tO - 0.50) * (tO - 0.50)) / 0.145);
    const lowA = clamp(1.0 - tA * 2.1, 0, 1);
    return bandA * bandO * lowA;
  }

  // Compute local combined drift vector in canonical (u, v) space:
  // downhill potential slope (-grad V) + coupling cross-pole shear C * p + Stage 4.5 p(zoo) spillover.
  function localFlowUV(tO, tD, tA, lens, enableCoupling, ratchet = null) {
    const grad = potentialGradientUV(tO, tD, tA);
    // Downhill pull (-grad V) pulls strongly into Doom well & gently into Orwell trough
    let fu = -grad.gu * 0.22;
    let fv = -grad.gv * 0.22;

    if (enableCoupling && lens) {
      // Cross-pole coupling drift on simplex state (O, D, A)
      const cO = (lens.coupling_oo || 0) * tO + (lens.coupling_od || 0) * tD + (lens.coupling_oa || 0) * tA;
      const cD = (lens.coupling_do || 0) * tO + (lens.coupling_dd || 0) * tD + (lens.coupling_da || 0) * tA;
      const cA = (lens.coupling_ao || 0) * tO + (lens.coupling_ad || 0) * tD + (lens.coupling_aa || 0) * tA;
      // Project differential (cO, cD, cA) into tangent (du, dv)
      const cu = SQRT3_HALF * (cD - cO);
      const cv = cA - 0.5 * (cO + cD);
      fu += cu * 1.15;
      fv += cv * 1.15;
    }

    if (ratchet && ratchet.enabled && ratchet.cliff_active) {
      // Stage 4.5 p(zoo) Orwell -> Doom spillway & Abundance hysteresis drag
      const phi = clamp(ratchet.phi_zoo || 0, 0, 1);
      const kappa = (lens && lens.ratchet_kappa !== undefined) ? lens.ratchet_kappa : 0.45;
      const eta = (lens && lens.ratchet_eta !== undefined) ? lens.ratchet_eta : 0.65;
      const spill = kappa * tO * phi;
      const zO = -0.35 * spill;
      const zD = spill;
      const zA = -eta * phi * (tA + 0.35 * tO);
      fu += SQRT3_HALF * (zD - zO) * 0.95;
      fv += (zA - 0.5 * (zO + zD)) * 0.65;
    }
    return { fu, fv };
  }

  // Color a mesh triangle cleanly from elevation Z, barycentric composition, and Lambert lighting.
  function shadeTerrainFace(tO, tD, tA, zRaw, lightDot) {
    // Base obsidian-navy surface
    let r = 16;
    let g = 24;
    let b = 40;

    // Abundance elevated ridge -> luminous emerald/teal
    if (zRaw > -0.05) {
      const aMix = clamp((zRaw + 0.05) / 0.72, 0, 1) * clamp(tA * 1.25, 0, 1);
      r = mix(r, 14, aMix);
      g = mix(g, 132, aMix);
      b = mix(b, 96, aMix);
    }

    // Orwell technocratic valley -> deep velvet rose/crimson
    const oMix = clamp((tO - 0.18) / 0.65, 0, 1) * clamp((-zRaw + 0.12) / 0.65, 0, 1);
    if (oMix > 0) {
      r = mix(r, 154, oMix * 0.85);
      g = mix(g, 28, oMix * 0.85);
      b = mix(b, 62, oMix * 0.85);
    }

    // Doom gravity well -> steep amber rim plunging to molten crimson-black abyss
    if (zRaw < -0.22 && tD > 0.16) {
      const dDepth = clamp((-zRaw - 0.22) / 1.35, 0, 1) * clamp((tD - 0.12) / 0.65, 0, 1);
      if (dDepth < 0.55) {
        const k = dDepth / 0.55;
        r = mix(r, 198, k * 0.85);
        g = mix(g, 108, k * 0.82);
        b = mix(b, 18, k * 0.75);
      } else {
        const k = (dDepth - 0.55) / 0.45;
        r = mix(198, 128, k);
        g = mix(108, 22, k);
        b = mix(18, 26, k);
      }
    }

    // Crisp architectural Lambertian + subtle rim specular lighting
    const shade = 0.50 + 0.64 * clamp(lightDot, 0, 1);
    const spec = Math.pow(clamp(lightDot, 0, 1), 6) * (zRaw > 0.12 ? 22 : 10);
    return {
      fill: rgbStr(
        clamp(r * shade + spec, 6, 252),
        clamp(g * shade + spec * 1.05, 9, 252),
        clamp(b * shade + spec * 1.15, 14, 252),
        0.97
      ),
      stroke:
        zRaw < -0.52 && tD > 0.35
          ? "rgba(245, 158, 11, 0.22)"
          : zRaw > 0.26 && tA > 0.45
            ? "rgba(16, 185, 129, 0.20)"
            : tO > 0.48
              ? "rgba(244, 63, 94, 0.16)"
              : "rgba(148, 163, 184, 0.085)",
    };
  }

  // Precompute static barycentric mesh once (N=24 -> 576 crisp shaded triangles).
  const MESH = (function buildMesh(N) {
    const verts = [];
    const idxGrid = [];
    for (let i = 0; i <= N; i++) {
      idxGrid[i] = [];
      for (let j = 0; j <= N - i; j++) {
        const k = N - i - j;
        const tO = i / N;
        const tD = j / N;
        const tA = k / N;
        const { u, v } = ternaryToUV(tO, tD, tA);
        const zRaw = potentialElevation(tO, tD, tA);
        const chute = zooSpillwayFactor(tO, tD, tA);
        idxGrid[i][j] = verts.length;
        verts.push({ tO, tD, tA, u, v, zRaw, z: zRaw * Z_SCALE, chute });
      }
    }

    const faces = [];
    const pushFace = (a, b, c) => {
      const va = verts[a];
      const vb = verts[b];
      const vc = verts[c];
      const e1x = vb.u - va.u;
      const e1y = vb.v - va.v;
      const e1z = vb.z - va.z;
      const e2x = vc.u - va.u;
      const e2y = vc.v - va.v;
      const e2z = vc.z - va.z;
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      if (nz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
      // Light from upper-left-front
      const lx = -0.38;
      const ly = 0.48;
      const lz = 0.79;
      const dot = nx * lx + ny * ly + nz * lz;
      const tO = (va.tO + vb.tO + vc.tO) / 3;
      const tD = (va.tD + vb.tD + vc.tD) / 3;
      const tA = (va.tA + vb.tA + vc.tA) / 3;
      const zRaw = (va.zRaw + vb.zRaw + vc.zRaw) / 3;
      const chute = (va.chute + vb.chute + vc.chute) / 3;
      const style = shadeTerrainFace(tO, tD, tA, zRaw, dot);
      faces.push({
        a,
        b,
        c,
        cu: (va.u + vb.u + vc.u) / 3,
        cv: (va.v + vb.v + vc.v) / 3,
        cz: (va.z + vb.z + vc.z) / 3,
        chute,
        fill: style.fill,
        stroke: style.stroke,
      });
    };

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N - i; j++) {
        pushFace(idxGrid[i][j], idxGrid[i + 1][j], idxGrid[i][j + 1]);
        if (j < N - i - 1) {
          pushFace(idxGrid[i + 1][j], idxGrid[i + 1][j + 1], idxGrid[i][j + 1]);
        }
      }
    }

    // Precompute interior sample points for live vector field arrows
    const fieldSamples = [];
    const M = 7;
    for (let i = 1; i < M; i++) {
      for (let j = 1; j < M - i; j++) {
        const k = M - i - j;
        if (k < 1) continue;
        const tO = i / M;
        const tD = j / M;
        const tA = k / M;
        const { u, v } = ternaryToUV(tO, tD, tA);
        const z = potentialElevation(tO, tD, tA) * Z_SCALE;
        fieldSamples.push({ tO, tD, tA, u, v, z });
      }
    }

    // Precompute concentric Doom gravity-well depth rings clipped cleanly to triangle interior
    const doomRings = [0.22, 0.44, 0.70].map((rad, idx) => {
      const pts = [];
      const steps = 64;
      for (let s = 0; s <= steps; s++) {
        const ang = (s / steps) * Math.PI * 2;
        const u = SQRT3_HALF + rad * Math.cos(ang);
        const v = -0.5 + rad * Math.sin(ang);
        // Convert (u, v) back to barycentric (tO, tD, tA)
        const tA = (2 * v + 1) / 3;
        const diffDO = u / SQRT3_HALF;
        const sumDO = 1 - tA;
        const tD = 0.5 * (sumDO + diffDO);
        const tO = 0.5 * (sumDO - diffDO);
        if (tO >= -0.004 && tD >= -0.004 && tA >= -0.004) {
          const ctO = Math.max(0, tO);
          const ctD = Math.max(0, tD);
          const ctA = Math.max(0, tA);
          const z = potentialElevation(ctO, ctD, ctA) * Z_SCALE;
          pts.push({ u, v, z });
        } else if (pts.length && pts[pts.length - 1] !== null) {
          pts.push(null);
        }
      }
      return { rad, isRim: idx === 1, pts };
    });

    // Precompute Abundance summit contour ring
    const abundanceRing = (function () {
      const rad = 0.48;
      const pts = [];
      const steps = 64;
      for (let s = 0; s <= steps; s++) {
        const ang = (s / steps) * Math.PI * 2;
        const u = rad * Math.cos(ang);
        const v = 1.0 + rad * Math.sin(ang);
        const tA = (2 * v + 1) / 3;
        const diffDO = u / SQRT3_HALF;
        const sumDO = 1 - tA;
        const tD = 0.5 * (sumDO + diffDO);
        const tO = 0.5 * (sumDO - diffDO);
        if (tO >= -0.004 && tD >= -0.004 && tA >= -0.004) {
          const z = potentialElevation(Math.max(0, tO), Math.max(0, tD), Math.max(0, tA)) * Z_SCALE;
          pts.push({ u, v, z });
        } else if (pts.length && pts[pts.length - 1] !== null) {
          pts.push(null);
        }
      }
      return pts;
    })();

    return { verts, faces, fieldSamples, doomRings, abundanceRing };
  })(30);

  function portfoliosDiverge(portA, portB) {
    if (!portA || !portB) return false;
    const fa = portA.final;
    const fb = portB.final;
    if (!fa || !fb) return false;
    return (
      Math.abs(fa.p_orwell - fb.p_orwell) > 5e-4 ||
      Math.abs(fa.p_doom - fb.p_doom) > 5e-4 ||
      Math.abs(fa.p_abundance - fb.p_abundance) > 5e-4
    );
  }

  function findBranchColor(currentFinal, baselineFinal) {
    const dO = currentFinal.p_orwell - baselineFinal.p_orwell;
    const dD = currentFinal.p_doom - baselineFinal.p_doom;
    const dA = currentFinal.p_abundance - baselineFinal.p_abundance;
    if (dA >= dO && dA >= dD && dA > 0.005) return "#10b981";
    if (dD >= dO && dD >= dA && dD > 0.005) return "#f59e0b";
    if (dO >= dD && dO >= dA && dO > 0.005) return "#f43f5e";
    return "#38bdf8";
  }

  function create3DController(canvas, callbacks = {}) {
    const cam = { yaw: DEFAULT_CAMERA.yaw, pitch: DEFAULT_CAMERA.pitch };
    let lastOpts = null;
    let hitNodes = [];
    let hoveredId = null;
    let dragging = false;
    let dragMoved = false;
    let hasDragged = false;
    let lastPtr = { x: 0, y: 0 };

    function project3D(u, v, z, width, height) {
      const cy = Math.cos(cam.yaw);
      const sy = Math.sin(cam.yaw);
      const cp = Math.cos(cam.pitch);
      const sp = Math.sin(cam.pitch);

      // Rotate around vertical Z axis (yaw), then tilt toward viewer (pitch)
      const x1 = u * cy - v * sy;
      const y1 = u * sy + v * cy;
      const z1 = z + 0.19; // center elevation cleanly in viewport

      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;

      const dist = 3.85;
      const persp = dist / (dist - y2);
      const scale = Math.min(width * 0.41, height * 0.49);
      return {
        sx: width * 0.5 + x1 * scale * persp,
        sy: height * 0.48 - z2 * scale * persp,
        depth: y2,
        persp,
      };
    }

    function drawPath3D(ctx, points3D, width, height, strokeStyle, lineWidth, dash = null) {
      if (points3D.length < 2) return;
      ctx.save();
      ctx.beginPath();
      if (dash) ctx.setLineDash(dash);
      points3D.forEach((pt, idx) => {
        const p = project3D(pt.u, pt.v, pt.z, width, height);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    }

    function drawSegmentedRing3D(ctx, pts, width, height, strokeStyle, lineWidth, dash = null) {
      ctx.save();
      if (dash) ctx.setLineDash(dash);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      let started = false;
      ctx.beginPath();
      for (const pt of pts) {
        if (!pt) {
          started = false;
          continue;
        }
        const p = project3D(pt.u, pt.v, pt.z + 0.008, width, height);
        if (!started) {
          ctx.moveTo(p.sx, p.sy);
          started = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    function render(opts) {
      if (opts) lastOpts = opts;
      if (!lastOpts || !canvas) return;
      const {
        portfolio,
        baselinePortfolio,
        lens,
        enableCoupling,
        selectedId,
        hoveredTimelineId,
        titleById,
        plainMode,
      } = lastOpts;
      const isPlain = Boolean(plainMode);

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(280, Math.round(rect.width || 440));
      const cssH = Math.max(240, Math.round(rect.height || 340));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      // Subtle atmospheric backdrop aura behind the 3D terrain
      const bgGrad = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.44,
        12,
        cssW * 0.5,
        cssH * 0.5,
        Math.max(cssW, cssH) * 0.56
      );
      bgGrad.addColorStop(0, "rgba(28, 42, 68, 0.34)");
      bgGrad.addColorStop(0.65, "rgba(12, 18, 30, 0.12)");
      bgGrad.addColorStop(1, "rgba(7, 9, 14, 0.0)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssW, cssH);

      const ratchet = portfolio && portfolio.ratchet ? portfolio.ratchet : null;
      const zooOverlay = Boolean(ratchet && ratchet.enabled);
      const cliffActive = Boolean(ratchet && ratchet.cliff_active);
      const zooPhi = ratchet ? clamp(ratchet.phi_zoo || 0, 0, 1) : 0;
      const chuteDrop = cliffActive ? 0.36 * zooPhi * Z_SCALE : 0;

      // Project all mesh vertices once (carving the Orwell->Doom spillway channel when p(zoo) breaches!)
      const projVerts = MESH.verts.map((v) =>
        project3D(v.u, v.v, v.z - v.chute * chuteDrop, cssW, cssH)
      );

      // Depth-sort triangles back-to-front (smaller y2 is farther back)
      const sortedFaces = MESH.faces
        .map((f) => ({
          f,
          depth: project3D(f.cu, f.cv, f.cz - f.chute * chuteDrop, cssW, cssH).depth,
        }))
        .sort((a, b) => a.depth - b.depth);

      for (const item of sortedFaces) {
        const f = item.f;
        const pa = projVerts[f.a];
        const pb = projVerts[f.b];
        const pc = projVerts[f.c];
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.lineTo(pc.sx, pc.sy);
        ctx.closePath();
        ctx.fillStyle = f.fill;
        ctx.fill();
        ctx.strokeStyle = f.stroke;
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // Translucent p(zoo) Spillway surface wash directly on the Orwell->Doom saddle
        if (zooOverlay && f.chute > 0.08) {
          const alpha = cliffActive
            ? clamp(f.chute * (0.30 + 0.40 * zooPhi), 0, 0.58)
            : clamp(f.chute * 0.22, 0, 0.22);
          ctx.fillStyle = `rgba(245, 158, 11, ${alpha.toFixed(3)})`;
          ctx.fill();
          if (cliffActive && f.chute > 0.24) {
            ctx.strokeStyle = `rgba(252, 211, 77, ${(f.chute * 0.46).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }
      }

      const elevAt = (tO, tD, tA) =>
        potentialElevation(tO, tD, tA) * Z_SCALE - zooSpillwayFactor(tO, tD, tA) * chuteDrop;

      // Outer simplex perimeter ridge outline
      const edgeSteps = 28;
      const drawEdge = (s1, s2, col) => {
        const pts = [];
        for (let t = 0; t <= edgeSteps; t++) {
          const f = t / edgeSteps;
          const tO = mix(s1[0], s2[0], f);
          const tD = mix(s1[1], s2[1], f);
          const tA = mix(s1[2], s2[2], f);
          const { u, v } = ternaryToUV(tO, tD, tA);
          pts.push({ u, v, z: elevAt(tO, tD, tA) + 0.006 });
        }
        drawPath3D(ctx, pts, cssW, cssH, col, 1.4);
      };
      drawEdge([1, 0, 0], [0, 0, 1], "rgba(148, 163, 184, 0.36)");
      drawEdge([0, 0, 1], [0, 1, 0], "rgba(148, 163, 184, 0.36)");
      drawEdge(
        [1, 0, 0],
        [0, 1, 0],
        cliffActive ? "rgba(252, 211, 77, 0.82)" : "rgba(245, 158, 11, 0.36)"
      );

      // Draw Doom Gravity Well depth rings & Critical Rim + Abundance summit contour
      for (const ring of MESH.doomRings) {
        drawSegmentedRing3D(
          ctx,
          ring.pts,
          cssW,
          cssH,
          ring.isRim ? "rgba(245, 158, 11, 0.72)" : "rgba(245, 158, 11, 0.30)",
          ring.isRim ? 1.5 : 0.9,
          ring.isRim ? [4, 3] : null
        );
      }
      drawSegmentedRing3D(
        ctx,
        MESH.abundanceRing,
        cssW,
        cssH,
        cliffActive ? "rgba(244, 63, 94, 0.72)" : "rgba(16, 185, 129, 0.44)",
        cliffActive ? 1.55 : 1.0,
        cliffActive ? [5, 3] : [3, 3]
      );

      // Dedicated p(zoo) Spillway Corridor Overlay (boundary contour + directional Orwell->Doom chevrons + label)
      if (zooOverlay) {
        const boundaryPts = [];
        for (let i = 0; i <= 24; i++) {
          const f = i / 24;
          const tA = 0.25;
          const tO = mix(0.73, 0.14, f);
          const tD = 1 - tA - tO;
          const { u, v } = ternaryToUV(tO, tD, tA);
          boundaryPts.push({ u, v, z: elevAt(tO, tD, tA) + 0.014 });
        }
        drawPath3D(
          ctx,
          boundaryPts,
          cssW,
          cssH,
          cliffActive ? "rgba(252, 211, 77, 0.88)" : "rgba(245, 158, 11, 0.45)",
          cliffActive ? 1.65 : 1.15,
          [5, 4]
        );

        // 3 Curved Directional Spillway Chevrons bridging Orwell -> Doom
        const chevSegments = [
          [0.75, 0.57],
          [0.54, 0.36],
          [0.33, 0.18],
        ];
        const chevCol = cliffActive ? "rgba(252, 211, 77, 0.96)" : "rgba(245, 158, 11, 0.48)";
        for (const [oStart, oEnd] of chevSegments) {
          const tA = 0.09;
          const s0 = ternaryToUV(oStart, 1 - tA - oStart, tA);
          const s1 = ternaryToUV(oEnd, 1 - tA - oEnd, tA);
          const p0 = project3D(s0.u, s0.v, elevAt(oStart, 1 - tA - oStart, tA) + 0.022, cssW, cssH);
          const p1 = project3D(s1.u, s1.v, elevAt(oEnd, 1 - tA - oEnd, tA) + 0.022, cssW, cssH);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.strokeStyle = chevCol;
          ctx.lineWidth = cliffActive ? 2.3 : 1.35;
          ctx.stroke();
          const ang = Math.atan2(p1.sy - p0.sy, p1.sx - p0.sx);
          const headLen = cliffActive ? 7.4 : 5.2;
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p1.sx - headLen * Math.cos(ang - 0.52), p1.sy - headLen * Math.sin(ang - 0.52));
          ctx.lineTo(p1.sx - headLen * Math.cos(ang + 0.52), p1.sy - headLen * Math.sin(ang + 0.52));
          ctx.closePath();
          ctx.fillStyle = chevCol;
          ctx.fill();
          ctx.restore();
        }

        // Crisp spillway label centered cleanly inside the open amber saddle channel
        const midUV = ternaryToUV(0.36, 0.53, 0.11);
        const midP = project3D(midUV.u, midUV.v, elevAt(0.36, 0.53, 0.11) + 0.032, cssW, cssH);
        ctx.save();
        ctx.font = isPlain
          ? "600 10px 'Inter', -apple-system, sans-serif"
          : "700 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        const tag = isPlain
          ? cliffActive
            ? "Zoo-Cliff Spillway \u2192 Doom"
            : "Zoo-Cliff Zone (Safe)"
          : cliffActive
            ? "p(zoo) SPILLWAY \u2192 DOOM"
            : "p(zoo) CLIFF ZONE (SAFE)";
        const tw = ctx.measureText(tag).width + 14;
        ctx.fillStyle = cliffActive ? "rgba(28, 14, 6, 0.90)" : "rgba(12, 17, 29, 0.84)";
        ctx.strokeStyle = cliffActive ? "rgba(252, 211, 77, 0.68)" : "rgba(245, 158, 11, 0.36)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(midP.sx - tw / 2, midP.sy - 21, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = cliffActive ? "#fef08a" : "#fcd34d";
        ctx.fillText(tag, midP.sx, midP.sy - 8.5);
        ctx.restore();

        // Abundance Hysteresis Lock annotation offset clear of trajectory path
        if (cliffActive) {
          const lockUV = ternaryToUV(0.11, 0.36, 0.53);
          const lockP = project3D(lockUV.u, lockUV.v, elevAt(0.11, 0.36, 0.53) + 0.03, cssW, cssH);
          ctx.save();
          ctx.font = isPlain
            ? "600 10px 'Inter', -apple-system, sans-serif"
            : "600 9.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillStyle = "rgba(253, 164, 175, 0.92)";
          ctx.fillText(isPlain ? "Harder to reach Abundance" : "Hysteresis Lock", lockP.sx + 4, lockP.sy - 2);
          ctx.restore();
        }
      }

      // Subtle 3D Vector Field Ticks floating just above the terrain (responds live to Coupling C & p(zoo)!)
      for (const s of MESH.fieldSamples) {
        const { fu, fv } = localFlowUV(s.tO, s.tD, s.tA, lens, enableCoupling, ratchet);
        const mag = Math.hypot(fu, fv);
        if (mag < 0.015) continue;
        const len = clamp(mag * 0.24, 0.045, 0.13);
        const du = (fu / mag) * len;
        const dv = (fv / mag) * len;
        const zBase = s.z - zooSpillwayFactor(s.tO, s.tD, s.tA) * chuteDrop;
        const p0 = project3D(s.u, s.v, zBase + 0.014, cssW, cssH);
        const p1 = project3D(s.u + du, s.v + dv, zBase + 0.014, cssW, cssH);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.strokeStyle =
          cliffActive && s.tA < 0.35
            ? "rgba(252, 211, 77, 0.78)"
            : s.tD > 0.32
              ? "rgba(252, 211, 77, 0.56)"
              : s.tO > 0.42
                ? "rgba(253, 164, 175, 0.46)"
                : "rgba(125, 211, 252, 0.42)";
        ctx.lineWidth = cliffActive && s.tA < 0.35 ? 1.35 : 1.15;
        ctx.stroke();

        // Tiny directional arrowhead tip
        const ang = Math.atan2(p1.sy - p0.sy, p1.sx - p0.sx);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p1.sx - 4 * Math.cos(ang - 0.55), p1.sy - 4 * Math.sin(ang - 0.55));
        ctx.lineTo(p1.sx - 4 * Math.cos(ang + 0.55), p1.sy - 4 * Math.sin(ang + 0.55));
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        ctx.restore();
      }

      // Helper to map a SimplexState onto the 3D terrain surface (synchronized with live spillway deformation)
      const stateTo3D = (st, lift) => {
        const { u, v } = ternaryToUV(st.ternary_o, st.ternary_d, st.ternary_a);
        const z = elevAt(st.ternary_o, st.ternary_d, st.ternary_a) + lift;
        return { u, v, z };
      };

      // Bifurcating Ghost Baseline Path (whenever user has active counterfactual / overrides / non-default toggles)
      const hasDivergence = portfoliosDiverge(portfolio, baselinePortfolio);
      let branchColor = "#38bdf8";
      if (hasDivergence && baselinePortfolio) {
        branchColor = findBranchColor(portfolio.final, baselinePortfolio.final);
        const basePts = [
          stateTo3D(baselinePortfolio.prior, 0.036),
          ...baselinePortfolio.trajectory.map((t) => stateTo3D(t.state, 0.036)),
        ];
        drawPath3D(ctx, basePts, cssW, cssH, "rgba(203, 213, 225, 0.42)", 1.6, [4, 4]);

        // Baseline "Now" diamond marker
        const bEnd3D = basePts[basePts.length - 1];
        const bEnd = project3D(bEnd3D.u, bEnd3D.v, bEnd3D.z, cssW, cssH);
        ctx.save();
        ctx.translate(bEnd.sx, bEnd.sy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#07090e";
        ctx.strokeStyle = "rgba(203, 213, 225, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.fillRect(-4, -4, 8, 8);
        ctx.strokeRect(-4, -4, 8, 8);
        ctx.restore();

        ctx.save();
        ctx.font = isPlain ? "600 10.5px 'Inter', -apple-system, sans-serif" : "600 10.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(203, 213, 225, 0.85)";
        ctx.fillText("Baseline", bEnd.sx - 8, bEnd.sy - 6);
        ctx.restore();
      }

      // Active Trajectory Drop-Shadow + Luminous 3D Ribbon
      const shadowPts = [
        stateTo3D(portfolio.prior, 0.008),
        ...portfolio.trajectory.map((t) => stateTo3D(t.state, 0.008)),
      ];
      const ribbonPts = [
        stateTo3D(portfolio.prior, 0.044),
        ...portfolio.trajectory.map((t) => stateTo3D(t.state, 0.044)),
      ];
      drawPath3D(ctx, shadowPts, cssW, cssH, "rgba(2, 6, 14, 0.65)", 3.0);
      drawPath3D(ctx, ribbonPts, cssW, cssH, hasDivergence ? branchColor : "#38bdf8", 2.25);

      // Bifurcation vector arrow connecting Baseline -> What-If
      if (hasDivergence && baselinePortfolio) {
        const bEnd3D = stateTo3D(baselinePortfolio.final, 0.046);
        const cEnd3D = ribbonPts[ribbonPts.length - 1];
        const pb = project3D(bEnd3D.u, bEnd3D.v, bEnd3D.z, cssW, cssH);
        const pc = project3D(cEnd3D.u, cEnd3D.v, cEnd3D.z, cssW, cssH);
        if (Math.hypot(pc.sx - pb.sx, pc.sy - pb.sy) > 8) {
          ctx.save();
          ctx.beginPath();
          ctx.setLineDash([3, 2]);
          ctx.moveTo(pb.sx, pb.sy);
          ctx.lineTo(pc.sx, pc.sy);
          ctx.strokeStyle = branchColor;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }

      // R_0 Prior Origin Anchor Pin
      const p0Surf = project3D(shadowPts[0].u, shadowPts[0].v, shadowPts[0].z, cssW, cssH);
      const p0Top = project3D(ribbonPts[0].u, ribbonPts[0].v, ribbonPts[0].z, cssW, cssH);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0Surf.sx, p0Surf.sy);
      ctx.lineTo(p0Top.sx, p0Top.sy);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p0Top.sx, p0Top.sy, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = "#07090e";
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = isPlain ? "600 11px 'Inter', -apple-system, sans-serif" : "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(isPlain ? "Start" : "R\u2080", p0Top.sx + 7, p0Top.sy + 3);
      ctx.restore();

      // Interactive Milestone Nodes + Hit-Testing Registry
      hitNodes = [];
      const focusId = hoveredId || hoveredTimelineId || selectedId;
      portfolio.trajectory.forEach((step, idx) => {
        const pt3 = ribbonPts[idx + 1];
        const p = project3D(pt3.u, pt3.v, pt3.z, cssW, cssH);
        const isFinal = idx === portfolio.trajectory.length - 1;
        const isFocus = step.instrument_id === focusId;
        hitNodes.push({
          id: step.instrument_id,
          date: step.date,
          title: (titleById && titleById.get(step.instrument_id)) || step.instrument_id,
          state: step.state,
          sx: p.sx,
          sy: p.sy,
          r: isFinal ? 12 : 9,
        });

        if (isFinal) return;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, isFocus ? 6.0 : step.cliff_active ? 3.8 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = isFocus
          ? "#38bdf8"
          : step.cliff_active
            ? "rgba(245, 158, 11, 0.92)"
            : "rgba(226, 232, 240, 0.88)";
        ctx.fill();
        if (isFocus) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      });

      // Current "Now" Beacon + Surface Drop Pin
      const lastSurf = project3D(
        shadowPts[shadowPts.length - 1].u,
        shadowPts[shadowPts.length - 1].v,
        shadowPts[shadowPts.length - 1].z,
        cssW,
        cssH
      );
      const lastTop = project3D(
        ribbonPts[ribbonPts.length - 1].u,
        ribbonPts[ribbonPts.length - 1].v,
        ribbonPts[ribbonPts.length - 1].z,
        cssW,
        cssH
      );
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lastSurf.sx, lastSurf.sy);
      ctx.lineTo(lastTop.sx, lastTop.sy);
      ctx.strokeStyle = cliffActive ? "rgba(245, 158, 11, 0.82)" : "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (cliffActive) {
        ctx.beginPath();
        ctx.arc(lastTop.sx, lastTop.sy, 17, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(lastTop.sx, lastTop.sy, 13, 0, Math.PI * 2);
      ctx.fillStyle = cliffActive
        ? "rgba(245, 158, 11, 0.30)"
        : hasDivergence
          ? `${branchColor}33`
          : "rgba(56, 189, 248, 0.24)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(lastTop.sx, lastTop.sy, 5.8, 0, Math.PI * 2);
      ctx.fillStyle = cliffActive ? "#f59e0b" : hasDivergence ? branchColor : "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = isPlain ? "700 11.5px 'Inter', -apple-system, sans-serif" : "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = cliffActive ? "#fcd34d" : "#eef3fb";
      const nowLabel = isPlain
        ? cliffActive
          ? "Zoo Cliff"
          : hasDivergence
            ? "What-If"
            : "Today"
        : cliffActive
          ? "p(zoo)"
          : hasDivergence
            ? "What-If"
            : "Now";
      ctx.fillText(nowLabel, lastTop.sx + 10, lastTop.sy + 4);
      ctx.restore();

      // Vertex Landmark Labels (Abundance Summit, Orwell Trough, Doom Gravity Well)
      const labelPts = [
        {
          u: 0,
          v: 1.09,
          z: potentialElevation(0, 0, 1) * Z_SCALE + 0.14,
          title: isPlain ? "ABUNDANCE" : "p(ABUNDANCE)",
          sub: isPlain ? "Open Future · High Ground" : "Elevated Ridge",
          color: "#6ee7b7",
          align: "center",
        },
        {
          u: -SQRT3_HALF - 0.1,
          v: -0.58,
          z: potentialElevation(1, 0, 0) * Z_SCALE - 0.04,
          title: isPlain ? "ORWELL" : "p(ORWELL)",
          sub: isPlain ? "Central Control Valley" : "Technocratic Trough",
          color: "#fda4af",
          align: "left",
        },
        {
          u: SQRT3_HALF + 0.08,
          v: -0.56,
          z: potentialElevation(0, 1, 0) * Z_SCALE - 0.06,
          title: isPlain ? "DOOM" : "p(DOOM)",
          sub: isPlain ? "Catastrophic Gravity Well" : "Gravity Well",
          color: "#fcd34d",
          align: "right",
        },
      ];

      ctx.save();
      for (const lp of labelPts) {
        const p = project3D(lp.u, lp.v, lp.z, cssW, cssH);
        const x = clamp(p.sx, lp.align === "left" ? 12 : lp.align === "center" ? 72 : 108, cssW - (lp.align === "right" ? 12 : lp.align === "center" ? 72 : 108));
        const y = clamp(p.sy, 22, cssH - 28);
        ctx.textAlign = lp.align;
        ctx.font = isPlain
          ? "700 12.5px 'Space Grotesk', Inter, sans-serif"
          : "700 11.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = lp.color;
        ctx.fillText(lp.title, x, y);
        ctx.font = isPlain
          ? "500 10.5px 'Inter', -apple-system, sans-serif"
          : "500 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "rgba(203, 213, 225, 0.74)";
        ctx.fillText(lp.sub, x, y + 14);
      }
      ctx.restore();

      // Compact p(zoo) Overlay HUD Pill anchored in top-left open sky (never collides with Abundance apex)
      if (zooOverlay && !hoveredId) {
        const agencyPct = Math.round(ratchet.capacity_c * 100);
        const badgeTxt = isPlain
          ? cliffActive
            ? `Zoo Cliff Breached \u00b7 ${Math.round(zooPhi * 100)}% spillover`
            : `Human Agency Safe \u00b7 ${agencyPct}%`
          : cliffActive
            ? `p(zoo) BREACH \u00b7 \u03c6=${Math.round(zooPhi * 100)}%`
            : `p(zoo) SAFE \u00b7 C=${ratchet.capacity_c.toFixed(2)}`;
        ctx.save();
        ctx.font = isPlain
          ? "600 10.5px 'Inter', -apple-system, sans-serif"
          : "700 9.5px 'JetBrains Mono', monospace";
        const bw = ctx.measureText(badgeTxt).width + 16;
        const bx = 10;
        ctx.fillStyle = cliffActive ? "rgba(34, 18, 6, 0.92)" : "rgba(10, 24, 28, 0.88)";
        ctx.strokeStyle = cliffActive ? "rgba(245, 158, 11, 0.78)" : "rgba(16, 185, 129, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, 10, bw, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = cliffActive ? "#fef08a" : "#6ee7b7";
        ctx.textAlign = "left";
        ctx.fillText(badgeTxt, bx + 8, 24.5);
        ctx.restore();
      }

      // Subtle interactive hint in bottom-left until the user drags
      if (!hasDragged && !hoveredId && cssW >= 360) {
        ctx.save();
        ctx.font = "500 10.5px 'Inter', -apple-system, sans-serif";
        ctx.fillStyle = "rgba(148, 163, 184, 0.58)";
        ctx.textAlign = "left";
        ctx.fillText("Drag to spin 3D map \u00b7 Click any dot to inspect", 12, cssH - 10);
        ctx.restore();
      }

      // Hover Tooltip Banner inside canvas top-left when pointing at a milestone
      if (hoveredId) {
        const hn = hitNodes.find((n) => n.id === hoveredId);
        if (hn) {
          const text = `${hn.date} · ${hn.title.length > 46 ? `${hn.title.slice(0, 45)}…` : hn.title}`;
          const stats = isPlain
            ? `Orwell ${fmtPct(hn.state.p_orwell)} · Doom ${fmtPct(hn.state.p_doom)} · Abundance ${fmtPct(hn.state.p_abundance)}`
            : `O ${fmtPct(hn.state.p_orwell)} · D ${fmtPct(hn.state.p_doom)} · A ${fmtPct(hn.state.p_abundance)}`;
          ctx.save();
          ctx.font = isPlain
            ? "600 11.5px 'Inter', -apple-system, sans-serif"
            : "600 11px 'JetBrains Mono', monospace";
          const tw = Math.min(cssW - 24, Math.max(ctx.measureText(text).width, ctx.measureText(stats).width) + 20);
          ctx.fillStyle = "rgba(7, 9, 14, 0.92)";
          ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(10, 10, tw, 40, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#eef3fb";
          ctx.textAlign = "left";
          ctx.fillText(text, 19, 26);
          ctx.fillStyle = "#94a3b8";
          ctx.fillText(stats, 19, 42);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    function pickNode(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = null;
      let bestD = Infinity;
      for (const n of hitNodes) {
        const d = Math.hypot(n.sx - x, n.sy - y);
        if (d <= n.r + 3 && d < bestD) {
          best = n;
          bestD = d;
        }
      }
      return best;
    }

    canvas.addEventListener("pointerdown", (ev) => {
      dragging = true;
      dragMoved = false;
      lastPtr = { x: ev.clientX, y: ev.clientY };
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(ev.pointerId);
        } catch (_e) {
          // Ignore synthetic pointer events
        }
      }
    });

    canvas.addEventListener("pointermove", (ev) => {
      if (dragging) {
        const dx = ev.clientX - lastPtr.x;
        const dy = ev.clientY - lastPtr.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) {
          dragMoved = true;
          hasDragged = true;
        }
        cam.yaw += dx * 0.0085;
        cam.pitch = clamp(cam.pitch + dy * 0.0075, 0.22, 1.38);
        lastPtr = { x: ev.clientX, y: ev.clientY };
        render();
        return;
      }

      const hit = pickNode(ev.clientX, ev.clientY);
      const nextHover = hit ? hit.id : null;
      canvas.style.cursor = hit ? "pointer" : "grab";
      if (nextHover !== hoveredId) {
        hoveredId = nextHover;
        render();
      }
    });

    const endDrag = (ev) => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved && ev) {
        const hit = pickNode(ev.clientX, ev.clientY);
        if (hit && callbacks.onSelect) {
          callbacks.onSelect(hit.id);
        }
      }
    };

    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", () => {
      dragging = false;
    });
    canvas.addEventListener("pointerleave", () => {
      if (hoveredId !== null) {
        hoveredId = null;
        render();
      }
    });
    canvas.addEventListener("dblclick", () => {
      cam.yaw = DEFAULT_CAMERA.yaw;
      cam.pitch = DEFAULT_CAMERA.pitch;
      render();
    });

    return {
      render,
      resetCamera() {
        cam.yaw = DEFAULT_CAMERA.yaw;
        cam.pitch = DEFAULT_CAMERA.pitch;
        render();
      },
    };
  }

  /* ── 2D Top-Down Flow Field, Doom Gravity Contours & Bifurcation SVG ── */

  function render2DFlow(svgEl, opts) {
    if (!svgEl) return;
    const {
      portfolio,
      baselinePortfolio,
      lens,
      enableCoupling,
      selectedId,
      hoveredTimelineId,
      titleById,
      onSelect,
      plainMode,
    } = opts;
    const isPlain = Boolean(plainMode);

    const vA = { x: 230, y: 38 };
    const vO = { x: 58, y: 334 };
    const vD = { x: 402, y: 334 };

    function toXY(s) {
      return {
        x: s.ternary_a * vA.x + s.ternary_o * vO.x + s.ternary_d * vD.x,
        y: s.ternary_a * vA.y + s.ternary_o * vO.y + s.ternary_d * vD.y,
      };
    }

    function uvToSvg(u, v) {
      // Exact linear mapping matching vA=(0,1), vO=(-sqrt3/2,-0.5), vD=(+sqrt3/2,-0.5)
      const cx = (vA.x + vO.x + vD.x) / 3;
      const cy = (vA.y + vO.y + vD.y) / 3;
      const rad = cy - vA.y;
      return {
        x: cx + u * rad,
        y: cy - v * rad,
      };
    }

    const parts = [];
    parts.push(`
      <defs>
        <clipPath id="triClipV5">
          <polygon points="${vA.x},${vA.y} ${vO.x},${vO.y} ${vD.x},${vD.y}" />
        </clipPath>
        <radialGradient id="gradAbundV5" cx="50%" cy="10%" r="58%">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="gradOrwellV5" cx="12%" cy="88%" r="58%">
          <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.26" />
          <stop offset="100%" stop-color="#f43f5e" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="gradDoomV5" cx="88%" cy="88%" r="48%">
          <stop offset="0%" stop-color="#ef4444" stop-opacity="0.46" />
          <stop offset="45%" stop-color="#f59e0b" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
        </radialGradient>
      </defs>
    `);

    // Base triangle + terrain elevation tint gradients
    parts.push(`<polygon points="${vA.x},${vA.y} ${vO.x},${vO.y} ${vD.x},${vD.y}" fill="#0c111d" />`);
    parts.push(`<g clip-path="url(#triClipV5)">`);
    parts.push(`<rect x="0" y="0" width="460" height="390" fill="url(#gradAbundV5)" />`);
    parts.push(`<rect x="0" y="0" width="460" height="390" fill="url(#gradOrwellV5)" />`);
    parts.push(`<rect x="0" y="0" width="460" height="390" fill="url(#gradDoomV5)" />`);

    // Subtle barycentric guide lines
    for (const frac of [0.25, 0.5, 0.75]) {
      const p1 = { x: vO.x + frac * (vA.x - vO.x), y: vO.y + frac * (vA.y - vO.y) };
      const p2 = { x: vD.x + frac * (vA.x - vD.x), y: vD.y + frac * (vA.y - vD.y) };
      parts.push(`<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="rgba(148,163,184,0.11)" stroke-width="1" />`);
    }

    const ratchet = portfolio && portfolio.ratchet ? portfolio.ratchet : null;
    const zooOverlay = Boolean(ratchet && ratchet.enabled);
    const cliffActive = Boolean(ratchet && ratchet.cliff_active);
    const zooPhi = ratchet ? clamp(ratchet.phi_zoo || 0, 0, 1) : 0;

    // Concentric Doom Gravity Well depth rings & Critical Rim
    for (const [rad, op, dash] of [
      [42, 0.55, ""],
      [84, 0.75, 'stroke-dasharray="5 3"'],
      [130, 0.30, ""],
    ]) {
      parts.push(`<circle cx="${vD.x}" cy="${vD.y}" r="${rad}" fill="none" stroke="rgba(245,158,11,${op})" stroke-width="${rad === 84 ? 1.4 : 1}" ${dash} />`);
    }
    // Orwell valley wide contour + Abundance summit ridge contour
    parts.push(`<circle cx="${vO.x}" cy="${vO.y}" r="118" fill="none" stroke="rgba(244,63,94,0.28)" stroke-width="1" stroke-dasharray="3 4" />`);
    parts.push(
      `<circle cx="${vA.x}" cy="${vA.y}" r="102" fill="none" stroke="${
        cliffActive ? "rgba(244,63,94,0.72)" : "rgba(16,185,129,0.34)"
      }" stroke-width="${cliffActive ? 1.6 : 1}" stroke-dasharray="${cliffActive ? "5 3" : "3 4"}" />`
    );

    // 2D p(zoo) Spillway Corridor Overlay (Orwell -> Doom saddle + chevrons + hysteresis lock)
    if (zooOverlay) {
      const pL = { x: vO.x + 0.25 * (vA.x - vO.x), y: vO.y + 0.25 * (vA.y - vO.y) };
      const pR = { x: vD.x + 0.25 * (vA.x - vD.x), y: vD.y + 0.25 * (vA.y - vD.y) };
      const bandFill = cliffActive ? "rgba(245,158,11,0.18)" : "rgba(245,158,11,0.08)";
      const bandStroke = cliffActive ? "rgba(252,211,77,0.85)" : "rgba(245,158,11,0.42)";
      parts.push(
        `<polygon points="${vO.x},${vO.y} ${pL.x.toFixed(1)},${pL.y.toFixed(1)} ${pR.x.toFixed(1)},${pR.y.toFixed(1)} ${vD.x},${vD.y}" fill="${bandFill}" />`
      );
      parts.push(
        `<line x1="${pL.x.toFixed(1)}" y1="${pL.y.toFixed(1)}" x2="${pR.x.toFixed(1)}" y2="${pR.y.toFixed(1)}" stroke="${bandStroke}" stroke-width="${cliffActive ? 1.6 : 1.1}" stroke-dasharray="5 4" />`
      );

      // 3 directional Orwell -> Doom spillway chevrons
      const chevCol = cliffActive ? "rgba(252,211,77,0.92)" : "rgba(245,158,11,0.45)";
      const yCh = vO.y - 24;
      for (const [x1, x2] of [
        [124, 178],
        [198, 252],
        [272, 326],
      ]) {
        parts.push(`<line x1="${x1}" y1="${yCh}" x2="${x2}" y2="${yCh}" stroke="${chevCol}" stroke-width="${cliffActive ? 2.1 : 1.3}" />`);
        parts.push(`<polygon points="${x2 + 2},${yCh} ${x2 - 5},${yCh - 4} ${x2 - 5},${yCh + 4}" fill="${chevCol}" />`);
      }
      const spillTxt = isPlain
        ? cliffActive
          ? "ZOO-CLIFF SPILLWAY \u2192 DOOM"
          : "ZOO-CLIFF ZONE (SAFE)"
        : cliffActive
          ? "p(zoo) SPILLWAY \u2192 DOOM"
          : "p(zoo) CLIFF ZONE (SAFE)";
      parts.push(
        `<text x="${vA.x}" y="${(pL.y + 15).toFixed(1)}" text-anchor="middle" fill="${cliffActive ? "#fef08a" : "#fcd34d"}" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">${spillTxt}</text>`
      );
      if (cliffActive) {
        parts.push(
          `<text x="${vA.x}" y="${(vA.y + 114).toFixed(1)}" text-anchor="middle" fill="#fda4af" font-size="9" font-weight="600" font-family="Inter, sans-serif">${isPlain ? "Harder to reach Abundance" : "Hysteresis Lock"}</text>`
        );
      }
    }

    // Live Vector Field Arrows (-grad V + Coupling C + Stage 4.5 p(zoo) Spillover)
    for (const s of MESH.fieldSamples) {
      const { fu, fv } = localFlowUV(s.tO, s.tD, s.tA, lens, enableCoupling, ratchet);
      const mag = Math.hypot(fu, fv);
      if (mag < 0.015) continue;
      const len = clamp(mag * 28, 7, 17);
      const p0 = uvToSvg(s.u, s.v);
      const ux = (fu / mag) * len;
      const uy = -(fv / mag) * len;
      const x2 = p0.x + ux;
      const y2 = p0.y + uy;
      const col =
        cliffActive && s.tA < 0.35
          ? "rgba(252,211,77,0.82)"
          : s.tD > 0.32
            ? "rgba(252,211,77,0.62)"
            : s.tO > 0.42
              ? "rgba(253,164,175,0.48)"
              : "rgba(125,211,252,0.44)";
      const ang = Math.atan2(uy, ux);
      const hx1 = x2 - 4.2 * Math.cos(ang - 0.55);
      const hy1 = y2 - 4.2 * Math.sin(ang - 0.55);
      const hx2 = x2 - 4.2 * Math.cos(ang + 0.55);
      const hy2 = y2 - 4.2 * Math.sin(ang + 0.55);
      parts.push(`<line x1="${p0.x.toFixed(1)}" y1="${p0.y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${cliffActive && s.tA < 0.35 ? 1.4 : 1.2}" />`);
      parts.push(`<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${hx1.toFixed(1)},${hy1.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}" fill="${col}" />`);
    }

    parts.push(`</g>`);

    // Triangle border + vertex labels
    parts.push(`<polygon points="${vA.x},${vA.y} ${vO.x},${vO.y} ${vD.x},${vD.y}" fill="none" stroke="#334155" stroke-width="1.5" />`);
    const vFont = isPlain ? "Space Grotesk, Inter, sans-serif" : "JetBrains Mono, monospace";
    parts.push(`<text x="${vA.x}" y="22" text-anchor="middle" fill="#6ee7b7" font-size="12" font-weight="700" font-family="${vFont}">${isPlain ? "ABUNDANCE" : "p(ABUNDANCE)"}</text>`);
    parts.push(`<text x="${vO.x - 4}" y="356" text-anchor="start" fill="#fda4af" font-size="12" font-weight="700" font-family="${vFont}">${isPlain ? "ORWELL · CONTROL" : "p(ORWELL)"}</text>`);
    parts.push(`<text x="${vD.x + 4}" y="356" text-anchor="end" fill="#fcd34d" font-size="12" font-weight="700" font-family="${vFont}">${isPlain ? "DOOM WELL" : "p(DOOM) WELL"}</text>`);

    // Compact p(zoo) HUD chip anchored top-left clear of Abundance apex
    if (zooOverlay) {
      const agencyPct = Math.round(ratchet.capacity_c * 100);
      const chipTxt = isPlain
        ? cliffActive
          ? `Zoo Cliff Breached \u00b7 ${Math.round(zooPhi * 100)}%`
          : `Agency Safe \u00b7 ${agencyPct}%`
        : cliffActive
          ? `p(zoo) BREACH \u00b7 \u03c6=${Math.round(zooPhi * 100)}%`
          : `p(zoo) SAFE \u00b7 C=${ratchet.capacity_c.toFixed(2)}`;
      const cw = chipTxt.length * (isPlain ? 5.8 : 6.0) + 16;
      const cx = 8;
      parts.push(
        `<rect x="${cx}" y="8" width="${cw.toFixed(1)}" height="20" rx="5" fill="${
          cliffActive ? "rgba(34,18,6,0.92)" : "rgba(10,24,28,0.88)"
        }" stroke="${cliffActive ? "rgba(245,158,11,0.78)" : "rgba(16,185,129,0.55)"}" stroke-width="1" />`
      );
      parts.push(
        `<text x="${cx + 8}" y="21" fill="${cliffActive ? "#fef08a" : "#6ee7b7"}" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">${escapeHtml(chipTxt)}</text>`
      );
    }

    // Ghost Baseline Path when diverging
    const hasDivergence = portfoliosDiverge(portfolio, baselinePortfolio);
    const branchColor = hasDivergence ? findBranchColor(portfolio.final, baselinePortfolio.final) : "#38bdf8";

    if (hasDivergence && baselinePortfolio) {
      const basePts = [toXY(baselinePortfolio.prior), ...baselinePortfolio.trajectory.map((t) => toXY(t.state))];
      const baseStr = basePts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      parts.push(`<polyline points="${baseStr}" fill="none" stroke="rgba(203,213,225,0.45)" stroke-width="1.6" stroke-dasharray="4 4" />`);
      const bEnd = basePts[basePts.length - 1];
      parts.push(`<rect x="${(bEnd.x - 4).toFixed(1)}" y="${(bEnd.y - 4).toFixed(1)}" width="8" height="8" transform="rotate(45 ${bEnd.x.toFixed(1)} ${bEnd.y.toFixed(1)})" fill="#07090e" stroke="#cbd5e1" stroke-width="1.6"><title>Factual default baseline</title></rect>`);
      parts.push(`<text x="${(bEnd.x + 9).toFixed(1)}" y="${(bEnd.y + 3).toFixed(1)}" fill="#cbd5e1" font-size="10" font-family="JetBrains Mono, monospace">Baseline</text>`);
    }

    // Active Trajectory
    const pts = [toXY(portfolio.prior), ...portfolio.trajectory.map((t) => toXY(t.state))];
    const polyStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    parts.push(`<polyline points="${polyStr}" fill="none" stroke="${branchColor}" stroke-width="2.1" stroke-opacity="0.88" />`);

    if (hasDivergence && baselinePortfolio) {
      const bEnd = toXY(baselinePortfolio.final);
      const cEnd = pts[pts.length - 1];
      if (Math.hypot(cEnd.x - bEnd.x, cEnd.y - bEnd.y) > 6) {
        parts.push(`<line x1="${bEnd.x.toFixed(1)}" y1="${bEnd.y.toFixed(1)}" x2="${cEnd.x.toFixed(1)}" y2="${cEnd.y.toFixed(1)}" stroke="${branchColor}" stroke-width="1.8" stroke-dasharray="3 2" />`);
      }
    }

    parts.push(`<circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="4.8" fill="#07090e" stroke="#cbd5e1" stroke-width="1.8"><title>Starting baseline prior</title></circle>`);
    parts.push(`<text x="${(pts[0].x + 8).toFixed(1)}" y="${(pts[0].y + 4).toFixed(1)}" fill="#94a3b8" font-size="10.5" font-family="${isPlain ? "Inter, sans-serif" : "JetBrains Mono, monospace"}">${isPlain ? "Start" : "R&#x2080;"}</text>`);

    const highlightId = hoveredTimelineId || selectedId;
    portfolio.trajectory.forEach((step, idx) => {
      const p = pts[idx + 1];
      const isHighlighted = step.instrument_id === highlightId;
      const isFinal = idx === portfolio.trajectory.length - 1;
      if (isFinal) return;
      const tipTitle = (titleById && titleById.get(step.instrument_id)) || step.instrument_id;
      const dotFill = isHighlighted ? "#38bdf8" : step.cliff_active ? "#f59e0b" : "#cbd5e1";
      parts.push(
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isHighlighted ? 6.2 : step.cliff_active ? 3.8 : 3.4}" fill="${dotFill}" stroke="${isHighlighted ? "#ffffff" : "none"}" stroke-width="1.4" opacity="0.92" style="cursor:pointer" data-inst="${escapeHtml(step.instrument_id)}"><title>${escapeHtml(step.date)}: ${escapeHtml(tipTitle)}</title></circle>`
      );
    });

    const last = pts[pts.length - 1];
    const lastStep = portfolio.trajectory.length ? portfolio.trajectory[portfolio.trajectory.length - 1] : null;
    const lastAttr = lastStep ? ` style="cursor:pointer" data-inst="${escapeHtml(lastStep.instrument_id)}"` : "";
    const lastTip = lastStep
      ? `${escapeHtml(lastStep.date)}: ${escapeHtml((titleById && titleById.get(lastStep.instrument_id)) || lastStep.instrument_id)} (Current)`
      : "Current portfolio state";
    if (cliffActive) {
      parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="16" fill="none" stroke="rgba(245,158,11,0.72)" stroke-width="1.5" stroke-dasharray="3 3" />`);
    }
    parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="12" fill="${cliffActive ? "rgba(245,158,11,0.28)" : hasDivergence ? `${branchColor}33` : "rgba(56,189,248,0.22)"}" />`);
    parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="5.8" fill="${cliffActive ? "#f59e0b" : branchColor}" stroke="#ffffff" stroke-width="1.8"${lastAttr}><title>${lastTip}</title></circle>`);
    const endTxt = isPlain
      ? cliffActive
        ? "Zoo Cliff"
        : hasDivergence
          ? "What-If"
          : "Today"
      : cliffActive
        ? "p(zoo)"
        : hasDivergence
          ? "What-If"
          : "Now";
    parts.push(`<text x="${(last.x + 11).toFixed(1)}" y="${(last.y + 4).toFixed(1)}" fill="${cliffActive ? "#fcd34d" : "#e0f2fe"}" font-size="10.5" font-weight="700" font-family="${isPlain ? "Inter, sans-serif" : "JetBrains Mono, monospace"}">${endTxt}</text>`);

    svgEl.innerHTML = parts.join("");
    svgEl.querySelectorAll("[data-inst]").forEach((node) => {
      node.addEventListener("click", () => {
        if (onSelect) onSelect(node.getAttribute("data-inst"));
      });
    });
  }

  return {
    create3DController,
    render2DFlow,
    portfoliosDiverge,
  };
});
