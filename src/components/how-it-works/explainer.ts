import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ACT_LENGTH, DURATION, clamp01, easeInOut, easeOut, easeOutBack, fadeWindow, progress } from "./timeline";

// Three.js explainer of the game loop: the call, the evaluation and the rewards.
// Every frame is a pure function of the time `t`, so the animation can be paused,
// rewound and recorded to video frame by frame.

const PX = 220; // canvas pixels per world unit for text textures

const COLORS = {
  primary: "#3156d6",
  primaryDark: "#1f3a9e",
  ink: "#0f172a",
  muted: "#64748b",
  bubble: "#ffffff",
  track: "#dfe5f1",
  green: "#10b981",
  amber: "#f59e0b",
  red: "#ef4444",
  gold: "#f5b301",
};

type Fader = { object: THREE.Object3D; materials: THREE.Material[] };

let cachedFont: string | null = null;
function fontFamily(): string {
  if (cachedFont) return cachedFont;
  const fromCss = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim();
  cachedFont = `${fromCss ? `${fromCss}, ` : ""}"Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  return cachedFont;
}

function font(weight: number, sizeUnits: number): string {
  return `${weight} ${Math.round(sizeUnits * PX)}px ${fontFamily()}`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidthPx: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidthPx && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A plane with a canvas texture of the given world size, drawn by `draw`. */
function canvasPlane(
  widthUnits: number,
  heightUnits: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(widthUnits * PX);
  canvas.height = Math.ceil(heightUnits * PX);
  const ctx = canvas.getContext("2d")!;
  draw(ctx, canvas.width, canvas.height);
  const texture = canvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthUnits, heightUnits), material);
  const redraw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    draw(ctx, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  return { mesh, redraw, ctx, canvas };
}

type TextOptions = {
  size?: number;
  weight?: number;
  color?: string;
  background?: string | null;
  border?: string | null;
  padding?: number;
  radius?: number;
  maxWidth?: number;
  align?: CanvasTextAlign;
  lineHeight?: number;
};

/** Text (optionally in a rounded box) as a plane sized to fit its content. */
function textPlane(text: string, options: TextOptions = {}) {
  const size = options.size ?? 0.22;
  const padding = options.padding ?? (options.background ? 0.18 : 0.02);
  const lineHeight = (options.lineHeight ?? 1.3) * size;
  const measure = document.createElement("canvas").getContext("2d")!;
  measure.font = font(options.weight ?? 500, size);
  const maxPx = (options.maxWidth ?? 20) * PX;
  const lines = wrap(measure, text, maxPx);
  const widest = Math.max(...lines.map((l) => measure.measureText(l).width)) / PX;
  const width = widest + padding * 2;
  const height = lines.length * lineHeight + padding * 2 - (lineHeight - size) * 0.4;

  const plane = canvasPlane(width, height, (ctx, w, h) => {
    if (options.background) {
      ctx.fillStyle = options.background;
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, (options.radius ?? 0.22) * PX);
      ctx.fill();
      if (options.border) {
        ctx.strokeStyle = options.border;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(1.5, 1.5, w - 3, h - 3, (options.radius ?? 0.22) * PX);
        ctx.stroke();
      }
    }
    ctx.font = font(options.weight ?? 500, size);
    ctx.fillStyle = options.color ?? COLORS.ink;
    ctx.textBaseline = "top";
    const align = options.align ?? "left";
    ctx.textAlign = align;
    const x = align === "center" ? w / 2 : align === "right" ? w - padding * PX : padding * PX;
    lines.forEach((line, i) => ctx.fillText(line, x, (padding + i * lineHeight + size * 0.08) * PX));
  });
  return { ...plane, width, height };
}

/** Fixed-size label whose text can change (score counters, XP). */
function dynamicLabel(widthUnits: number, heightUnits: number, options: TextOptions & { initial: string }) {
  let current = options.initial;
  const plane = canvasPlane(widthUnits, heightUnits, (ctx, w, h) => {
    ctx.font = font(options.weight ?? 700, options.size ?? 0.3);
    ctx.fillStyle = options.color ?? COLORS.ink;
    ctx.textAlign = options.align ?? "center";
    ctx.textBaseline = "middle";
    const x = ctx.textAlign === "center" ? w / 2 : ctx.textAlign === "right" ? w : 0;
    ctx.fillText(current, x, h / 2);
  });
  return {
    mesh: plane.mesh,
    set(text: string) {
      if (text === current) return;
      current = text;
      plane.redraw();
    },
  };
}

function collectMaterials(object: THREE.Object3D): THREE.Material[] {
  const materials: THREE.Material[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.material) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity;
      m.transparent = true;
      materials.push(m);
    }
  });
  return materials;
}

function fader(object: THREE.Object3D): Fader {
  return { object, materials: collectMaterials(object) };
}

function setOpacity(f: Fader, opacity: number) {
  const o = clamp01(opacity);
  f.object.visible = o > 0.002;
  for (const m of f.materials) m.opacity = (m.userData.baseOpacity as number) * o;
}

/** Matte by default so colors stay saturated; metallic parts pass envMapIntensity: 1. */
function standard(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, envMapIntensity: 0.25, ...extra });
}

function scoreColor(score: number) {
  return score >= 80 ? COLORS.green : score >= 60 ? COLORS.amber : COLORS.red;
}

function drawCheck(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color = COLORS.green) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = r * 0.28;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.45, cy + r * 0.02);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.38);
  ctx.lineTo(cx + r * 0.5, cy - r * 0.35);
  ctx.stroke();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFlame(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.2);
  ctx.bezierCurveTo(cx + r * 1.1, cy - r * 0.2, cx + r * 0.9, cy + r, cx, cy + r);
  ctx.bezierCurveTo(cx - r * 0.9, cy + r, cx - r * 1.1, cy - r * 0.2, cx, cy - r * 1.2);
  ctx.fill();
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.45, r * 0.38, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Seeded pseudo-random numbers so confetti looks the same in every recording. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------

function buildHeadset() {
  const group = new THREE.Group();
  const blue = standard(COLORS.primary, { metalness: 0.35, roughness: 0.35, envMapIntensity: 0.8 });
  const dark = standard("#1e293b", { roughness: 0.6, envMapIntensity: 0.8 });
  const soft = standard("#334155", { roughness: 0.9, envMapIntensity: 0.8 });

  const band = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 20, 64, Math.PI), blue);
  group.add(band);
  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 40), dark);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 1.15, -0.1, 0);
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 16, 40), soft);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.set(side * 0.98, -0.1, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.36, 40), blue);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(side * 1.2, -0.1, 0);
    group.add(cup, cushion, cap);
  }
  const boom = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.2, -0.35, 0.15),
        new THREE.Vector3(-1.05, -0.95, 0.55),
        new THREE.Vector3(-0.45, -1.2, 0.85),
      ]),
      32,
      0.045,
      12,
    ),
    dark,
  );
  const mic = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), blue);
  mic.position.set(-0.42, -1.21, 0.86);
  group.add(boom, mic);
  return group;
}

function buildCallAct() {
  const group = new THREE.Group();

  const headset = buildHeadset();
  headset.position.set(-3.7, -0.15, 0);
  group.add(headset);

  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.62, 72),
      new THREE.MeshBasicMaterial({
        color: COLORS.primary,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.position.set(-3.7, -0.15, -0.4);
    group.add(ring);
    return ring;
  });

  const connected = canvasPlane(3.1, 0.52, (ctx, w, h) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = COLORS.green;
    ctx.beginPath();
    ctx.arc(h / 2, h / 2, h * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = font(600, 0.22);
    ctx.fillStyle = COLORS.ink;
    ctx.textBaseline = "middle";
    ctx.fillText("Call connected", h * 0.85, h / 2 + 2);
    ctx.font = font(500, 0.2);
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = "right";
    ctx.fillText("00:12", w - h * 0.35, h / 2 + 2);
  });
  connected.mesh.position.set(-3.7, 2.05, 0.2);
  group.add(connected.mesh);

  const script = [
    { role: "agent", text: "Thank you for calling SkyLink Mobile, my name is Ana. How can I help you?", at: 2.2 },
    { role: "customer", text: "Hi! I moved last week and I need to change my address.", at: 3.9 },
    { role: "agent", text: "Of course. Can I have your account number, please?", at: 5.5 },
    { role: "customer", text: "Sure, it's SL-48213.", at: 7.0 },
  ] as const;

  let top = 2.75;
  const bubbles = script.map((line) => {
    const agent = line.role === "agent";
    const bubble = textPlane(line.text, {
      size: 0.23,
      weight: 500,
      maxWidth: 4.6,
      color: agent ? "#ffffff" : COLORS.ink,
      background: agent ? COLORS.primary : COLORS.bubble,
      border: agent ? null : "#d8deea",
      padding: 0.2,
      radius: 0.26,
    });
    const tag = textPlane(agent ? "YOU · AGENT" : "CUSTOMER", {
      size: 0.13,
      weight: 700,
      color: agent ? COLORS.primaryDark : COLORS.muted,
    });
    const y = top - bubble.height / 2 - 0.22;
    top -= bubble.height + 0.42;
    const x = agent ? 6.1 - bubble.width / 2 : -0.7 + bubble.width / 2;
    const holder = new THREE.Group();
    holder.add(bubble.mesh);
    tag.mesh.position.set(
      agent ? bubble.width / 2 - tag.width / 2 : -bubble.width / 2 + tag.width / 2,
      bubble.height / 2 + 0.13,
      0,
    );
    holder.add(tag.mesh);
    holder.position.set(x, y, 0);
    group.add(holder);
    return {
      holder,
      fader: fader(holder),
      at: line.at,
      baseY: y,
      x,
      width: bubble.width,
      height: bubble.height,
      agent,
    };
  });

  // "Customer is typing" dots before each customer line.
  const typing = new THREE.Group();
  const pill = canvasPlane(0.9, 0.42, (ctx, w, h) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, h / 2);
    ctx.fill();
  });
  typing.add(pill.mesh);
  const dots = [-0.22, 0, 0.22].map((dx) => {
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.06, 20),
      new THREE.MeshBasicMaterial({ color: COLORS.muted }),
    );
    dot.position.set(dx, 0, 0.01);
    typing.add(dot);
    return dot;
  });
  group.add(typing);
  const typingFader = fader(typing);

  const groupFader = fader(group);

  return {
    group,
    update(t: number) {
      setOpacity(groupFader, fadeWindow(t, 0, ACT_LENGTH, 0.6, 0.7));
      headset.rotation.y = Math.sin(t * 0.7) * 0.45 + 0.25;
      headset.rotation.x = Math.sin(t * 0.5) * 0.08;
      headset.position.y = -0.15 + Math.sin(t * 1.4) * 0.08;

      const ringing = 1 - progress(t, 1.4, 2.0);
      rings.forEach((ring, i) => {
        const phase = (t * 0.9 + i / 3) % 1;
        ring.scale.setScalar(1 + phase * 0.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.45 * ringing * groupOpacity(t);
        ring.visible = ringing > 0;
      });
      // Rings shake the headset slightly while ringing.
      headset.rotation.z = ringing > 0 ? Math.sin(t * 40) * 0.04 * ringing : 0;

      const connectedIn = easeOutBack(progress(t, 1.7, 2.2));
      connected.mesh.scale.setScalar(0.6 + 0.4 * connectedIn);
      (connected.mesh.material as THREE.MeshBasicMaterial).opacity = progress(t, 1.7, 2.0) * groupOpacity(t);
      connected.mesh.visible = t > 1.7;

      for (const b of bubbles) {
        const p = easeOutBack(progress(t, b.at, b.at + 0.55));
        setOpacity(b.fader, progress(t, b.at, b.at + 0.3) * groupOpacity(t));
        b.holder.position.y = b.baseY - (1 - p) * 0.5;
        b.holder.scale.setScalar(0.85 + 0.15 * p);
      }

      const nextCustomer = bubbles.find((b) => !b.agent && t >= b.at - 0.9 && t < b.at);
      if (nextCustomer) {
        typing.position.set(-0.7 + 0.45, nextCustomer.baseY + nextCustomer.height / 2 - 0.21, 0);
        setOpacity(typingFader, progress(t, nextCustomer.at - 0.9, nextCustomer.at - 0.7) * groupOpacity(t));
        dots.forEach((dot, i) => (dot.position.y = Math.max(0, Math.sin(t * 9 - i * 0.8)) * 0.07));
      } else {
        setOpacity(typingFader, 0);
      }
    },
  };

  function groupOpacity(t: number) {
    return fadeWindow(t, 0, ACT_LENGTH, 0.6, 0.7);
  }
}

// ---------------------------------------------------------------------------

const SCORES = [
  { label: "Grammar", score: 80 },
  { label: "Vocabulary", score: 78 },
  { label: "Empathy", score: 74 },
  { label: "Protocol", score: 100 },
  { label: "Resolution", score: 80 },
];
const OVERALL = 82; // 80·25% + 78·20% + 74·20% + 100·20% + 80·15%

function buildEvaluationAct() {
  const group = new THREE.Group();
  const start = ACT_LENGTH;

  // Overall score ring.
  const ringCenter = new THREE.Vector3(-4.15, 0.35, 0);
  const track = new THREE.Mesh(
    new THREE.RingGeometry(1.08, 1.3, 96),
    new THREE.MeshBasicMaterial({ color: COLORS.track, side: THREE.DoubleSide }),
  );
  track.position.copy(ringCenter);
  const arcMaterial = new THREE.MeshBasicMaterial({ color: COLORS.green, side: THREE.DoubleSide });
  const arc = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.3, 96, 1, Math.PI / 2, 0.001), arcMaterial);
  arc.position.copy(ringCenter).add(new THREE.Vector3(0, 0, 0.01));
  const scoreLabel = dynamicLabel(1.8, 0.8, { initial: "0", size: 0.62, weight: 700, color: COLORS.ink });
  scoreLabel.mesh.position.copy(ringCenter).add(new THREE.Vector3(0, 0.08, 0.02));
  const caption = textPlane("Overall score", { size: 0.17, weight: 500, color: COLORS.muted });
  caption.mesh.position.copy(ringCenter).add(new THREE.Vector3(0, -0.45, 0.02));
  group.add(track, arc, scoreLabel.mesh, caption.mesh);
  let lastArc = -1;

  // Category bars.
  const bars = SCORES.map((s, i) => {
    const x = -1.75 + i * 0.95;
    const geometry = new THREE.BoxGeometry(0.52, 1, 0.52);
    geometry.translate(0, 0.5, 0);
    const bar = new THREE.Mesh(geometry, standard(scoreColor(s.score), { roughness: 0.35 }));
    bar.position.set(x, -1.75, 0);
    const label = textPlane(s.label, { size: 0.15, weight: 600, color: COLORS.muted, align: "center" });
    label.mesh.position.set(x, -2.0, 0);
    const value = textPlane(String(s.score), { size: 0.2, weight: 700, color: COLORS.ink, align: "center" });
    group.add(bar, label.mesh, value.mesh);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.04, 0.6),
      new THREE.MeshBasicMaterial({ color: COLORS.track }),
    );
    base.position.set(x, -1.77, 0);
    group.add(base);
    return { bar, value, at: start + 1.0 + i * 0.28, height: (s.score / 100) * 3.1 };
  });

  // Correction card.
  const card = canvasPlane(3.75, 1.75, (ctx, w, h) => {
    const p = PX;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 0.2 * p);
    ctx.fill();
    ctx.strokeStyle = "#d8deea";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textBaseline = "top";
    ctx.font = font(700, 0.15);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText("CORRECTION · GRAMMAR", 0.22 * p, 0.18 * p);

    const row = (label: string, before: string, word: string, after: string, y: number, good: boolean) => {
      ctx.font = font(600, 0.14);
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(label, 0.22 * p, y + 0.05 * p);
      let x = 1.0 * p;
      ctx.font = font(500, 0.2);
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(before, x, y);
      x += ctx.measureText(before).width;
      const ww = ctx.measureText(word).width;
      ctx.fillStyle = good ? "#d1fae5" : "#fee2e2";
      ctx.fillRect(x - 4, y - 4, ww + 8, 0.27 * p);
      ctx.fillStyle = good ? "#047857" : "#b91c1c";
      ctx.fillText(word, x, y);
      if (!good) {
        ctx.strokeStyle = "#b91c1c";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, y + 0.11 * p);
        ctx.lineTo(x + ww, y + 0.11 * p);
        ctx.stroke();
      }
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(after, x + ww, y);
    };
    row("YOU SAID", "I will check ", "you", " account.", 0.55 * p, false);
    row("BETTER", "I will check ", "your", " account.", 0.95 * p, true);
    ctx.font = font(500, 0.15);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText("Use the possessive “your” before a noun.", 0.22 * p, 1.38 * p);
  });
  const cardHolder = new THREE.Group();
  cardHolder.add(card.mesh);
  cardHolder.position.set(4.3, 1.05, 0);
  group.add(cardHolder);
  const cardFader = fader(cardHolder);

  // Protocol checklist.
  const steps = ["Greeting", "Verification", "Summary", "Closing"].map((label, i) => {
    const item = canvasPlane(1.8, 0.48, (ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, h / 2);
      ctx.fill();
      drawCheck(ctx, h / 2, h / 2, h * 0.3);
      ctx.font = font(600, 0.18);
      ctx.fillStyle = COLORS.ink;
      ctx.textBaseline = "middle";
      ctx.fillText(label, h * 0.95, h / 2 + 2);
    });
    const col = i % 2;
    const rowIndex = Math.floor(i / 2);
    item.mesh.position.set(3.38 + col * 1.88, -0.55 - rowIndex * 0.62, 0);
    group.add(item.mesh);
    return { mesh: item.mesh, fader: fader(item.mesh), at: start + 4.6 + i * 0.35 };
  });
  const protocolTitle = textPlane("CALL PROTOCOL", { size: 0.14, weight: 700, color: COLORS.muted });
  protocolTitle.mesh.position.set(2.48 + protocolTitle.width / 2, -0.08, 0);
  group.add(protocolTitle.mesh);

  const groupFader = fader(group);
  const opacityAt = (t: number) => fadeWindow(t, start, start + ACT_LENGTH, 0.6, 0.7);

  return {
    group,
    update(t: number) {
      const o = opacityAt(t);
      setOpacity(groupFader, o);
      if (o <= 0) return;
      group.rotation.y = Math.sin(t * 0.35) * 0.03;

      const ringP = easeInOut(progress(t, start + 0.6, start + 2.6));
      const arcLength = ringP * (OVERALL / 100) * Math.PI * 2;
      if (Math.abs(arcLength - lastArc) > 0.002) {
        arc.geometry.dispose();
        arc.geometry = new THREE.RingGeometry(1.08, 1.3, 96, 1, Math.PI / 2 - arcLength, Math.max(arcLength, 0.001));
        lastArc = arcLength;
      }
      scoreLabel.set(String(Math.round(ringP * OVERALL)));

      for (const b of bars) {
        const p = easeOutBack(progress(t, b.at, b.at + 1.0));
        b.bar.scale.y = Math.max(0.001, p * b.height);
        b.value.mesh.position.set(b.bar.position.x, -1.75 + p * b.height + 0.2, 0.3);
        (b.value.mesh.material as THREE.MeshBasicMaterial).opacity = progress(t, b.at + 0.5, b.at + 0.9) * o;
      }

      const cardP = easeOut(progress(t, start + 3.2, start + 4.0));
      cardHolder.rotation.y = (1 - cardP) * (-Math.PI / 2);
      setOpacity(cardFader, progress(t, start + 3.2, start + 3.6) * o);

      for (const s of steps) {
        const p = easeOutBack(progress(t, s.at, s.at + 0.4));
        s.mesh.scale.setScalar(0.5 + 0.5 * p);
        setOpacity(s.fader, progress(t, s.at, s.at + 0.2) * o);
      }
    },
  };
}

// ---------------------------------------------------------------------------

function buildRewardsAct() {
  const group = new THREE.Group();
  const start = ACT_LENGTH * 2;
  const rankUpAt = start + 4.2;
  const barY = 1.85;
  const barLeft = -3.6;
  const barWidth = 7.2;

  const track = new THREE.Mesh(new THREE.BoxGeometry(barWidth, 0.36, 0.18), standard(COLORS.track, { roughness: 0.8 }));
  track.position.set(0, barY, 0);
  const fillGeometry = new THREE.BoxGeometry(1, 0.36, 0.22);
  fillGeometry.translate(0.5, 0, 0);
  const fillMaterial = standard(COLORS.primary, { emissive: COLORS.primary, emissiveIntensity: 0.15 });
  const fill = new THREE.Mesh(fillGeometry, fillMaterial);
  fill.position.set(barLeft, barY, 0.01);
  group.add(track, fill);

  const rankLabel = dynamicLabel(4, 0.5, { initial: "Trainee", size: 0.3, weight: 700, align: "left" });
  rankLabel.mesh.position.set(barLeft + 2, barY + 0.5, 0);
  const xpLabel = dynamicLabel(4, 0.5, {
    initial: "380 / 500 XP",
    size: 0.24,
    weight: 600,
    color: COLORS.muted,
    align: "right",
  });
  xpLabel.mesh.position.set(barLeft + barWidth - 2, barY + 0.5, 0);
  group.add(rankLabel.mesh, xpLabel.mesh);

  // Coins flying into the bar.
  const coinGeometry = new THREE.CylinderGeometry(0.26, 0.26, 0.07, 36);
  const coinMaterial = standard(COLORS.gold, {
    metalness: 0.7,
    roughness: 0.25,
    envMapIntensity: 1,
    emissive: "#7a5600",
    emissiveIntensity: 0.25,
  });
  const coins = Array.from({ length: 8 }, (_, j) => {
    const coin = new THREE.Mesh(coinGeometry, coinMaterial.clone());
    group.add(coin);
    const fromLeft = j % 2 === 0;
    return {
      coin,
      fader: fader(coin),
      launch: start + 0.7 + j * 0.32,
      from: new THREE.Vector3(fromLeft ? -5.8 + j * 0.15 : 5.8 - j * 0.15, -2.9, 0.6),
      control: new THREE.Vector3(fromLeft ? -3.2 : 3.2, 3.6, 1.2),
    };
  });
  const flight = 0.9;

  const gains = [
    { text: "+82 XP · score", at: start + 0.8, x: -3.4 },
    { text: "+25 XP · daily bonus", at: start + 1.6, x: 0 },
    { text: "+25 XP · badge", at: start + 2.4, x: 3.4 },
  ].map((g) => {
    const label = textPlane(g.text, {
      size: 0.2,
      weight: 700,
      color: COLORS.primaryDark,
      background: "#ffffff",
      padding: 0.14,
    });
    label.mesh.position.set(g.x, 0.6, 0.4);
    group.add(label.mesh);
    return { ...g, mesh: label.mesh, fader: fader(label.mesh) };
  });

  // Rank medal.
  const medal = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.18, 64),
    standard(COLORS.gold, {
      metalness: 0.75,
      roughness: 0.25,
      envMapIntensity: 1,
      emissive: "#6b4a00",
      emissiveIntensity: 0.3,
    }),
  );
  disc.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.07, 16, 64),
    standard("#d99a00", { metalness: 0.8, roughness: 0.3, envMapIntensity: 1 }),
  );
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.55 : 0.24;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    }),
    standard("#fffbeb", { metalness: 0.2, roughness: 0.4, envMapIntensity: 1 }),
  );
  star.position.z = 0.1;
  medal.add(disc, rim, star);
  medal.position.set(0, -0.75, 0.5);
  group.add(medal);

  const rankTitle = textPlane("New rank: Junior Agent", { size: 0.3, weight: 700, color: COLORS.ink, align: "center" });
  rankTitle.mesh.position.set(0, -2.05, 0.5);
  const unlock = textPlane("Level 2 unlocked · B1 customers", {
    size: 0.2,
    weight: 600,
    color: COLORS.green,
    align: "center",
  });
  unlock.mesh.position.set(0, -2.5, 0.5);
  group.add(rankTitle.mesh, unlock.mesh);
  const rankTitleFader = fader(rankTitle.mesh);
  const unlockFader = fader(unlock.mesh);

  // Badge and streak chips.
  const chip = (
    title: string,
    subtitle: string,
    icon: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => void,
  ) =>
    canvasPlane(2.6, 0.95, (ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, 0.22 * PX);
      ctx.fill();
      ctx.strokeStyle = "#d8deea";
      ctx.lineWidth = 3;
      ctx.stroke();
      icon(ctx, h / 2 + 6, h / 2, h * 0.3);
      ctx.textBaseline = "top";
      ctx.font = font(700, 0.13);
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(subtitle, h * 0.98, h * 0.24);
      ctx.font = font(700, 0.24);
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(title, h * 0.98, h * 0.47);
    });
  const badge = chip("First Call", "BADGE EARNED", (ctx, cx, cy, r) => {
    ctx.fillStyle = COLORS.primary;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, cx, cy, r * 0.62, "#ffffff");
  });
  badge.mesh.position.set(4.55, -0.75, 0.3);
  const streak = chip("1 day", "DAILY STREAK", (ctx, cx, cy, r) => drawFlame(ctx, cx, cy, r * 0.8));
  streak.mesh.position.set(-4.55, -0.75, 0.3);
  group.add(badge.mesh, streak.mesh);
  const badgeFader = fader(badge.mesh);
  const streakFader = fader(streak.mesh);

  // Confetti.
  const confettiCount = 170;
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.09, 0.16),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }),
    confettiCount,
  );
  const random = mulberry32(42);
  const palette = [COLORS.primary, COLORS.green, COLORS.amber, COLORS.red, "#a855f7", COLORS.gold].map(
    (c) => new THREE.Color(c),
  );
  const pieces = Array.from({ length: confettiCount }, (_, i) => {
    confetti.setColorAt(i, palette[i % palette.length]);
    const angle = random() * Math.PI * 2;
    const speed = 2.2 + random() * 4.2;
    return {
      v: new THREE.Vector3(Math.cos(angle) * speed, Math.abs(Math.sin(angle)) * speed + 2.5, (random() - 0.5) * 2),
      spin: new THREE.Vector3(random() * 9, random() * 9, random() * 9),
    };
  });
  confetti.frustumCulled = false;
  group.add(confetti);
  const dummy = new THREE.Object3D();

  const groupFader = fader(group);
  const opacityAt = (t: number) => fadeWindow(t, start, start + ACT_LENGTH, 0.6, 0.8);
  const bezier = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, k: number, out: THREE.Vector3) =>
    out.set(
      (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * c.x + k * k * b.x,
      (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * c.y + k * k * b.y,
      (1 - k) * (1 - k) * a.z + 2 * (1 - k) * k * c.z + k * k * b.z,
    );
  const tmp = new THREE.Vector3();

  return {
    group,
    update(t: number) {
      const o = opacityAt(t);
      setOpacity(groupFader, o);
      if (o <= 0) return;

      // XP grows as the coins arrive: 380 → 512 XP.
      const arrived = coins.reduce((n, c) => n + clamp01((t - c.launch - flight) / 0.25), 0);
      const xp = Math.round(380 + (arrived / coins.length) * 132);
      const ranked = t >= rankUpAt;
      const target = ranked ? (xp - 500) / 1000 : Math.min(1, xp / 500);
      const resetFrom = 1;
      const fillRatio = ranked
        ? resetFrom + (target - resetFrom) * easeOut(progress(t, rankUpAt, rankUpAt + 0.8))
        : target;
      fill.scale.x = Math.max(0.001, fillRatio * barWidth);
      const flash = ranked ? 1 - progress(t, rankUpAt, rankUpAt + 1.2) : 0;
      fillMaterial.color.set(COLORS.primary).lerp(new THREE.Color(COLORS.green), flash);
      rankLabel.set(ranked ? "Junior Agent" : "Trainee");
      xpLabel.set(ranked ? `${xp} / 1,500 XP` : `${xp} / 500 XP`);

      for (const c of coins) {
        const k = progress(t, c.launch, c.launch + flight);
        const end = new THREE.Vector3(barLeft + Math.min(1, xp / 500) * barWidth, barY, 0.3);
        bezier(c.from, c.control, end, easeInOut(k), tmp);
        c.coin.position.copy(tmp);
        c.coin.rotation.set(Math.PI / 2 + t * 6, t * 3, 0);
        const visible = t >= c.launch && k < 1 ? 1 : 0;
        setOpacity(c.fader, visible * o);
        c.coin.scale.setScalar(1 - k * 0.4);
      }

      for (const g of gains) {
        const life = progress(t, g.at, g.at + 1.8);
        g.mesh.position.y = 0.4 + easeOut(life) * 0.6;
        setOpacity(g.fader, Math.min(progress(t, g.at, g.at + 0.25), 1 - progress(t, g.at + 1.4, g.at + 1.8)) * o);
      }

      const medalP = easeOutBack(progress(t, rankUpAt, rankUpAt + 0.7));
      medal.scale.setScalar(Math.max(0.001, medalP));
      medal.rotation.y = Math.sin(t * 1.3) * 0.35 + (1 - medalP) * Math.PI;
      medal.visible = t >= rankUpAt;
      setOpacity(rankTitleFader, progress(t, rankUpAt + 0.4, rankUpAt + 0.8) * o);
      setOpacity(unlockFader, progress(t, rankUpAt + 0.8, rankUpAt + 1.2) * o);

      const badgeP = easeOutBack(progress(t, rankUpAt + 1.1, rankUpAt + 1.6));
      badge.mesh.scale.setScalar(Math.max(0.001, badgeP));
      setOpacity(badgeFader, progress(t, rankUpAt + 1.1, rankUpAt + 1.3) * o);
      const streakP = easeOutBack(progress(t, rankUpAt + 1.5, rankUpAt + 2.0));
      streak.mesh.scale.setScalar(Math.max(0.001, streakP));
      setOpacity(streakFader, progress(t, rankUpAt + 1.5, rankUpAt + 1.7) * o);

      const dt = t - rankUpAt;
      confetti.visible = dt > 0 && dt < 4.5;
      if (confetti.visible) {
        pieces.forEach((piece, i) => {
          dummy.position.set(piece.v.x * dt * 0.9, -0.75 + piece.v.y * dt - 4.2 * dt * dt, 0.8 + piece.v.z * dt);
          dummy.rotation.set(piece.spin.x * dt, piece.spin.y * dt, piece.spin.z * dt);
          dummy.updateMatrix();
          confetti.setMatrixAt(i, dummy.matrix);
        });
        confetti.instanceMatrix.needsUpdate = true;
        (confetti.material as THREE.MeshBasicMaterial).opacity = (1 - progress(t, rankUpAt + 3.2, rankUpAt + 4.5)) * o;
      }
    },
  };
}

// ---------------------------------------------------------------------------

export type Explainer = {
  /** Draws the frame for time t (seconds). */
  render(t: number): void;
  resize(width: number, height: number): void;
  /** Pointer position from -1 to 1, for a light parallax effect. */
  setPointer(x: number, y: number): void;
  dispose(): void;
};

export function createExplainer(
  canvas: HTMLCanvasElement,
  options: {
    parallax?: boolean;
    /** Shrinks and lowers the scene to leave room for captions drawn over its top-left corner. */
    captionSpace?: boolean;
  } = {},
): Explainer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps brand and score colors close to their sRGB values.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  // Soft studio reflections so the metallic headset, coins and medal look like metal.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
  const baseZ = 10.5;
  camera.position.set(0, 0, baseZ);

  // Front faces get roughly 1× their base color, so solid shapes don't wash out.
  scene.add(new THREE.HemisphereLight("#ffffff", "#c7d2fe", 0.45));
  const key = new THREE.DirectionalLight("#ffffff", 0.95);
  key.position.set(4, 6, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#93c5fd", 0.5);
  rim.position.set(-6, -2, -4);
  scene.add(rim);

  const root = new THREE.Group();
  if (options.captionSpace) {
    root.scale.setScalar(0.84);
    root.position.y = -0.62;
  }
  scene.add(root);
  const acts = [buildCallAct(), buildEvaluationAct(), buildRewardsAct()];
  for (const act of acts) root.add(act.group);

  // Text, cards and flat shapes keep their exact colors (white stays white).
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const materials = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of materials) if (m instanceof THREE.MeshBasicMaterial) m.toneMapped = false;
  });

  const pointer = { x: 0, y: 0 };
  let distance = baseZ;

  return {
    render(t: number) {
      const time = Math.min(Math.max(t, 0), DURATION - 0.001);
      for (const act of acts) act.update(time);
      if (options.parallax) {
        camera.position.x += (pointer.x * 0.7 - camera.position.x) * 0.08;
        camera.position.y += (pointer.y * 0.4 - camera.position.y) * 0.08;
      }
      camera.position.z = distance;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    },
    resize(width: number, height: number) {
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the whole 13.6-unit-wide layout visible on narrow screens.
      const halfWidthNeeded = 6.9;
      const fitZ = halfWidthNeeded / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      distance = Math.max(baseZ, fitZ);
      camera.updateProjectionMatrix();
    },
    setPointer(x: number, y: number) {
      pointer.x = x;
      pointer.y = y;
    },
    dispose() {
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        for (const m of materials) {
          (m as THREE.MeshBasicMaterial).map?.dispose();
          m.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}
