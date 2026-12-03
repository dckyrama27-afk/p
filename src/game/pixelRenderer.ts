import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ENTRANCE_POS,
  getStationsForRoom,
  MASAK_ENTRANCE_POS,
  READING_TABLES,
  SHELF_MAP,
} from './constants.ts';
import type {
  CharacterId,
  Customer,
  GameRoomId,
  GameSnapshot,
  GenreId,
  LibrarianState,
  MessPile,
  PlayerSlotId,
  ShelfDef,
  Visitor,
} from './types.ts';

interface LiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface CameraView {
  x: number;
  y: number;
  zoom: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawDetailedCharacter(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    facing: 'left' | 'right';
    walkPhase: number;
    isMoving: boolean;
    variant: 'rama' | 'nona' | 'visitor' | 'thief';
    shirtColor?: string;
    hairColor?: string;
    scale?: number;
    carryingBooks?: {color: string}[];
    stolenBook?: boolean;
    asChef?: boolean;
    dishes?: boolean;
  },
) {
  const {
    x,
    y,
    facing,
    walkPhase,
    isMoving,
    variant,
    shirtColor = '#2563eb',
    hairColor = '#27272a',
    scale = 1,
    carryingBooks = [],
    stolenBook = false,
    asChef = false,
    dishes = false,
  } = opts;

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const bob = isMoving ? Math.abs(Math.cos(walkPhase)) * -2.6 : Math.sin(walkPhase * 0.4) * 0.6;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing === 'left' ? -scale : scale, scale);

  // Outer white sticker rim + dark ink silhouette via layered drawing
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Legs
  const leftLegY = 12 + stride * 3.5;
  const rightLegY = 12 - stride * 3.5;
  const pantColor =
    variant === 'rama'
      ? '#334155'
      : variant === 'nona'
        ? '#57534e'
        : variant === 'thief'
          ? '#1e293b'
          : '#334155';

  // Shoes & legs
  for (const [lx, ly] of [
    [-4.5, leftLegY],
    [4.5, rightLegY],
  ]) {
    ctx.fillStyle = '#1c120d';
    drawRoundedRect(ctx, lx - 3.8, 3, 7.6, ly - 1, 3);
    ctx.fill();
    ctx.fillStyle = pantColor;
    drawRoundedRect(ctx, lx - 2.6, 3, 5.2, ly - 3, 2);
    ctx.fill();
    // Sneaker
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, lx - 3.2, ly - 2, 7.2, 4.5, 2);
    ctx.fill();
  }

  // Torso (3D shaded gradient)
  const torsoGrad = ctx.createLinearGradient(-10, -8, 10, 8);
  if (variant === 'rama') {
    torsoGrad.addColorStop(0, '#5c402c');
    torsoGrad.addColorStop(1, '#3b281c');
  } else if (variant === 'nona') {
    torsoGrad.addColorStop(0, '#ede2d5');
    torsoGrad.addColorStop(1, '#cfc0ae');
  } else if (variant === 'thief') {
    torsoGrad.addColorStop(0, '#334155');
    torsoGrad.addColorStop(1, '#1e293b');
  } else {
    torsoGrad.addColorStop(0, shirtColor);
    torsoGrad.addColorStop(1, '#1e293b');
  }

  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, -11.5, -10.5, 23, 18.5, 6);
  ctx.fill();
  ctx.fillStyle = '#1c120d';
  drawRoundedRect(ctx, -10, -9, 20, 16, 5);
  ctx.fill();
  ctx.fillStyle = torsoGrad;
  drawRoundedRect(ctx, -8.5, -7.5, 17, 13, 4);
  ctx.fill();

  // Outfit details
  if (variant === 'rama') {
    // Backpack straps
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6.5, -7.5, 2.8, 12.5);
    ctx.fillRect(3.7, -7.5, 2.8, 12.5);
  } else if (variant === 'nona') {
    // Subtle floral tunic dots + shoulder strap
    ctx.fillStyle = 'rgba(168,107,108,0.45)';
    ctx.fillRect(-4, -3, 2, 2);
    ctx.fillRect(3, 1, 2, 2);
    ctx.fillRect(-2, 3, 2, 2);
    ctx.strokeStyle = '#3f333a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(6, 5);
    ctx.stroke();
  }

  // Chef apron overlay in Rumah Masak
  if (asChef && (variant === 'rama' || variant === 'nona')) {
    ctx.fillStyle = '#faf5ea';
    drawRoundedRect(ctx, -6, -4, 12, 11, 2);
    ctx.fill();
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-5.5, -3.5, 11, 10);
  }

  // Arms
  const armSwing = stride * 3;
  ctx.fillStyle = variant === 'nona' ? '#dfd3c5' : '#e5a77c';
  ctx.strokeStyle = '#1c120d';
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -11.5, -6 - armSwing * 0.5, 4.2, 10, 2);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 7.3, -6 + armSwing * 0.5, 4.2, 10, 2);
  ctx.fill();
  ctx.stroke();

  // Head (3D shaded sphere)
  const skinGrad = ctx.createRadialGradient(-2, -19, 2, 0, -17, 11);
  skinGrad.addColorStop(0, '#f5c29b');
  skinGrad.addColorStop(1, '#d69065');

  // Sticker white halo behind head
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -18, 11.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1c120d';
  ctx.beginPath();
  ctx.arc(0, -18, 10.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.arc(0, -18, 8.7, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Hijab / Cap
  if (variant === 'rama') {
    // Black hair sides + Maroon & White Cap
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, -19.5, 8.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    const capGrad = ctx.createLinearGradient(0, -29, 0, -19);
    capGrad.addColorStop(0, '#be123c');
    capGrad.addColorStop(1, '#881337');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, -20.5, 9.6, Math.PI, Math.PI * 2);
    ctx.fill();
    // White front cap panel
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(1.2, -21, 5.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // Cap brim
    ctx.fillStyle = '#881337';
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -2, -22, 13, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();
  } else if (variant === 'nona') {
    // Dusty-rose layered hijab
    const hijabGrad = ctx.createLinearGradient(-9, -28, 9, -8);
    hijabGrad.addColorStop(0, '#c98b8c');
    hijabGrad.addColorStop(1, '#965c5d');
    ctx.fillStyle = hijabGrad;
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -18.5, 10.6, Math.PI * 0.72, Math.PI * 2.28);
    ctx.lineTo(7, -8);
    ctx.quadraticCurveTo(0, -6, -7, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner face frame
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(0.8, -17.5, 6.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'thief') {
    // Dark stealth beanie
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -20, 9.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, -20, 9.1, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
  }

  // Expressive Eyes with specular glint
  const eyeX1 = variant === 'nona' ? -1.4 : -1.2;
  const eyeX2 = variant === 'nona' ? 4.2 : 4.5;
  for (const ex of [eyeX1, eyeX2]) {
    ctx.fillStyle = '#1c120d';
    ctx.beginPath();
    ctx.arc(ex, -17.8, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.4, -18.2, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle smile
  ctx.strokeStyle = '#9a5b44';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(1.6, -15, 2.2, 0.15, Math.PI - 0.25);
  ctx.stroke();

  // Carried Books Stack or Covered Dish Trays
  carryingBooks.forEach((b, idx) => {
    if (dishes) {
      const ty = -1 - idx * 6.5;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1c120d';
      ctx.lineWidth = 1.3;
      drawRoundedRect(ctx, 7, ty, 13, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(13.5, ty, 4.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      drawRoundedRect(ctx, 8, -2 - idx * 6, 12, 5.5, 1.5);
      ctx.fill();
      ctx.stroke();
    }
  });

  if (stolenBook) {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, 7, -4, 10, 12, 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCharacterPreviewToCanvas(
  canvas: HTMLCanvasElement,
  characterId: CharacterId,
  walkFrame: number,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const scale = Math.min(canvas.width, canvas.height) / 48;
  drawDetailedCharacter(ctx, {
    x: canvas.width / 2,
    y: canvas.height * 0.66,
    facing: 'right',
    walkPhase: walkFrame * 1.4,
    isMoving: walkFrame > 0,
    variant: characterId,
    scale,
  });
}

export type HitTarget =
  | {kind: 'visitor'; id: string}
  | {kind: 'customer'; id?: string}
  | {kind: 'mess'; id: string}
  | {kind: 'shelf'; id: GenreId}
  | {kind: 'floor'; x: number; y: number};

export function hitTestBoard(x: number, y: number, snapshot: GameSnapshot): HitTarget {
  const isMasak = snapshot.gameRoom === 'rumah_masak';

  for (let i = snapshot.visitors.length - 1; i >= 0; i--) {
    const v = snapshot.visitors[i];
    const urgent =
      v.state === 'NOISY' ||
      (!isMasak && v.role === 'THIEF' && (v.state === 'ESCAPING' || v.state === 'SUSPICIOUS'));
    if (urgent && Math.hypot(x - v.x, y - (v.y - 8)) <= 34) {
      return {kind: 'visitor', id: v.id};
    }
  }

  for (let i = snapshot.customers.length - 1; i >= 0; i--) {
    const c = snapshot.customers[i];
    const hitRadius = c.channel === 'drivethru' ? 46 : 32;
    if (Math.hypot(x - c.x, y - (c.y - 8)) <= hitRadius) {
      return {kind: 'customer', id: c.id};
    }
  }

  if (isMasak) {
    if (x >= 90 && x <= 316 && y >= 506 && y <= 586) {
      return {kind: 'customer'};
    }
    if (x >= 605 && x <= 765 && y >= 488 && y <= 548) {
      return {kind: 'customer', id: 'drivethru-window'};
    }
  } else if (x >= 100 && x <= 360 && y >= 510 && y <= 586) {
    return {kind: 'customer'};
  }

  for (let i = snapshot.messPiles.length - 1; i >= 0; i--) {
    const m = snapshot.messPiles[i];
    if (Math.hypot(x - m.x, y - m.y) <= 28) {
      return {kind: 'mess', id: m.id};
    }
  }

  const stations = getStationsForRoom(snapshot.gameRoom);
  for (const shelf of stations) {
    if (
      x >= shelf.x - 8 &&
      x <= shelf.x + shelf.w + 8 &&
      y >= shelf.y - 14 &&
      y <= shelf.y + shelf.h + 8
    ) {
      return {kind: 'shelf', id: shelf.id};
    }
  }

  for (let i = snapshot.visitors.length - 1; i >= 0; i--) {
    const v = snapshot.visitors[i];
    if (Math.hypot(x - v.x, y - (v.y - 8)) <= 26) {
      return {kind: 'visitor', id: v.id};
    }
  }

  return {kind: 'floor', x, y};
}

export class PixelLibraryRenderer {
  private bgCanvas: HTMLCanvasElement;
  private masakBgCanvas: HTMLCanvasElement;
  private particles: LiveParticle[] = [];
  private seenBurstIds = new Set<string>();
  private interpPositions = new Map<string, {x: number; y: number}>();
  private camera: CameraView = {x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2, zoom: 1.12};
  private lastViewW = BOARD_WIDTH;
  private lastViewH = BOARD_HEIGHT;
  private lastEffectiveZoom = 1.12;

  constructor() {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = BOARD_WIDTH;
    this.bgCanvas.height = BOARD_HEIGHT;
    this.prerenderStaticBackground();

    this.masakBgCanvas = document.createElement('canvas');
    this.masakBgCanvas.width = BOARD_WIDTH;
    this.masakBgCanvas.height = BOARD_HEIGHT;
    this.prerenderMasakBackground();
  }

  public getCamera(): CameraView {
    return {...this.camera};
  }

  public screenToWorld(canvasX: number, canvasY: number): {x: number; y: number} {
    const wx = (canvasX - this.lastViewW / 2) / this.lastEffectiveZoom + this.camera.x;
    const wy = (canvasY - this.lastViewH / 2) / this.lastEffectiveZoom + this.camera.y;
    return {x: wx, y: wy};
  }

  private prerenderStaticBackground() {
    const ctx = this.bgCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;

    // 1. Rich 3D-shaded Oak Floorboards with subtle radial studio lighting
    const plankW = 84;
    const plankH = 22;
    const tones = ['#dcc398', '#d4b88a', '#e3cca5', '#cfb181'];
    for (let y = 0; y < BOARD_HEIGHT; y += plankH) {
      const rowIdx = Math.floor(y / plankH);
      const offsetX = (rowIdx % 2) * (plankW / 2);
      for (let x = -plankW; x < BOARD_WIDTH + plankW; x += plankW) {
        const tone = tones[Math.abs(Math.floor(x / plankW) * 7 + rowIdx * 13) % tones.length];
        ctx.fillStyle = tone;
        ctx.fillRect(x + offsetX, y, plankW, plankH);

        // Soft wood grain & bevel
        const grainGrad = ctx.createLinearGradient(0, y, 0, y + plankH);
        grainGrad.addColorStop(0, 'rgba(255,250,235,0.22)');
        grainGrad.addColorStop(0.5, 'rgba(255,250,235,0)');
        grainGrad.addColorStop(1, 'rgba(105,68,33,0.18)');
        ctx.fillStyle = grainGrad;
        ctx.fillRect(x + offsetX, y, plankW, plankH);

        ctx.strokeStyle = 'rgba(130, 92, 52, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + offsetX, y, plankW, plankH);
      }
    }

    // 2. 2.5D Perspective North Wall with Baseboard Molding & Arched Windows
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 44);
    wallGrad.addColorStop(0, '#2a1911');
    wallGrad.addColorStop(0.75, '#472c1e');
    wallGrad.addColorStop(1, '#311d13');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, BOARD_WIDTH, 44);

    // Side & bottom architectural perimeter trim
    ctx.fillStyle = '#2a1911';
    ctx.fillRect(0, 0, 26, BOARD_HEIGHT);
    ctx.fillRect(BOARD_WIDTH - 26, 0, 26, BOARD_HEIGHT);
    ctx.fillRect(0, BOARD_HEIGHT - 22, BOARD_WIDTH, 22);

    // North wall floor shadow (gives 3D height)
    const wallShadow = ctx.createLinearGradient(0, 44, 0, 70);
    wallShadow.addColorStop(0, 'rgba(24, 14, 8, 0.38)');
    wallShadow.addColorStop(1, 'rgba(24, 14, 8, 0)');
    ctx.fillStyle = wallShadow;
    ctx.fillRect(26, 44, BOARD_WIDTH - 52, 26);

    // 3. Woven Emerald Center Reading Carpet with Bevel Shadow
    const rx = 218;
    const ry = 186;
    const rw = 590;
    const rh = 210;
    ctx.fillStyle = 'rgba(18, 28, 22, 0.25)';
    drawRoundedRect(ctx, rx + 5, ry + 6, rw, rh, 12);
    ctx.fill();

    const rugGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    rugGrad.addColorStop(0, '#215842');
    rugGrad.addColorStop(1, '#174030');
    ctx.fillStyle = rugGrad;
    drawRoundedRect(ctx, rx, ry, rw, rh, 12);
    ctx.fill();

    ctx.strokeStyle = '#d4a024';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, rx + 9, ry + 9, rw - 18, rh - 18, 8);
    ctx.stroke();

    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, rx + 16, ry + 16, rw - 32, rh - 32, 6);
    ctx.stroke();

    ctx.fillStyle = 'rgba(254, 243, 199, 0.48)';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA BACA TENANG', rx + rw / 2, ry + 32);

    // 4. 3D Shaded Reading Tables & Cushioned Chairs
    for (const t of READING_TABLES) {
      const chairs = [
        {x: t.x + 34, y: t.y - 24},
        {x: t.x + 132, y: t.y - 24},
        {x: t.x + 83, y: t.y + t.h + 6},
      ];
      for (const ch of chairs) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        drawRoundedRect(ctx, ch.x + 2, ch.y + 4, 28, 18, 6);
        ctx.fill();

        const chGrad = ctx.createLinearGradient(ch.x, ch.y, ch.x, ch.y + 18);
        chGrad.addColorStop(0, '#855331');
        chGrad.addColorStop(1, '#4f2e19');
        ctx.fillStyle = chGrad;
        drawRoundedRect(ctx, ch.x, ch.y, 28, 18, 6);
        ctx.fill();

        ctx.fillStyle = '#1e5638';
        drawRoundedRect(ctx, ch.x + 4, ch.y + 4, 20, 10, 4);
        ctx.fill();
      }

      // 3D Table drop shadow & front extrusion
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      drawRoundedRect(ctx, t.x + 6, t.y + 10, t.w, t.h, 10);
      ctx.fill();

      // Front 3D wooden apron
      ctx.fillStyle = '#382014';
      drawRoundedRect(ctx, t.x, t.y + 6, t.w, t.h, 10);
      ctx.fill();

      // Mahogany top bevel
      const tableTopGrad = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
      tableTopGrad.addColorStop(0, '#78482f');
      tableTopGrad.addColorStop(1, '#4b2b1b');
      ctx.fillStyle = tableTopGrad;
      drawRoundedRect(ctx, t.x, t.y, t.w, t.h - 4, 10);
      ctx.fill();

      // Plush Green Felt Surface
      const feltGrad = ctx.createRadialGradient(
        t.x + t.w / 2,
        t.y + t.h / 2,
        10,
        t.x + t.w / 2,
        t.y + t.h / 2,
        t.w * 0.6,
      );
      feltGrad.addColorStop(0, '#227248');
      feltGrad.addColorStop(1, '#164d30');
      ctx.fillStyle = feltGrad;
      drawRoundedRect(ctx, t.x + 9, t.y + 9, t.w - 18, t.h - 22, 6);
      ctx.fill();

      // Open reading book
      ctx.fillStyle = '#f8fafc';
      drawRoundedRect(ctx, t.x + 28, t.y + 28, 20, 14, 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(t.x + 38, t.y + 28);
      ctx.lineTo(t.x + 38, t.y + 42);
      ctx.stroke();

      // 3D Brass Banker's Lamp
      const lx = t.x + t.w / 2;
      const ly = t.y + t.h / 2 - 2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(lx + 2, ly + 4, 11, 0, Math.PI * 2);
      ctx.fill();

      const lampGrad = ctx.createRadialGradient(lx - 2, ly - 3, 2, lx, ly, 11);
      lampGrad.addColorStop(0, '#fef08a');
      lampGrad.addColorStop(0.55, '#f59e0b');
      lampGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = lampGrad;
      ctx.beginPath();
      ctx.arc(lx, ly, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Lush 3D Potted Plants
    for (const [px, py] of [
      [64, 78],
      [936, 78],
      [64, 540],
    ]) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(px + 3, py + 8, 19, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const potGrad = ctx.createLinearGradient(px - 11, py, px + 11, py);
      potGrad.addColorStop(0, '#c2410c');
      potGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = potGrad;
      drawRoundedRect(ctx, px - 11, py - 4, 22, 16, 5);
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        const lx = px + Math.cos(ang) * 10;
        const ly = py - 8 + Math.sin(ang) * 7;
        const leafGrad = ctx.createRadialGradient(lx - 2, ly - 2, 1, lx, ly, 10);
        leafGrad.addColorStop(0, '#4ade80');
        leafGrad.addColorStop(1, '#14532d');
        ctx.fillStyle = leafGrad;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 9, 6, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. 3D Shaded Mahogany Cashier Counter
    const cx = 104;
    const cy = 514;
    const cw = 252;
    const ch = 66;
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    drawRoundedRect(ctx, cx + 5, cy + 8, cw, ch, 10);
    ctx.fill();
    ctx.fillStyle = '#331c11';
    drawRoundedRect(ctx, cx, cy + 6, cw, ch - 2, 10);
    ctx.fill();
    const counterTop = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    counterTop.addColorStop(0, '#854e31');
    counterTop.addColorStop(1, '#522f1c');
    ctx.fillStyle = counterTop;
    drawRoundedRect(ctx, cx, cy, cw, ch - 8, 10);
    ctx.fill();

    // Brass Register
    const regGrad = ctx.createLinearGradient(cx + 18, cy + 12, cx + 54, cy + 40);
    regGrad.addColorStop(0, '#fde047');
    regGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = regGrad;
    drawRoundedRect(ctx, cx + 18, cy + 12, 36, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    drawRoundedRect(ctx, cx + 23, cy + 16, 26, 9, 2);
    ctx.fill();

    // Brass Plaque
    ctx.fillStyle = '#29150b';
    drawRoundedRect(ctx, cx + 76, cy + 16, 108, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEJA KASIR', cx + 130, cy + 32);

    // 7. 3D Security Gate & Entrance
    ctx.fillStyle = '#c4ae88';
    drawRoundedRect(ctx, ENTRANCE_POS.x - 72, ENTRANCE_POS.y - 16, 144, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    drawRoundedRect(ctx, ENTRANCE_POS.x - 52, ENTRANCE_POS.y - 4, 104, 14, 4);
    ctx.fill();

    for (const sx of [ENTRANCE_POS.x - 76, ENTRANCE_POS.x + 62]) {
      const pillarGrad = ctx.createLinearGradient(sx, 0, sx + 14, 0);
      pillarGrad.addColorStop(0, '#94a3b8');
      pillarGrad.addColorStop(0.5, '#e2e8f0');
      pillarGrad.addColorStop(1, '#334155');
      ctx.fillStyle = pillarGrad;
      drawRoundedRect(ctx, sx, ENTRANCE_POS.y - 34, 14, 36, 4);
      ctx.fill();
    }

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GERBANG KEAMANAN', ENTRANCE_POS.x, ENTRANCE_POS.y - 38);
  }

  private prerenderMasakBackground() {
    const ctx = this.masakBgCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;

    // 1. Warm Ceramic & Terracotta Bistro Tiles
    const tile = 36;
    const tones = ['#efe3cd', '#e5d4b7', '#eadac0', '#dfcca9'];
    for (let y = 0; y < BOARD_HEIGHT; y += tile) {
      const r = Math.floor(y / tile);
      for (let x = 0; x < BOARD_WIDTH; x += tile) {
        const c = Math.floor(x / tile);
        const checker = (r + c) % 2 === 0;
        ctx.fillStyle = checker ? tones[(r + c) % 2] : tones[2 + ((r * 3 + c) % 2)];
        ctx.fillRect(x, y, tile, tile);
        ctx.strokeStyle = 'rgba(130, 88, 52, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, tile, tile);
      }
    }

    // 2. Bistro Warm Wall & Kitchen Trim
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 44);
    wallGrad.addColorStop(0, '#3b1c12');
    wallGrad.addColorStop(0.75, '#6b2f1c');
    wallGrad.addColorStop(1, '#471e12');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, BOARD_WIDTH, 44);

    ctx.fillStyle = '#3b1c12';
    ctx.fillRect(0, 0, 26, BOARD_HEIGHT);
    ctx.fillRect(BOARD_WIDTH - 26, 0, 26, 525);
    ctx.fillRect(0, BOARD_HEIGHT - 22, 535, 22);

    const wallShadow = ctx.createLinearGradient(0, 44, 0, 70);
    wallShadow.addColorStop(0, 'rgba(24, 14, 8, 0.34)');
    wallShadow.addColorStop(1, 'rgba(24, 14, 8, 0)');
    ctx.fillStyle = wallShadow;
    ctx.fillRect(26, 44, BOARD_WIDTH - 52, 26);

    // 3. Warm Terracotta Dining Rug
    const rx = 218;
    const ry = 186;
    const rw = 590;
    const rh = 210;
    ctx.fillStyle = 'rgba(24, 14, 8, 0.22)';
    drawRoundedRect(ctx, rx + 5, ry + 6, rw, rh, 12);
    ctx.fill();

    const rugGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    rugGrad.addColorStop(0, '#882b1d');
    rugGrad.addColorStop(1, '#661d12');
    ctx.fillStyle = rugGrad;
    drawRoundedRect(ctx, rx, ry, rw, rh, 12);
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, rx + 9, ry + 9, rw - 18, rh - 18, 8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(254, 243, 199, 0.6)';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA MAKAN & DINE-IN', rx + rw / 2, ry + 32);

    // 4. Dining Tables & Bistro Chairs
    for (const t of READING_TABLES) {
      const chairs = [
        {x: t.x + 34, y: t.y - 24},
        {x: t.x + 132, y: t.y - 24},
        {x: t.x + 83, y: t.y + t.h + 6},
      ];
      for (const ch of chairs) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        drawRoundedRect(ctx, ch.x + 2, ch.y + 4, 28, 18, 6);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        drawRoundedRect(ctx, ch.x, ch.y, 28, 18, 6);
        ctx.fill();
        ctx.fillStyle = '#b91c1c';
        drawRoundedRect(ctx, ch.x + 4, ch.y + 4, 20, 10, 4);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      drawRoundedRect(ctx, t.x + 6, t.y + 10, t.w, t.h, 10);
      ctx.fill();
      ctx.fillStyle = '#431407';
      drawRoundedRect(ctx, t.x, t.y + 6, t.w, t.h, 10);
      ctx.fill();

      const tableTopGrad = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
      tableTopGrad.addColorStop(0, '#b45309');
      tableTopGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = tableTopGrad;
      drawRoundedRect(ctx, t.x, t.y, t.w, t.h - 4, 10);
      ctx.fill();

      // Cream & Red Bistro Table Runner
      ctx.fillStyle = '#fef3c7';
      drawRoundedRect(ctx, t.x + 12, t.y + 10, t.w - 24, t.h - 24, 6);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      drawRoundedRect(ctx, t.x + 18, t.y + 28, t.w - 36, 22, 4);
      ctx.fill();

      // Dinner plates on table
      for (const px of [t.x + 44, t.x + t.w - 44]) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, t.y + 39, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Warm Bistro Table Lamp
      const lx = t.x + t.w / 2;
      const ly = t.y + t.h / 2 - 2;
      const lampGrad = ctx.createRadialGradient(lx - 2, ly - 3, 2, lx, ly, 11);
      lampGrad.addColorStop(0, '#fef08a');
      lampGrad.addColorStop(0.55, '#f59e0b');
      lampGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = lampGrad;
      ctx.beginPath();
      ctx.arc(lx, ly, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Potted Bistro Herbs
    for (const [px, py] of [
      [64, 78],
      [936, 78],
      [64, 540],
    ]) {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(px + 3, py + 8, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c2410c';
      drawRoundedRect(ctx, px - 10, py - 4, 20, 15, 5);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6;
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(ang) * 9, py - 8 + Math.sin(ang) * 6, 8, 5, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Dine-In Cashier Counter (Bottom Left)
    const cx = 98;
    const cy = 514;
    const cw = 212;
    const ch = 66;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    drawRoundedRect(ctx, cx + 5, cy + 8, cw, ch, 10);
    ctx.fill();
    ctx.fillStyle = '#431407';
    drawRoundedRect(ctx, cx, cy + 6, cw, ch - 2, 10);
    ctx.fill();
    const counterTop = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    counterTop.addColorStop(0, '#b45309');
    counterTop.addColorStop(1, '#78350f');
    ctx.fillStyle = counterTop;
    drawRoundedRect(ctx, cx, cy, cw, ch - 8, 10);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, cx + 16, cy + 12, 32, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, cx + 20, cy + 16, 24, 9, 2);
    ctx.fill();

    ctx.fillStyle = '#29150b';
    drawRoundedRect(ctx, cx + 62, cy + 16, 128, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KASIR DINE-IN', cx + 126, cy + 32);

    // 7. Bistro Entrance Welcome Mat
    ctx.fillStyle = '#991b1b';
    drawRoundedRect(ctx, MASAK_ENTRANCE_POS.x - 50, MASAK_ENTRANCE_POS.y - 8, 100, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PINTU MASUK', MASAK_ENTRANCE_POS.x, MASAK_ENTRANCE_POS.y + 4);

    // 8. Drive-Thru Asphalt Road & Exterior Curb (Bottom Right)
    ctx.fillStyle = '#78716c';
    ctx.fillRect(540, 528, 460, 12);
    ctx.fillStyle = '#334155';
    ctx.fillRect(540, 536, 460, 84);

    // Yellow Curb & Lane Dashed Markings
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(540, 535, 460, 4);
    ctx.fillStyle = '#fde047';
    for (let lx = 570; lx < 990; lx += 44) {
      ctx.fillRect(lx, 576, 22, 3);
    }

    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('JALUR DRIVE-THRU ->', 980, 610);

    // 9. Drive-Thru Pickup Window Counter (Interior side of window)
    const dx = 615;
    const dy = 492;
    const dw = 140;
    const dh = 42;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    drawRoundedRect(ctx, dx + 4, dy + 6, dw, dh, 8);
    ctx.fill();
    const dtGrad = ctx.createLinearGradient(dx, dy, dx, dy + dh);
    dtGrad.addColorStop(0, '#c2410c');
    dtGrad.addColorStop(1, '#7c2d12');
    ctx.fillStyle = dtGrad;
    drawRoundedRect(ctx, dx, dy, dw, dh, 8);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#1c120d';
    drawRoundedRect(ctx, dx + 14, dy + 9, dw - 28, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOKET DRIVE-THRU', dx + dw / 2, dy + 23);
  }

  private emitParticles(x: number, y: number, kind: string) {
    const colors: Record<string, string[]> = {
      sale: ['#fbbf24', '#10b981', '#fef08a'],
      tidy: ['#f8fafc', '#60a5fa', '#fbbf24'],
      shush: ['#38bdf8', '#f8fafc', '#818cf8'],
      catch: ['#ef4444', '#fbbf24', '#ffffff'],
      pickup: ['#fde047', '#f8fafc'],
      alert: ['#ef4444', '#f97316'],
    };
    const pal = colors[kind] ?? ['#ffffff'];
    const count = kind === 'catch' || kind === 'sale' ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 35 + Math.random() * 75;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.75,
        size: 3 + Math.random() * 2.5,
        color: pal[i % pal.length],
      });
    }
  }

  private smoothPos(id: string, targetX: number, targetY: number, dt: number): {x: number; y: number} {
    const prev = this.interpPositions.get(id);
    if (!prev || Math.hypot(targetX - prev.x, targetY - prev.y) > 180) {
      const next = {x: targetX, y: targetY};
      this.interpPositions.set(id, next);
      return next;
    }
    const t = Math.min(1, dt * 18);
    const nx = prev.x + (targetX - prev.x) * t;
    const ny = prev.y + (targetY - prev.y) * t;
    const next = {x: nx, y: ny};
    this.interpPositions.set(id, next);
    return next;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    mySlot: PlayerSlotId,
    timeSec: number,
    dt: number,
    highEffects: boolean,
  ) {
    ctx.imageSmoothingEnabled = true;

    const vw = ctx.canvas.width || BOARD_WIDTH;
    const vh = ctx.canvas.height || BOARD_HEIGHT;
    const coverScale = Math.max(vw / BOARD_WIDTH, vh / BOARD_HEIGHT);
    const isWideMobile = vw / vh > BOARD_WIDTH / BOARD_HEIGHT + 0.12;

    // 1. Update Living 2.5D Camera POV (tracks active player smoothly within bounds)
    const focusPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
    const targetZoom = snapshot.mode === 'local_coop' ? 1.03 : isWideMobile ? 1.02 : 1.13;

    const camLerp = Math.min(1, dt * 5.2);
    this.camera.zoom += (targetZoom - this.camera.zoom) * camLerp;

    const effectiveZoom = coverScale * this.camera.zoom;
    const halfViewW = vw / (2 * effectiveZoom);
    const halfViewH = vh / (2 * effectiveZoom);

    let targetCamX = BOARD_WIDTH / 2;
    let targetCamY = BOARD_HEIGHT / 2;
    if (focusPlayer) {
      const lookAheadX = focusPlayer.isMoving ? (focusPlayer.facing === 'right' ? 28 : -28) : 0;
      targetCamX = clamp(focusPlayer.x + lookAheadX, halfViewW, BOARD_WIDTH - halfViewW);
      targetCamY = clamp(focusPlayer.y, halfViewH, BOARD_HEIGHT - halfViewH);
    }

    this.camera.x += (targetCamX - this.camera.x) * camLerp;
    this.camera.y += (targetCamY - this.camera.y) * camLerp;
    this.lastViewW = vw;
    this.lastViewH = vh;
    this.lastEffectiveZoom = effectiveZoom;

    ctx.save();
    ctx.fillStyle = '#2a1911';
    ctx.fillRect(0, 0, vw, vh);

    // Apply Camera POV Transform
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(effectiveZoom, effectiveZoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 2. Blit Pre-rendered 3D-shaded Room Background
    const isMasak = snapshot.gameRoom === 'rumah_masak';
    ctx.drawImage(isMasak ? this.masakBgCanvas : this.bgCanvas, 0, 0);

    // 3. Arched Window Sky (reflects Day -> Sunset -> Starry Night!)
    this.drawWindowsSky(ctx, snapshot);

    // 4. Security Gate LEDs (Rumah Buku only)
    if (!isMasak) {
      const thiefEscaping = snapshot.visitors.some(
        (v) => v.role === 'THIEF' && v.state === 'ESCAPING',
      );
      const ledColor =
        thiefEscaping && Math.floor(timeSec * 8) % 2 === 0 ? '#ef4444' : '#22c55e';
      ctx.fillStyle = ledColor;
      ctx.beginPath();
      ctx.arc(ENTRANCE_POS.x - 69, ENTRANCE_POS.y - 26, 3, 0, Math.PI * 2);
      ctx.arc(ENTRANCE_POS.x + 69, ENTRANCE_POS.y - 26, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Cashier & Drive-Thru Ready Highlights
    const waitingCustomers = snapshot.customers.filter((c) => c.state === 'WAITING');
    const readyCounter = snapshot.players.some((p) =>
      p.carriedBooks.some((b) =>
        waitingCustomers.some((c) => c.channel !== 'drivethru' && c.wantedBook.id === b.id),
      ),
    );
    if (readyCounter) {
      ctx.strokeStyle = Math.floor(timeSec * 4) % 2 === 0 ? '#10b981' : '#34d399';
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, isMasak ? 96 : 102, 512, isMasak ? 216 : 256, 70, 12);
      ctx.stroke();
    }
    if (isMasak) {
      const readyDriveThru = snapshot.players.some((p) =>
        p.carriedBooks.some((b) =>
          waitingCustomers.some((c) => c.channel === 'drivethru' && c.wantedBook.id === b.id),
        ),
      );
      if (readyDriveThru) {
        ctx.strokeStyle = Math.floor(timeSec * 4) % 2 === 0 ? '#fbbf24' : '#34d399';
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, 613, 490, 144, 46, 10);
        ctx.stroke();
      }
    }

    // 6. 3D Perspective Shelves / Kitchen Stations
    const stations = getStationsForRoom(snapshot.gameRoom);
    for (const shelf of stations) {
      this.drawShelf3D(
        ctx,
        shelf,
        snapshot.gameRoom,
        snapshot.highlightedShelfId === shelf.id,
        snapshot.messPiles.some((m) => m.shelfId === shelf.id),
        timeSec,
      );
    }

    // 7. Messy Book Piles / Dirty Plates
    for (const mess of snapshot.messPiles) {
      this.drawMessPile(ctx, mess, snapshot.gameRoom, timeSec);
    }

    // 8. Depth-sorted Characters & Drive-Thru Vehicles
    type DrawEntity = {y: number; draw: () => void};
    const drawList: DrawEntity[] = [];

    for (const c of snapshot.customers) {
      const pos = this.smoothPos(c.id, c.x, c.y, dt);
      const ready = snapshot.players.some((p) =>
        p.carriedBooks.some((b) => b.id === c.wantedBook.id),
      );
      drawList.push({
        y: pos.y,
        draw: () => this.drawCustomer(ctx, c, pos.x, pos.y, ready, timeSec, snapshot.dayProgress),
      });
    }

    for (const v of snapshot.visitors) {
      const pos = this.smoothPos(v.id, v.x, v.y, dt);
      drawList.push({
        y: pos.y,
        draw: () => this.drawVisitor(ctx, v, pos.x, pos.y, timeSec),
      });
    }

    for (const p of snapshot.players) {
      const pos = this.smoothPos(p.id, p.x, p.y, dt);
      drawList.push({
        y: pos.y + 1,
        draw: () => this.drawLibrarian(ctx, p, pos.x, pos.y, timeSec, snapshot.gameRoom),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    // 9. Atmospheric Day & Night Lighting Overlay + Warm Lamp Pools
    this.drawDayNightLighting(ctx, snapshot, timeSec, highEffects);

    // 10. Particles
    for (const burst of snapshot.particleBursts) {
      if (!this.seenBurstIds.has(burst.id)) {
        this.seenBurstIds.add(burst.id);
        this.emitParticles(burst.x, burst.y, burst.kind);
      }
    }
    if (this.seenBurstIds.size > 120) {
      this.seenBurstIds.clear();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 90 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 11. Floating Feedback Callouts (always crisp above lighting)
    const now = Date.now();
    for (const fb of snapshot.feedbacks) {
      const age = (now - fb.createdAt) / 1000;
      const progress = Math.min(1, age / 1.1);
      const fy = fb.y - progress * 28;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, progress - 0.55) / 0.45);
      this.drawTagBox(
        ctx,
        fb.x,
        fy,
        fb.text,
        fb.tone === 'positive'
          ? '#065f46'
          : fb.tone === 'danger'
            ? '#991b1b'
            : fb.tone === 'warning'
              ? '#d97706'
              : '#1e293b',
        '#ffffff',
      );
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawWindowsSky(ctx: CanvasRenderingContext2D, snapshot: GameSnapshot) {
    const p = snapshot.dayProgress;
    let skyTop = '#bae6fd';
    let skyBot = '#fef3c7';
    if (p >= 0.72) {
      skyTop = '#0f172a';
      skyBot = '#1e1b4b';
    } else if (p >= 0.52) {
      skyTop = '#ea580c';
      skyBot = '#fde047';
    } else if (p >= 0.26) {
      skyTop = '#38bdf8';
      skyBot = '#e0f2fe';
    }

    for (const wx of [356, 608]) {
      ctx.fillStyle = '#1c110b';
      drawRoundedRect(ctx, wx - 3, 4, 48, 30, 6);
      ctx.fill();

      const grad = ctx.createLinearGradient(0, 7, 0, 31);
      grad.addColorStop(0, skyTop);
      grad.addColorStop(1, skyBot);
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, wx + 1, 7, 40, 24, 4);
      ctx.fill();

      // Night moon & stars inside window
      if (p >= 0.72) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(wx + 30, 15, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(wx + 10, 12, 2, 2);
        ctx.fillRect(wx + 18, 18, 1.5, 1.5);
      }

      // Mullion crossbars
      ctx.fillStyle = '#4f3324';
      ctx.fillRect(wx + 20, 7, 2, 24);
      ctx.fillRect(wx + 1, 18, 40, 2);
    }
  }

  private drawDayNightLighting(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    highEffects: boolean,
  ) {
    const p = snapshot.dayProgress;

    // Daylight sunbeams (fade out toward dusk/night)
    if (highEffects && p < 0.72) {
      const beamAlpha = p < 0.52 ? 0.12 : Math.max(0, 0.14 * (1 - (p - 0.52) / 0.2));
      const shift = Math.sin(timeSec * 0.45) * 6;
      ctx.save();
      ctx.fillStyle = p >= 0.52 ? `rgba(251, 146, 60, ${beamAlpha})` : `rgba(254, 243, 199, ${beamAlpha})`;
      for (const sx of [358, 610]) {
        ctx.beginPath();
        ctx.moveTo(sx + shift, 34);
        ctx.lineTo(sx + 44 + shift, 34);
        ctx.lineTo(sx + 126 + shift, 270);
        ctx.lineTo(sx + 62 + shift, 270);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Sunset warm tint (Sore) or Deep Night indigo tint (Malam)
    if (p >= 0.52 && p < 0.72) {
      const duskAlpha = ((p - 0.52) / 0.2) * 0.16;
      ctx.fillStyle = `rgba(194, 65, 12, ${duskAlpha})`;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    } else if (p >= 0.72) {
      const nightStrength = Math.min(1, (p - 0.72) / 0.1);
      ctx.fillStyle = `rgba(12, 19, 44, ${0.44 * nightStrength})`;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    }

    // Warm golden lamp pools (stronger in Sore & Malam!)
    if (highEffects) {
      const lampStrength = p >= 0.72 ? 0.46 : p >= 0.52 ? 0.34 : 0.2;
      const lightSources = [
        {x: READING_TABLES[0].x + READING_TABLES[0].w / 2, y: READING_TABLES[0].y + 42, r: 95},
        {x: READING_TABLES[1].x + READING_TABLES[1].w / 2, y: READING_TABLES[1].y + 42, r: 95},
        {x: 230, y: 530, r: 85},
      ];
      if (snapshot.gameRoom === 'rumah_masak') {
        lightSources.push({x: 685, y: 512, r: 95});
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const src of lightSources) {
        const flicker = Math.sin(timeSec * 3.2 + src.x) * 3;
        const grad = ctx.createRadialGradient(src.x, src.y, 6, src.x, src.y, src.r + flicker);
        grad.addColorStop(0, `rgba(253, 224, 110, ${lampStrength})`);
        grad.addColorStop(0.55, `rgba(245, 158, 11, ${lampStrength * 0.38})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(src.x, src.y, src.r + flicker, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShelf3D(
    ctx: CanvasRenderingContext2D,
    shelf: ShelfDef,
    gameRoom: GameRoomId,
    highlighted: boolean,
    hasMess: boolean,
    timeSec: number,
  ) {
    const isMasak = gameRoom === 'rumah_masak';
    const parallaxX = (shelf.x + shelf.w / 2 - this.camera.x) * 0.015;

    // 3D Floor Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    drawRoundedRect(ctx, shelf.x + 6, shelf.y + 8, shelf.w, shelf.h, 8);
    ctx.fill();

    // Front 3D Extrusion Base
    ctx.fillStyle = isMasak ? '#334155' : '#2d180e';
    drawRoundedRect(ctx, shelf.x, shelf.y + 4, shelf.w, shelf.h, 8);
    ctx.fill();

    // Top Frame
    const woodGrad = ctx.createLinearGradient(shelf.x, shelf.y - 6, shelf.x, shelf.y + shelf.h);
    if (isMasak) {
      woodGrad.addColorStop(0, '#94a3b8');
      woodGrad.addColorStop(1, '#475569');
    } else {
      woodGrad.addColorStop(0, '#78472e');
      woodGrad.addColorStop(1, '#472819');
    }
    ctx.fillStyle = woodGrad;
    drawRoundedRect(ctx, shelf.x + parallaxX, shelf.y - 4, shelf.w, shelf.h - 2, 8);
    ctx.fill();

    // Recessed Interior
    ctx.fillStyle = isMasak ? '#1e293b' : '#211109';
    drawRoundedRect(
      ctx,
      shelf.x + 7 + parallaxX,
      shelf.y + 3,
      shelf.w - 14,
      shelf.h - 14,
      5,
    );
    ctx.fill();

    if (isMasak) {
      const ix = shelf.x + 9 + parallaxX;
      const iy = shelf.y + 5;
      const iw = shelf.w - 18;
      const ih = shelf.h - 18;

      if (shelf.id === 'grill') {
        // Sizzling Grill Grates & Burgers
        ctx.fillStyle = '#0f172a';
        drawRoundedRect(ctx, ix + 4, iy + 4, iw - 8, ih - 8, 4);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        for (let gx = ix + 12; gx < ix + iw - 10; gx += 12) {
          ctx.beginPath();
          ctx.moveTo(gx, iy + 6);
          ctx.lineTo(gx, iy + ih - 6);
          ctx.stroke();
        }
        for (const ox of [36, 86, 134]) {
          ctx.fillStyle = '#9a3412';
          ctx.beginPath();
          ctx.arc(ix + ox, iy + ih / 2, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(ix + ox - 2, iy + ih / 2 - 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shelf.id === 'wok') {
        // Two Hot Woks with Flame Rings
        for (const ox of [52, 124]) {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(ix + ox, iy + ih / 2, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#18181b';
          ctx.beginPath();
          ctx.arc(ix + ox, iy + ih / 2, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(ix + ox, iy + ih / 2, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shelf.id === 'oven') {
        // Terracotta Pizza Oven + Golden Pastry Tray
        ctx.fillStyle = '#b45309';
        drawRoundedRect(ctx, ix + 10, iy + 5, 76, ih - 10, 6);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        drawRoundedRect(ctx, ix + 24, iy + 11, 48, ih - 22, 4);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(ix + 128, iy + ih / 2, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Vertical Kitchen Stations (Kombo / Bar / Salad)
        const count = Math.max(3, Math.floor((ih - 10) / 36));
        for (let i = 0; i < count; i++) {
          const cy = iy + 18 + i * ((ih - 24) / count);
          ctx.fillStyle =
            shelf.id === 'bar'
              ? i % 2 === 0
                ? '#38bdf8'
                : '#78350f'
              : shelf.id === 'salad'
                ? '#4ade80'
                : '#f59e0b';
          ctx.beginPath();
          ctx.arc(ix + iw / 2, cy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      }
    } else {
      // Rounded Shaded 3D Book Spines
      const spinePal = [shelf.color, '#b91c1c', '#1d4ed8', '#047857', '#d97706', '#6d28d9'];
      if (shelf.orientation === 'horizontal') {
        const innerW = shelf.w - 18;
        for (let bx = 0; bx < innerW - 6; bx += 9) {
          const col = spinePal[(bx / 9 + shelf.label.length) % spinePal.length];
          const bh = shelf.h - 22 - ((bx / 9) % 3) * 3;
          const by = shelf.y + 5 + (shelf.h - 22 - bh);
          ctx.fillStyle = col;
          drawRoundedRect(ctx, shelf.x + 9 + parallaxX + bx, by, 7, bh, 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(shelf.x + 10.5 + parallaxX + bx, by + 2, 2, bh - 4);
        }
      } else {
        const innerH = shelf.h - 18;
        for (let by = 0; by < innerH - 6; by += 9) {
          const col = spinePal[(by / 9 + shelf.label.length) % spinePal.length];
          const bw = shelf.w - 22 - ((by / 9) % 3) * 3;
          ctx.fillStyle = col;
          drawRoundedRect(ctx, shelf.x + 9 + parallaxX, shelf.y + 5 + by, bw, 7, 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(shelf.x + 11 + parallaxX, shelf.y + 6.5 + by, bw - 4, 2);
        }
      }
    }

    if (highlighted) {
      const pulse = Math.floor(timeSec * 5) % 2 === 0;
      ctx.strokeStyle = pulse ? '#fbbf24' : '#fef08a';
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, shelf.x - 3 + parallaxX, shelf.y - 7, shelf.w + 6, shelf.h + 8, 10);
      ctx.stroke();
      const bob = Math.sin(timeSec * 6) * 4;
      this.drawTagBox(
        ctx,
        shelf.x + shelf.w / 2 + parallaxX,
        shelf.y - 18 + bob,
        isMasak ? 'Masak di sini!' : 'Ambil di sini!',
        '#f59e0b',
        '#1c1917',
      );
    }

    const px = shelf.x + shelf.w / 2 + parallaxX;
    const py = shelf.orientation === 'horizontal' ? shelf.y + shelf.h - 2 : shelf.y + shelf.h / 2;
    this.drawTagBox(ctx, px, py, shelf.shortLabel, shelf.color, '#ffffff');

    if (hasMess && !highlighted) {
      this.drawTagBox(
        ctx,
        shelf.x + shelf.w / 2 + parallaxX,
        shelf.y + shelf.h + 15,
        isMasak ? 'Area Kotor' : 'Lorong Berantakan',
        '#fef3c7',
        '#78350f',
      );
    }
  }

  private drawMessPile(
    ctx: CanvasRenderingContext2D,
    mess: MessPile,
    gameRoom: GameRoomId,
    timeSec: number,
  ) {
    const x = mess.x;
    const y = mess.y;
    const isMasak = gameRoom === 'rumah_masak';

    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isMasak) {
      // Sauce spill + dirty stacked plates
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 3, 14, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < Math.min(3, mess.severity + 1); i++) {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x - 4, y + 2 - i * 4, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      const drawTiltedBook = (ox: number, oy: number, angle: number, color: string) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(angle);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1c120d';
        ctx.lineWidth = 1.4;
        drawRoundedRect(ctx, -9, -5, 18, 10, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-7, -2, 14, 3);
        ctx.restore();
      };

      drawTiltedBook(-7, 1, -0.35, '#b91c1c');
      drawTiltedBook(7, -2, 0.28, '#1d4ed8');
      if (mess.severity >= 2) {
        drawTiltedBook(0, 4, 0.12, '#047857');
      }
    }

    if (Math.floor(timeSec * 3 + mess.x) % 2 === 0) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x - 16, y - 10, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 15, y - 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawTagBox(
      ctx,
      x,
      y + 21,
      isMasak ? 'Meja Kotor · Bersihkan' : 'Berantakan · Rapikan',
      '#fef3c7',
      '#78350f',
    );
  }

  private drawDriveThruVehicle(
    ctx: CanvasRenderingContext2D,
    c: Customer,
    x: number,
    y: number,
    dayProgress: number,
  ) {
    const color = c.vehicleColor ?? '#dc2626';
    const isScooter = c.vehicleKind === 'scooter';

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 14, isScooter ? 26 : 42, isScooter ? 10 : 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Night headlights facing left toward pickup window
    if (dayProgress >= 0.56) {
      const beamGrad = ctx.createLinearGradient(-44, 0, -105, 0);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-36, -6);
      ctx.lineTo(-105, -20);
      ctx.lineTo(-105, 18);
      ctx.lineTo(-36, 8);
      ctx.closePath();
      ctx.fill();
    }

    if (isScooter) {
      // Tires
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-16, 10, 7, 0, Math.PI * 2);
      ctx.arc(16, 10, 7, 0, Math.PI * 2);
      ctx.fill();
      // Scooter body
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1c120d';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -20, -4, 40, 14, 6);
      ctx.fill();
      ctx.stroke();
      // Rider silhouette
      ctx.fillStyle = c.avatarColor;
      drawRoundedRect(ctx, -4, -18, 13, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(2, -23, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Car body
      ctx.fillStyle = color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, -40, -10, 80, 22, 7);
      ctx.fill();
      ctx.stroke();

      // Cabin roof & windshield
      ctx.fillStyle = '#e2e8f0';
      drawRoundedRect(ctx, -24, -22, 46, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -20, -19, 17, 10, 2);
      ctx.fill();
      drawRoundedRect(ctx, 2, -19, 16, 10, 2);
      ctx.fill();

      // Headlight & Tail light
      ctx.fillStyle = '#fef08a';
      drawRoundedRect(ctx, -41, -4, 4, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, 37, -4, 4, 8, 2);
      ctx.fill();

      // Wheels
      for (const wx of [-24, 24]) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(wx, 12, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(wx, 12, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawCustomer(
    ctx: CanvasRenderingContext2D,
    c: Customer,
    x: number,
    y: number,
    ready: boolean,
    timeSec: number,
    dayProgress: number,
  ) {
    const isDriveThru = c.channel === 'drivethru';

    if (isDriveThru) {
      this.drawDriveThruVehicle(ctx, c, x, y, dayProgress);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 15, 13, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawDetailedCharacter(ctx, {
        x,
        y,
        facing: 'right',
        walkPhase: timeSec * 8,
        isMoving: c.state !== 'WAITING',
        variant: 'visitor',
        shirtColor: c.avatarColor,
        hairColor: c.hairColor,
        scale: 1.05,
      });
    }

    const labelOffsetY = isDriveThru ? -68 : -68;
    if (c.state === 'WAITING') {
      const shelf = SHELF_MAP[c.wantedBook.genre];
      const pct = Math.max(0, Math.min(100, Math.round(c.patience)));
      const bw = 138;
      const bh = 38;
      const bx = Math.round(x - bw / 2);
      const by = Math.round(y + labelOffsetY);

      ctx.fillStyle = ready ? '#ecfdf5' : pct < 35 ? '#fef2f2' : '#ffffff';
      drawRoundedRect(ctx, bx, by, bw, bh, 7);
      ctx.fill();
      ctx.strokeStyle = ready ? '#059669' : pct < 35 ? '#dc2626' : '#44403c';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = shelf.color;
      drawRoundedRect(ctx, bx + 6, by + 6, 8, 10, 2);
      ctx.fill();

      ctx.fillStyle = '#1c1917';
      ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      const titleText = isDriveThru ? `DT · ${c.wantedBook.title}` : c.wantedBook.title;
      ctx.fillText(titleText, bx + 18, by + 15);

      ctx.fillStyle = '#e7e5e4';
      drawRoundedRect(ctx, bx + 6, by + 23, 84, 6, 3);
      ctx.fill();
      ctx.fillStyle = ready ? '#059669' : pct < 35 ? '#dc2626' : '#d97706';
      drawRoundedRect(ctx, bx + 6, by + 23, Math.max(4, Math.round((84 * pct) / 100)), 6, 3);
      ctx.fill();

      ctx.fillStyle = ready ? '#065f46' : '#57534e';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.fillText(ready ? 'SERAHKAN' : `${pct}%`, bx + 94, by + 29);
    } else if (c.state === 'SATISFIED') {
      this.drawTagBox(ctx, x, y - 38, 'Makasih!', '#047857', '#ffffff');
    } else if (c.state === 'ANGRY') {
      this.drawTagBox(ctx, x, y - 38, 'Lama!', '#b91c1c', '#ffffff');
    }
  }

  private drawVisitor(
    ctx: CanvasRenderingContext2D,
    v: Visitor,
    x: number,
    y: number,
    timeSec: number,
  ) {
    const isThief = v.role === 'THIEF';
    const isMoving =
      v.state === 'WALKING_TO_SEAT' ||
      v.state === 'BROWSING_SHELF' ||
      v.state === 'ESCAPING' ||
      v.state === 'LEAVING' ||
      v.state === 'CAUGHT';

    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (v.state === 'NOISY') {
      const r = 18 + ((timeSec * 32) % 20);
      ctx.strokeStyle = `rgba(220, 38, 38, ${1 - (r - 18) / 20})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y - 4, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isThief && v.state === 'ESCAPING') {
      const r = 18 + ((timeSec * 40) % 18);
      ctx.strokeStyle = `rgba(239, 68, 68, ${1 - (r - 18) / 18})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 4, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawDetailedCharacter(ctx, {
      x,
      y,
      facing: v.facing,
      walkPhase: timeSec * (v.state === 'ESCAPING' ? 12 : 8),
      isMoving,
      variant: isThief ? 'thief' : 'visitor',
      shirtColor: v.avatarColor,
      hairColor: v.hairColor,
      scale: 0.98,
      stolenBook: isThief && v.state === 'ESCAPING',
    });

    if (v.state === 'NOISY') {
      const bw = 122;
      const bx = Math.round(x - bw / 2);
      const by = Math.round(y - 66);
      ctx.fillStyle = '#dc2626';
      drawRoundedRect(ctx, bx, by, bw, 34, 7);
      ctx.fill();
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.noisePhrase ?? 'Berisik!', x, by + 13);

      ctx.fillStyle = '#7f1d1d';
      drawRoundedRect(ctx, bx + 8, by + 20, bw - 16, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      drawRoundedRect(
        ctx,
        bx + 8,
        by + 20,
        Math.max(4, Math.round(((bw - 16) * Math.min(100, v.noiseLevel)) / 100)),
        6,
        3,
      );
      ctx.fill();
    } else if (isThief && v.state === 'SUSPICIOUS') {
      this.drawTagBox(ctx, x, y - 38, 'Mengendap...', '#f59e0b', '#1c1917');
    } else if (isThief && v.state === 'ESCAPING') {
      const bob = Math.sin(timeSec * 10) * 3;
      this.drawTagBox(ctx, x, y - 42 + bob, 'CEGAT! PENCURI MALAM', '#b91c1c', '#ffffff');
    } else if (v.state === 'CAUGHT') {
      this.drawTagBox(ctx, x, y - 38, 'Tertangkap!', '#1e293b', '#ffffff');
    }
  }

  private drawLibrarian(
    ctx: CanvasRenderingContext2D,
    p: LibrarianState,
    x: number,
    y: number,
    timeSec: number,
    gameRoom: GameRoomId,
  ) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.id === 'p1' ? '#fbbf24' : '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x, y + 17, 16, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    const isMasak = gameRoom === 'rumah_masak';
    drawDetailedCharacter(ctx, {
      x,
      y,
      facing: p.facing,
      walkPhase: p.walkPhase,
      isMoving: p.isMoving,
      variant: p.characterId,
      scale: 1.12,
      carryingBooks: p.carriedBooks.map((b) => ({color: SHELF_MAP[b.genre].color})),
      asChef: isMasak,
      dishes: isMasak,
    });

    const tagBg = p.id === 'p1' ? (isMasak ? '#7c2d12' : '#1e3a2f') : '#1e3a5f';
    const tagText = `${p.id.toUpperCase()} · ${p.name}`;
    this.drawTagBox(ctx, x, y + 31, tagText, tagBg, '#fef3c7');

    if (p.activeTask && p.activeTask.elapsed > 0) {
      const pct = Math.min(1, p.activeTask.elapsed / p.activeTask.duration);
      const pw = 56;
      const px = Math.round(x - pw / 2);
      const py = Math.round(y - 44);
      ctx.fillStyle = '#1c1917';
      drawRoundedRect(ctx, px, py, pw, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      drawRoundedRect(ctx, px + 2, py + 2, Math.max(4, Math.round((pw - 4) * pct)), 4, 2);
      ctx.fill();
    }

    if (p.speechBubble) {
      const bob = Math.sin(timeSec * 5) * 1.5;
      this.drawTagBox(ctx, x, y - 52 + bob, p.speechBubble, '#1e3a2f', '#ffffff');
    }
  }

  private drawTagBox(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    text: string,
    bgColor: string,
    textColor: string,
  ) {
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    const metrics = ctx.measureText(text);
    const padX = 8;
    const w = Math.ceil(metrics.width) + padX * 2;
    const h = 19;
    const x = Math.round(centerX - w / 2);
    const y = Math.round(centerY - h / 2);

    ctx.fillStyle = bgColor;
    drawRoundedRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,25,23,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(centerX), Math.round(centerY + 0.5));
    ctx.textBaseline = 'alphabetic';
  }
}
