import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ENTRANCE_POS,
  getStationsForRoom,
  MASAK_ENTRANCE_POS,
  READING_TABLES,
  seededRand,
  SHELF_MAP,
  SPORTS_COURT,
  SPORTS_PROFILES,
  SURVIVAL_CHUNK_SIZE,
} from './constants.ts';
import type {
  CharacterId,
  Customer,
  DroppedItem,
  GameRoomId,
  GameSnapshot,
  GenreId,
  LibrarianState,
  MessPile,
  PlayerSlotId,
  ShelfDef,
  SportsState,
  SurvivalCarState,
  SurvivalLootNode,
  SurvivalZombie,
  Visitor,
  WeatherType,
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
    asExplorer?: boolean;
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
    asExplorer = false,
    dishes = false,
  } = opts;

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const bob = isMoving ? Math.abs(Math.cos(walkPhase)) * -2.2 : Math.sin(walkPhase * 0.4) * 0.5;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing === 'left' ? -scale : scale, scale);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Legs with soft fabric shading & sculpted boots/sneakers
  const leftLegY = 12 + stride * 3.5;
  const rightLegY = 12 - stride * 3.5;
  const pantColor =
    variant === 'rama'
      ? asExplorer
        ? '#3f4a3c'
        : '#334155'
      : variant === 'nona'
        ? '#57534e'
        : variant === 'thief'
          ? '#1e293b'
          : '#334155';

  for (const [lx, ly] of [
    [-4.5, leftLegY],
    [4.5, rightLegY],
  ]) {
    ctx.fillStyle = '#23140e';
    drawRoundedRect(ctx, lx - 3.3, 3, 6.6, ly - 1.5, 3);
    ctx.fill();
    const legGrad = ctx.createLinearGradient(lx - 3, 3, lx + 3, 3);
    legGrad.addColorStop(0, pantColor);
    legGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = legGrad;
    drawRoundedRect(ctx, lx - 2.5, 3, 5, ly - 3, 2.2);
    ctx.fill();
    // Sculpted Shoe / Hiking Boot
    ctx.fillStyle = asExplorer ? '#5c3317' : '#0f172a';
    drawRoundedRect(ctx, lx - 3, ly - 2.2, 6.8, 4.3, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(lx - 2, ly - 1.6, 3.6, 1);
  }

  // Torso (painterly 3D shaded silhouette with gentle rim highlight)
  const torsoGrad = ctx.createLinearGradient(-10, -8, 10, 8);
  if (variant === 'rama') {
    if (asExplorer) {
      torsoGrad.addColorStop(0, '#4d6b47');
      torsoGrad.addColorStop(1, '#2b4028');
    } else {
      torsoGrad.addColorStop(0, '#6a4a34');
      torsoGrad.addColorStop(1, '#3b281c');
    }
  } else if (variant === 'nona') {
    torsoGrad.addColorStop(0, '#f3ebe0');
    torsoGrad.addColorStop(0.6, '#e2d4c2');
    torsoGrad.addColorStop(1, '#c4b19b');
  } else if (variant === 'thief') {
    torsoGrad.addColorStop(0, '#334155');
    torsoGrad.addColorStop(1, '#111827');
  } else {
    torsoGrad.addColorStop(0, shirtColor);
    torsoGrad.addColorStop(1, '#1e293b');
  }

  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  drawRoundedRect(ctx, -10.4, -9.6, 20.8, 17, 6);
  ctx.fill();
  ctx.fillStyle = '#23140e';
  drawRoundedRect(ctx, -9.4, -8.7, 18.8, 15.2, 5);
  ctx.fill();
  ctx.fillStyle = torsoGrad;
  drawRoundedRect(ctx, -8.3, -7.6, 16.6, 13.2, 4.2);
  ctx.fill();

  // Outfit folds & accessories
  if (variant === 'rama') {
    // Backpack straps & chest buckle
    ctx.fillStyle = asExplorer ? '#78350f' : '#334155';
    ctx.fillRect(-6.4, -7.5, 2.6, 12.6);
    ctx.fillRect(3.8, -7.5, 2.6, 12.6);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-3, -6, 6, 1.5);
  } else if (variant === 'nona') {
    // Subtle floral tunic pattern + scarf/bag strap
    ctx.fillStyle = 'rgba(168,107,108,0.42)';
    ctx.beginPath();
    ctx.arc(-4, -2.5, 1.2, 0, Math.PI * 2);
    ctx.arc(3.5, 1.2, 1.2, 0, Math.PI * 2);
    ctx.arc(-1.8, 3.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f333a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(6, 5);
    ctx.stroke();
  }

  // Chef apron overlay in Rumah Masak
  if (asChef && (variant === 'rama' || variant === 'nona')) {
    const apronGrad = ctx.createLinearGradient(-6, -4, 6, 7);
    apronGrad.addColorStop(0, '#ffffff');
    apronGrad.addColorStop(1, '#efe7d6');
    ctx.fillStyle = apronGrad;
    drawRoundedRect(ctx, -6, -4, 12, 11, 2.2);
    ctx.fill();
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-5.4, -3.4, 10.8, 9.8);
  }

  // Explorer neckerchief / vest pockets in Outdoor
  if (asExplorer && (variant === 'rama' || variant === 'nona')) {
    ctx.fillStyle = variant === 'rama' ? '#d97706' : '#84a98c';
    ctx.beginPath();
    ctx.moveTo(-5.5, -7.5);
    ctx.lineTo(0, -3);
    ctx.lineTo(5.5, -7.5);
    ctx.closePath();
    ctx.fill();
  }

  // Arms with soft highlight
  const armSwing = stride * 3;
  const armBase = variant === 'nona' ? '#e2d5c6' : '#eab086';
  ctx.fillStyle = armBase;
  ctx.strokeStyle = '#23140e';
  ctx.lineWidth = 1.3;
  drawRoundedRect(ctx, -11.2, -6 - armSwing * 0.5, 4, 9.8, 2);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 7.2, -6 + armSwing * 0.5, 4, 9.8, 2);
  ctx.fill();
  ctx.stroke();

  // Head (smooth spherical skin shading + cheek blush)
  const skinGrad = ctx.createRadialGradient(-2.4, -19.5, 1.8, 0, -17.5, 10.5);
  skinGrad.addColorStop(0, '#fad1b0');
  skinGrad.addColorStop(0.65, '#ebac80');
  skinGrad.addColorStop(1, '#c98057');

  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.arc(0, -18, 10.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#23140e';
  ctx.beginPath();
  ctx.arc(0, -18, 9.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.arc(0, -18, 8.6, 0, Math.PI * 2);
  ctx.fill();

  // Soft warm cheek blush
  ctx.fillStyle = 'rgba(232, 108, 98, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-3.3, -15.5, 1.9, 1.1, 0, 0, Math.PI * 2);
  ctx.ellipse(5.8, -15.5, 1.9, 1.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Hijab / Cap
  if (variant === 'rama') {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, -19.5, 8.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    const capGrad = ctx.createLinearGradient(-4, -29, 4, -19);
    capGrad.addColorStop(0, '#d62849');
    capGrad.addColorStop(1, '#881337');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, -20.5, 9.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(1.2, -21, 5.4, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    ctx.fillStyle = '#881337';
    ctx.strokeStyle = '#23140e';
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, -2, -22, 12.8, 3.4, 1.7);
    ctx.fill();
    ctx.stroke();
  } else if (variant === 'nona') {
    const hijabGrad = ctx.createLinearGradient(-9, -28, 9, -8);
    hijabGrad.addColorStop(0, '#d49a9b');
    hijabGrad.addColorStop(0.55, '#b67879');
    hijabGrad.addColorStop(1, '#8b5152');
    ctx.fillStyle = hijabGrad;
    ctx.strokeStyle = '#23140e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -18.5, 10.4, Math.PI * 0.72, Math.PI * 2.28);
    ctx.lineTo(7, -8);
    ctx.quadraticCurveTo(0, -6, -7, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle hijab drape fold
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -19, 8.8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(0.8, -17.5, 6.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft blush inside face frame
    ctx.fillStyle = 'rgba(232, 108, 98, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-2.5, -15.3, 1.5, 0.9, 0, 0, Math.PI * 2);
    ctx.ellipse(4.8, -15.3, 1.5, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'thief') {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -20, 9.4, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, -20, 9.1, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
  }

  // Expressive Eyes with soft sclera, iris & specular glint + subtle eyebrows
  const eyeX1 = variant === 'nona' ? -1.4 : -1.2;
  const eyeX2 = variant === 'nona' ? 4.2 : 4.5;
  ctx.strokeStyle = '#3f2318';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(eyeX1 - 1.3, -20.2);
  ctx.lineTo(eyeX1 + 1.3, -20.4);
  ctx.moveTo(eyeX2 - 1.3, -20.4);
  ctx.lineTo(eyeX2 + 1.3, -20.2);
  ctx.stroke();

  for (const ex of [eyeX1, eyeX2]) {
    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.ellipse(ex, -17.8, 1.6, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#23140e';
    ctx.beginPath();
    ctx.arc(ex + 0.15, -17.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.35, -18.2, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle smile
  ctx.strokeStyle = '#8f4f39';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(1.6, -15.1, 2.1, 0.15, Math.PI - 0.25);
  ctx.stroke();

  // Carried Books, Dish Trays, or Outdoor Harvest Items
  carryingBooks.forEach((b, idx) => {
    if (dishes) {
      const ty = -1 - idx * 6.5;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#23140e';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, 7, ty, 13, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(13.5, ty, 4.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (asExplorer) {
      const ty = -1 - idx * 5.2;
      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#23140e';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, 7.5, ty, 11, 5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(9, ty + 1, 7, 1.5);
    } else {
      ctx.fillStyle = b.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, 8, -2 - idx * 6, 12, 5.5, 1.6);
      ctx.fill();
      ctx.stroke();
    }
  });

  if (stolenBook) {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.5;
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
  ctx.imageSmoothingQuality = 'high';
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
  | {kind: 'droppedItem'; id: string}
  | {kind: 'shelf'; id: GenreId}
  | {kind: 'survivalNode'; id: string}
  | {kind: 'floor'; x: number; y: number};

export function hitTestBoard(x: number, y: number, snapshot: GameSnapshot): HitTarget {
  if (snapshot.gameRoom === 'sports') {
    return {kind: 'floor', x, y};
  }

  for (let i = snapshot.droppedItems.length - 1; i >= 0; i--) {
    const d = snapshot.droppedItems[i];
    if (Math.hypot(x - d.x, y - d.y) <= 26) {
      return {kind: 'droppedItem', id: d.id};
    }
  }

  if (snapshot.gameRoom === 'survival' && snapshot.survival) {
    for (let i = snapshot.survival.zombies.length - 1; i >= 0; i--) {
      const z = snapshot.survival.zombies[i];
      if (Math.hypot(x - z.x, y - (z.y - 8)) <= 36) {
        return {kind: 'visitor', id: z.id};
      }
    }
    const car = snapshot.survival.car;
    if (Math.hypot(x - car.x, y - car.y) <= 52) {
      return {kind: 'visitor', id: 'survival-car'};
    }
    for (let i = snapshot.survival.nodes.length - 1; i >= 0; i--) {
      const n = snapshot.survival.nodes[i];
      const rad = n.kind === 'shelter' ? 58 : 44;
      if (Math.hypot(x - n.x, y - n.y) <= rad) {
        return {kind: 'survivalNode', id: n.id};
      }
    }
    return {kind: 'floor', x, y};
  }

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
    this.bgCanvas.width = BOARD_WIDTH * 2;
    this.bgCanvas.height = BOARD_HEIGHT * 2;
    this.prerenderStaticBackground();

    this.masakBgCanvas = document.createElement('canvas');
    this.masakBgCanvas.width = BOARD_WIDTH * 2;
    this.masakBgCanvas.height = BOARD_HEIGHT * 2;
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
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.scale(2, 2);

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
    ctx.restore();
  }

  private prerenderMasakBackground() {
    const ctx = this.masakBgCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.scale(2, 2);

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
    ctx.restore();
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
    ctx.imageSmoothingQuality = 'high';

    const isSurvival = snapshot.gameRoom === 'survival';
    const isSports = snapshot.gameRoom === 'sports';
    const isMasak = snapshot.gameRoom === 'rumah_masak';
    const worldW = BOARD_WIDTH;
    const worldH = BOARD_HEIGHT;

    const vw = ctx.canvas.width || BOARD_WIDTH;
    const vh = ctx.canvas.height || BOARD_HEIGHT;
    const coverScale = Math.max(vw / BOARD_WIDTH, vh / BOARD_HEIGHT);
    const isWideMobile = vw / vh > BOARD_WIDTH / BOARD_HEIGHT + 0.12;

    const focusPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
    const targetZoom = isSurvival
      ? focusPlayer?.drivingCar
        ? 0.85
        : isWideMobile
          ? 0.96
          : 1.02
      : isSports
        ? isWideMobile
          ? 0.96
          : 1.02
        : snapshot.mode === 'local_coop'
          ? 1.03
          : isWideMobile
            ? 1.02
            : 1.13;

    const camLerp = Math.min(1, dt * 5.6);
    this.camera.zoom += (targetZoom - this.camera.zoom) * camLerp;

    const effectiveZoom = coverScale * this.camera.zoom;
    const halfViewW = vw / (2 * effectiveZoom);
    const halfViewH = vh / (2 * effectiveZoom);

    let targetCamX = worldW / 2;
    let targetCamY = worldH / 2;
    if (isSurvival && focusPlayer) {
      // Unbounded infinite camera tracking!
      const lookAheadX = focusPlayer.isMoving ? (focusPlayer.facing === 'right' ? 42 : -42) : 0;
      targetCamX = focusPlayer.x + lookAheadX;
      targetCamY = focusPlayer.y;
    } else if (isSports) {
      targetCamX = BOARD_WIDTH / 2;
      targetCamY = BOARD_HEIGHT / 2;
    } else if (focusPlayer) {
      const lookAheadX = focusPlayer.isMoving ? (focusPlayer.facing === 'right' ? 38 : -38) : 0;
      const minX = Math.min(worldW / 2, halfViewW);
      const maxX = Math.max(worldW / 2, worldW - halfViewW);
      const minY = Math.min(worldH / 2, halfViewH);
      const maxY = Math.max(worldH / 2, worldH - halfViewH);
      targetCamX = clamp(focusPlayer.x + lookAheadX, minX, maxX);
      targetCamY = clamp(focusPlayer.y, minY, maxY);
    }

    this.camera.x += (targetCamX - this.camera.x) * camLerp;
    this.camera.y += (targetCamY - this.camera.y) * camLerp;
    this.lastViewW = vw;
    this.lastViewH = vh;
    this.lastEffectiveZoom = effectiveZoom;

    ctx.save();
    ctx.fillStyle = isSurvival ? '#233b1d' : isSports ? '#0f172a' : '#2a1911';
    ctx.fillRect(0, 0, vw, vh);

    // Apply Camera POV Transform
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(effectiveZoom, effectiveZoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    if (isSurvival && snapshot.survival) {
      this.renderSurvivalWorld(ctx, snapshot, timeSec, dt, highEffects, halfViewW, halfViewH);
    } else if (isSports && snapshot.sports) {
      this.renderSportsArena(ctx, snapshot, timeSec, dt, highEffects);
    } else {
      // 2. Blit Pre-rendered 2x HD 3D-shaded Indoor Background
      ctx.drawImage(isMasak ? this.masakBgCanvas : this.bgCanvas, 0, 0, BOARD_WIDTH, BOARD_HEIGHT);

      // 3. Arched Window Sky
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

      // 7. Messy Book Piles / Dirty Plates + Dropped Items on Floor
      for (const mess of snapshot.messPiles) {
        this.drawMessPile(ctx, mess, snapshot.gameRoom, timeSec);
      }
      for (const drop of snapshot.droppedItems) {
        this.drawDroppedItem(ctx, drop, snapshot.gameRoom, timeSec);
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
    }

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

    // 11. Floating Feedback Callouts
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

    if (isSurvival && snapshot.survival) {
      this.renderSurvivalMinimapAndMarkers(ctx, snapshot, mySlot, timeSec, vw, vh, effectiveZoom);
    }
  }

  private drawDroppedItem(
    ctx: CanvasRenderingContext2D,
    drop: DroppedItem,
    gameRoom: GameRoomId,
    timeSec: number,
  ) {
    const bob = Math.sin(timeSec * 4 + drop.x * 0.03) * 1.5;
    const isMasak = gameRoom === 'rumah_masak';
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isMasak) {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, bob, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = drop.color;
      ctx.beginPath();
      ctx.arc(0, bob - 2, 6, Math.PI, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = drop.color;
      ctx.strokeStyle = '#1c120d';
      ctx.lineWidth = 1.6;
      drawRoundedRect(ctx, -11, -7 + bob, 22, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-8, -3 + bob, 16, 4);
    }

    this.drawTagBox(ctx, 0, 21, `${drop.item.title} · Ambil`, '#1e293b', '#fef3c7');
    ctx.restore();
  }

  private renderSurvivalWorld(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    dt: number,
    highEffects: boolean,
    halfViewW: number,
    halfViewH: number,
  ) {
    const surv = snapshot.survival!;
    const minWorldX = this.camera.x - halfViewW - 140;
    const maxWorldX = this.camera.x + halfViewW + 140;
    const minWorldY = this.camera.y - halfViewH - 140;
    const maxWorldY = this.camera.y + halfViewH + 140;

    // 1. Infinite Ground Base & Procedural Chunk Terrain
    ctx.fillStyle = '#3f6d31';
    ctx.fillRect(minWorldX, minWorldY, maxWorldX - minWorldX, maxWorldY - minWorldY);

    const minCx = Math.floor(minWorldX / SURVIVAL_CHUNK_SIZE);
    const maxCx = Math.floor(maxWorldX / SURVIVAL_CHUNK_SIZE);
    const minCy = Math.floor(minWorldY / SURVIVAL_CHUNK_SIZE);
    const maxCy = Math.floor(maxWorldY / SURVIVAL_CHUNK_SIZE);

    type DrawEntity = {y: number; draw: () => void};
    const drawList: DrawEntity[] = [];

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const x0 = cx * SURVIVAL_CHUNK_SIZE;
        const y0 = cy * SURVIVAL_CHUNK_SIZE;
        const shade = seededRand(cx, cy, 1);

        // Subtle biome glade tint per chunk
        ctx.fillStyle =
          shade > 0.65
            ? 'rgba(130, 178, 86, 0.16)'
            : shade < 0.3
              ? 'rgba(30, 58, 28, 0.18)'
              : 'rgba(101, 163, 13, 0.08)';
        ctx.beginPath();
        ctx.ellipse(
          x0 + SURVIVAL_CHUNK_SIZE * 0.5,
          y0 + SURVIVAL_CHUNK_SIZE * 0.5,
          220,
          170,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Infinite asphalt highway grid every 4 chunks!
        if (Math.abs(cx) % 4 === 0) {
          const rx = x0 + SURVIVAL_CHUNK_SIZE * 0.5;
          ctx.fillStyle = '#334155';
          ctx.fillRect(rx - 38, y0, 76, SURVIVAL_CHUNK_SIZE);
          ctx.fillStyle = '#fde047';
          for (let ry = y0 + 18; ry < y0 + SURVIVAL_CHUNK_SIZE; ry += 48) {
            ctx.fillRect(rx - 2, ry, 4, 24);
          }
        }
        if (Math.abs(cy) % 4 === 0) {
          const ry = y0 + SURVIVAL_CHUNK_SIZE * 0.5;
          ctx.fillStyle = '#334155';
          ctx.fillRect(x0, ry - 38, SURVIVAL_CHUNK_SIZE, 76);
          ctx.fillStyle = '#fde047';
          for (let rx = x0 + 18; rx < x0 + SURVIVAL_CHUNK_SIZE; rx += 48) {
            ctx.fillRect(rx, ry - 2, 24, 4);
          }
        }

        // Grass tufts & stones per chunk
        for (let t = 0; t < 16; t++) {
          const gx = x0 + 24 + seededRand(cx, cy, 20 + t) * (SURVIVAL_CHUNK_SIZE - 48);
          const gy = y0 + 24 + seededRand(cx, cy, 50 + t) * (SURVIVAL_CHUNK_SIZE - 48);
          ctx.strokeStyle = t % 2 === 0 ? 'rgba(28, 56, 22, 0.45)' : 'rgba(190, 224, 130, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 3, gy - 6);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 3, gy - 5);
          ctx.stroke();

          if (t % 5 === 0) {
            ctx.fillStyle = 'rgba(100, 116, 139, 0.5)';
            ctx.beginPath();
            ctx.ellipse(gx + 8, gy + 3, 7, 4.5, 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Procedural Pine/Oak Trees per chunk (keep clear of Origin Camp & highway centerlines)
        const treeCount = cx === 0 && cy === 0 ? 4 : 6;
        for (let k = 0; k < treeCount; k++) {
          const tx = x0 + 48 + seededRand(cx, cy, 100 + k * 2) * (SURVIVAL_CHUNK_SIZE - 96);
          const ty = y0 + 48 + seededRand(cx, cy, 101 + k * 2) * (SURVIVAL_CHUNK_SIZE - 96);
          if (Math.hypot(tx, ty) < 220) continue;
          if (Math.abs(cx) % 4 === 0 && Math.abs(tx - (x0 + SURVIVAL_CHUNK_SIZE * 0.5)) < 68) {
            continue;
          }
          if (Math.abs(cy) % 4 === 0 && Math.abs(ty - (y0 + SURVIVAL_CHUNK_SIZE * 0.5)) < 68) {
            continue;
          }
          const scale = 0.85 + seededRand(cx, cy, 130 + k) * 0.35;
          const kind = seededRand(cx, cy, 150 + k) > 0.48 ? 'pine' : 'oak';
          drawList.push({
            y: ty,
            draw: () => this.drawSurvivalTree(ctx, tx, ty, scale, kind, timeSec),
          });
        }
      }
    }

    // 2. Origin Survival Base Pad
    const campPad = ctx.createRadialGradient(0, -10, 30, 0, -10, 230);
    campPad.addColorStop(0, 'rgba(180, 146, 98, 0.82)');
    campPad.addColorStop(0.75, 'rgba(148, 120, 78, 0.45)');
    campPad.addColorStop(1, 'rgba(148, 120, 78, 0)');
    ctx.fillStyle = campPad;
    ctx.beginPath();
    ctx.ellipse(0, -10, 230, 175, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Depth-sorted Nodes, Dropped Items, Car, Zombies & Survivors
    for (const node of surv.nodes) {
      if (
        node.x < minWorldX - 80 ||
        node.x > maxWorldX + 80 ||
        node.y < minWorldY - 80 ||
        node.y > maxWorldY + 80
      ) {
        continue;
      }
      drawList.push({
        y: node.y,
        draw: () => this.drawSurvivalNode(ctx, node, timeSec),
      });
    }

    for (const drop of snapshot.droppedItems) {
      drawList.push({
        y: drop.y,
        draw: () => this.drawDroppedItem(ctx, drop, 'survival', timeSec),
      });
    }

    const carPos = this.smoothPos('survival-car', surv.car.x, surv.car.y, dt);
    drawList.push({
      y: carPos.y + 4,
      draw: () =>
        this.drawSurvivalCar(
          ctx,
          surv.car,
          carPos.x,
          carPos.y,
          snapshot.dayProgress,
          snapshot.players,
        ),
    });

    for (const z of surv.zombies) {
      const pos = this.smoothPos(z.id, z.x, z.y, dt);
      drawList.push({
        y: pos.y + 1,
        draw: () => this.drawSurvivalZombie(ctx, z, pos.x, pos.y, timeSec),
      });
    }

    for (const p of snapshot.players) {
      if (p.insideBase || p.drivingCar) continue;
      const pos = this.smoothPos(p.id, p.x, p.y, dt);
      drawList.push({
        y: pos.y + 2,
        draw: () => this.drawLibrarian(ctx, p, pos.x, pos.y, timeSec, snapshot.gameRoom),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    // 4. Dynamic Day/Night Lighting & Weather Overlay over Viewport Bounds
    this.drawSurvivalDayNightLighting(
      ctx,
      snapshot,
      timeSec,
      highEffects,
      minWorldX,
      minWorldY,
      maxWorldX - minWorldX,
      maxWorldY - minWorldY,
    );
    this.drawSurvivalWeatherOverlay(
      ctx,
      surv.weather,
      surv.weatherIntensity,
      surv.lightningFlash,
      timeSec,
    );
  }

  private drawSurvivalTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    kind: 'pine' | 'oak',
    timeSec: number,
  ) {
    const sway = Math.sin(timeSec * 1.4 + x * 0.02) * 2.2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(18, 36, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(8, 6, 36, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    const trunkGrad = ctx.createLinearGradient(-7, -38, 7, 4);
    trunkGrad.addColorStop(0, '#6d4429');
    trunkGrad.addColorStop(1, '#3e2312');
    ctx.fillStyle = trunkGrad;
    drawRoundedRect(ctx, -6, -34, 12, 38, 3);
    ctx.fill();

    if (kind === 'pine') {
      const tiers = [
        {y: -26, w: 38, h: 34, c1: '#2d6a3e', c2: '#1a4326'},
        {y: -50, w: 30, h: 32, c1: '#377e49', c2: '#20512d'},
        {y: -72, w: 22, h: 28, c1: '#49985a', c2: '#286135'},
      ];
      for (const t of tiers) {
        const g = ctx.createLinearGradient(-t.w, t.y - t.h, t.w, t.y);
        g.addColorStop(0, t.c1);
        g.addColorStop(1, t.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sway, t.y - t.h);
        ctx.lineTo(t.w + sway * 0.4, t.y);
        ctx.quadraticCurveTo(0, t.y + 8, -t.w + sway * 0.4, t.y);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const puffs = [
        {px: -18 + sway * 0.5, py: -44, r: 22},
        {px: 18 + sway * 0.5, py: -44, r: 22},
        {px: 0 + sway * 0.7, py: -60, r: 26},
      ];
      for (const pf of puffs) {
        const g = ctx.createRadialGradient(pf.px - 6, pf.py - 8, 3, pf.px, pf.py, pf.r);
        g.addColorStop(0, '#69a84f');
        g.addColorStop(1, '#26532b');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pf.px, pf.py, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSurvivalNode(
    ctx: CanvasRenderingContext2D,
    node: SurvivalLootNode,
    timeSec: number,
  ) {
    const dim = node.cooldown > 0;
    ctx.save();
    ctx.translate(node.x, node.y);
    if (dim) ctx.globalAlpha = 0.42;

    if (node.kind === 'shelter') {
      ctx.fillStyle = 'rgba(20, 30, 18, 0.36)';
      ctx.beginPath();
      ctx.ellipse(6, 14, 58, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3f5732';
      ctx.beginPath();
      ctx.moveTo(-48, 10);
      ctx.lineTo(-12, -52);
      ctx.lineTo(42, -50);
      ctx.lineTo(54, 8);
      ctx.closePath();
      ctx.fill();

      const frontGrad = ctx.createLinearGradient(-48, -52, 18, 14);
      frontGrad.addColorStop(0, '#d6c49a');
      frontGrad.addColorStop(1, '#8c7a56');
      ctx.fillStyle = frontGrad;
      ctx.strokeStyle = '#2b2116';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-48, 10);
      ctx.lineTo(-12, -52);
      ctx.lineTo(22, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-27, 11);
      ctx.lineTo(-12, -26);
      ctx.lineTo(5, 12);
      ctx.closePath();
      ctx.fill();

      this.drawTagBox(ctx, 2, 30, 'Shelter · Istirahat (+HP)', '#365314', '#fef3c7');
    } else if (node.kind === 'stove') {
      ctx.fillStyle = 'rgba(20, 14, 10, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 32, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8;
        ctx.fillStyle = i % 2 === 0 ? '#78716c' : '#57534e';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 22, Math.sin(ang) * 10 + 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(-13, -1, 26, 6);

      const fl = Math.sin(timeSec * 14) * 3;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-11, 2);
      ctx.quadraticCurveTo(-7, -21 - fl, 0, -27 - fl);
      ctx.quadraticCurveTo(9, -19 + fl, 11, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-5, 2);
      ctx.quadraticCurveTo(-2, -13 + fl * 0.5, 0, -17 - fl * 0.5);
      ctx.quadraticCurveTo(5, -12, 5, 2);
      ctx.closePath();
      ctx.fill();

      this.drawTagBox(ctx, 0, 27, 'Kompor · Masak Makanan', '#9a3412', '#fef3c7');
    } else if (node.kind === 'crate') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      drawRoundedRect(ctx, -20, -4, 40, 26, 5);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, -20, -12, 40, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.lineTo(16, 10);
      ctx.moveTo(16, -8);
      ctx.lineTo(-16, 10);
      ctx.stroke();
      this.drawTagBox(ctx, 0, 26, dim ? 'Kosong' : `${node.label} · Loot`, '#92400e', '#fef3c7');
    } else if (node.kind === 'fridge') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      drawRoundedRect(ctx, -18, -4, 38, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, -18, -11, 36, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      drawRoundedRect(ctx, -18, -14, 36, 7, 3);
      ctx.fill();
      this.drawTagBox(ctx, 0, 25, dim ? 'Kosong' : `${node.label} · Loot`, '#0369a1', '#ffffff');
    } else {
      ctx.fillStyle = '#15803d';
      for (const [bx, by, r] of [
        [-9, 2, 10],
        [9, 2, 10],
        [0, -4, 12],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-5, -4, 2.8, 0, Math.PI * 2);
      ctx.arc(6, 0, 2.8, 0, Math.PI * 2);
      ctx.arc(0, 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      this.drawTagBox(ctx, 0, 24, dim ? 'Kosong' : `${node.label} · Petik`, '#166534', '#fef3c7');
    }

    ctx.restore();
  }

  private drawSurvivalCar(
    ctx: CanvasRenderingContext2D,
    car: SurvivalCarState,
    x: number,
    y: number,
    dayProgress: number,
    players: LibrarianState[],
  ) {
    ctx.save();
    ctx.translate(x, y);

    ctx.save();
    ctx.rotate(car.angle);

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    drawRoundedRect(ctx, -38, -19, 80, 42, 10);
    ctx.fill();

    if (dayProgress >= 0.5 || car.driverId) {
      const beam = ctx.createLinearGradient(34, 0, 155, 0);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(32, -12);
      ctx.lineTo(155, -36);
      ctx.lineTo(155, 36);
      ctx.lineTo(32, 12);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#0f172a';
    for (const [wx, wy] of [
      [-24, -22],
      [20, -22],
      [-24, 15],
      [20, 15],
    ]) {
      drawRoundedRect(ctx, wx, wy, 14, 7, 2);
      ctx.fill();
    }

    const bodyGrad = ctx.createLinearGradient(-36, -18, 36, 18);
    bodyGrad.addColorStop(0, '#f59e0b');
    bodyGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -36, -18, 72, 36, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, -20, -14, 34, 28, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    drawRoundedRect(ctx, 4, -12, 9, 24, 2);
    ctx.fill();

    ctx.fillStyle = '#18181b';
    drawRoundedRect(ctx, -40, -9, 5, 18, 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(34, -14, 3, 7);
    ctx.fillRect(34, 7, 3, 7);
    ctx.restore();

    const driver = car.driverId ? players.find((p) => p.id === car.driverId) : null;
    this.drawTagBox(
      ctx,
      0,
      -34,
      driver ? `${driver.name.split(' ')[0]} · Kendaraan` : 'Mobil Survival · Naik',
      driver ? '#b45309' : '#1e3a2f',
      '#fef3c7',
    );
    ctx.restore();
  }

  private drawSurvivalZombie(
    ctx: CanvasRenderingContext2D,
    z: SurvivalZombie,
    x: number,
    y: number,
    timeSec: number,
  ) {
    const scale = z.kind === 'brute' ? 1.24 : z.kind === 'runner' ? 0.96 : 1.05;
    const walk = Math.sin(timeSec * (z.kind === 'runner' ? 13 : 7) + z.x * 0.04);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(z.facing === 'left' ? -1 : 1, 1);

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, -6, 2, 5, 11 + walk * 2.5, 2);
    ctx.fill();
    drawRoundedRect(ctx, 2, 2, 5, 11 - walk * 2.5, 2);
    ctx.fill();

    ctx.fillStyle = z.hitFlash > 0 ? '#fecaca' : z.kind === 'brute' ? '#3f3f46' : '#365314';
    ctx.strokeStyle = '#090d07';
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -9, -10, 18, 15, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = z.hitFlash > 0 ? '#fecaca' : '#65a30d';
    drawRoundedRect(ctx, 6, -8 + walk * 1.5, 12, 4.5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = z.hitFlash > 0 ? '#fef2f2' : z.kind === 'runner' ? '#84cc16' : '#4d7c0f';
    ctx.beginPath();
    ctx.arc(0, -18, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = z.kind === 'runner' ? '#ef4444' : '#fde047';
    ctx.beginPath();
    ctx.arc(3.8, -18.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const pct = Math.max(0, Math.min(1, z.hp / Math.max(1, z.maxHp)));
    ctx.fillStyle = '#1c1917';
    drawRoundedRect(ctx, -18, -35, 36, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    drawRoundedRect(ctx, -17, -34, Math.max(3, Math.round(34 * pct)), 3.5, 1.5);
    ctx.fill();

    ctx.restore();
  }

  private drawSurvivalWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    weather: WeatherType,
    intensity: number,
    lightningFlash: number,
    timeSec: number,
  ) {
    if (intensity <= 0.04 && lightningFlash <= 0) return;

    const minX = this.camera.x - this.lastViewW / (2 * this.lastEffectiveZoom) - 80;
    const minY = this.camera.y - this.lastViewH / (2 * this.lastEffectiveZoom) - 80;
    const spanW = this.lastViewW / this.lastEffectiveZoom + 160;
    const spanH = this.lastViewH / this.lastEffectiveZoom + 160;

    if (weather === 'KABUT' || weather === 'BERAWAN') {
      ctx.fillStyle =
        weather === 'KABUT'
          ? `rgba(226, 232, 240, ${0.32 * intensity})`
          : `rgba(51, 65, 85, ${0.14 * intensity})`;
      ctx.fillRect(minX, minY, spanW, spanH);
    }

    if (weather === 'HUJAN' || weather === 'BADAI') {
      ctx.fillStyle = `rgba(15, 23, 42, ${(weather === 'BADAI' ? 0.24 : 0.14) * intensity})`;
      ctx.fillRect(minX, minY, spanW, spanH);

      const dropCount = weather === 'BADAI' ? 140 : 85;
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.52 * intensity})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const px = minX + (((i * 97 + timeSec * 440) % spanW + spanW) % spanW);
        const ry = minY + (((i * 151 + timeSec * 780) % spanH + spanH) % spanH);
        ctx.moveTo(px, ry);
        ctx.lineTo(px - 8, ry + 19);
      }
      ctx.stroke();
    }

    if (lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(241, 245, 249, ${lightningFlash * 0.45})`;
      ctx.fillRect(minX, minY, spanW, spanH);
    }
  }

  private drawSurvivalDayNightLighting(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    highEffects: boolean,
    minX: number,
    minY: number,
    spanW: number,
    spanH: number,
  ) {
    const p = snapshot.dayProgress;
    if (p >= 0.52 && p < 0.72) {
      const duskAlpha = ((p - 0.52) / 0.2) * 0.2;
      ctx.fillStyle = `rgba(217, 119, 6, ${duskAlpha})`;
      ctx.fillRect(minX, minY, spanW, spanH);
    } else if (p >= 0.72) {
      const nightStrength = Math.min(1, (p - 0.72) / 0.1);
      ctx.fillStyle = `rgba(10, 18, 42, ${0.42 * nightStrength})`;
      ctx.fillRect(minX, minY, spanW, spanH);
    }

    if (highEffects && snapshot.survival) {
      const fireBoost = p >= 0.72 ? 0.54 : p >= 0.52 ? 0.38 : 0.22;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const node of snapshot.survival.nodes) {
        if (node.kind !== 'stove' && node.kind !== 'shelter') continue;
        if (node.x < minX - 240 || node.x > minX + spanW + 240) continue;
        const r = node.kind === 'stove' ? 190 : 145;
        const fl = Math.sin(timeSec * 4 + node.x) * 5;
        const g = ctx.createRadialGradient(node.x, node.y, 10, node.x, node.y, r + fl);
        g.addColorStop(0, `rgba(253, 224, 110, ${fireBoost})`);
        g.addColorStop(0.55, `rgba(249, 115, 22, ${fireBoost * 0.35})`);
        g.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r + fl, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSportsArena(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    _dt: number,
    highEffects: boolean,
  ) {
    const sp: SportsState = snapshot.sports!;
    const isPadel = sp.discipline === 'padel';
    const spec = SPORTS_PROFILES[sp.discipline];
    const c = SPORTS_COURT;

    // 1. Arena Perimeter Floor
    const floorGrad = ctx.createRadialGradient(500, 310, 80, 500, 310, 620);
    floorGrad.addColorStop(0, isPadel ? '#1e293b' : '#1b3123');
    floorGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    // 2. Court Surface
    const courtW = c.right - c.left;
    const courtH = c.bottom - c.top;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    drawRoundedRect(ctx, c.left - 8, c.top - 4, courtW + 16, courtH + 16, 12);
    ctx.fill();

    const courtGrad = ctx.createLinearGradient(0, c.top, 0, c.bottom);
    if (isPadel) {
      courtGrad.addColorStop(0, '#0284c7');
      courtGrad.addColorStop(0.5, '#0369a1');
      courtGrad.addColorStop(1, '#0c4a6e');
    } else {
      courtGrad.addColorStop(0, '#166534');
      courtGrad.addColorStop(0.5, '#15803d');
      courtGrad.addColorStop(1, '#14532d');
    }
    ctx.fillStyle = courtGrad;
    drawRoundedRect(ctx, c.left, c.top, courtW, courtH, 6);
    ctx.fill();

    // 3. White Crisp Court Lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.left + 8, c.top + 8, courtW - 16, courtH - 16);

    ctx.lineWidth = 2;
    // Service lines & center divider
    ctx.beginPath();
    ctx.moveTo(c.left + 8, c.netY - 70);
    ctx.lineTo(c.right - 8, c.netY - 70);
    ctx.moveTo(c.left + 8, c.netY + 70);
    ctx.lineTo(c.right - 8, c.netY + 70);
    ctx.moveTo(c.centerX, c.top + 8);
    ctx.lineTo(c.centerX, c.netY - 70);
    ctx.moveTo(c.centerX, c.netY + 70);
    ctx.lineTo(c.centerX, c.bottom - 8);
    ctx.stroke();

    // Doubles alley lines for Badminton
    if (!isPadel) {
      ctx.beginPath();
      ctx.moveTo(c.left + 38, c.top + 8);
      ctx.lineTo(c.left + 38, c.bottom - 8);
      ctx.moveTo(c.right - 38, c.top + 8);
      ctx.lineTo(c.right - 38, c.bottom - 8);
      ctx.stroke();
    }

    // 4. Padel Panoramic Glass Walls & Flash on Rebound
    if (isPadel) {
      const flash = sp.wallFlashTimer > 0;
      ctx.strokeStyle = flash ? '#38bdf8' : 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = flash ? 6 : 4;
      ctx.strokeRect(c.left - 3, c.top - 3, courtW + 6, courtH + 6);

      ctx.fillStyle = flash ? 'rgba(56, 189, 248, 0.25)' : 'rgba(186, 230, 253, 0.1)';
      ctx.fillRect(c.left - 3, c.top - 14, courtW + 6, 12);
      ctx.fillRect(c.left - 12, c.top - 3, 10, courtH + 6);
      ctx.fillRect(c.right + 2, c.top - 3, 10, courtH + 6);
    }

    // 5. Overhead Stadium Spotlight Bloom
    if (highEffects) {
      const glow = ctx.createRadialGradient(c.centerX, c.netY, 30, c.centerX, c.netY, 340);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(c.left, c.top, courtW, courtH);
    }

    // 6. Opponent (P2 / AI) above net
    const p2 = snapshot.players[1] ?? {
      characterId: (snapshot.players[0]?.characterId === 'rama' ? 'nona' : 'rama') as CharacterId,
      name: snapshot.mode === 'solo' ? 'Lawan AI' : 'Player 2',
    };
    this.drawSportsPlayer(
      ctx,
      sp.p2X,
      sp.p2Y,
      p2.characterId,
      'down',
      sp.p2SwingTimer,
      snapshot.mode === 'solo' ? 'AI' : p2.name.split(' ')[0],
      '#1e3a5f',
      timeSec,
    );

    // 7. Center Net (HD mesh grid + height shadow)
    const netH = spec.netHeight * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(c.left - 8, c.netY + 2, courtW + 16, 7);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.fillRect(c.left - 4, c.netY - netH, courtW + 8, netH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let nx = c.left; nx <= c.right; nx += 14) {
      ctx.moveTo(nx, c.netY - netH);
      ctx.lineTo(nx, c.netY);
    }
    for (let ny = c.netY - netH + 6; ny < c.netY; ny += 6) {
      ctx.moveTo(c.left - 4, ny);
      ctx.lineTo(c.right + 4, ny);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(c.left - 6, c.netY - netH);
    ctx.lineTo(c.right + 6, c.netY - netH);
    ctx.stroke();
    // Net Posts
    ctx.fillStyle = '#334155';
    ctx.fillRect(c.left - 10, c.netY - netH - 4, 8, netH + 8);
    ctx.fillRect(c.right + 2, c.netY - netH - 4, 8, netH + 8);

    // 8. Player 1 below net
    const p1 = snapshot.players[0];
    this.drawSportsPlayer(
      ctx,
      sp.p1X,
      sp.p1Y,
      p1?.characterId ?? 'rama',
      'up',
      sp.p1SwingTimer,
      p1?.name.split(' ')[0] ?? 'Rama',
      '#1e3a2f',
      timeSec,
    );

    // 9. Shuttlecock / Padel Ball + Motion Trail + Ground Shadow (3D z elevation!)
    const shadowScale = clamp(1 - sp.ballZ / 220, 0.35, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(sp.ballX, sp.ballY + 3, 9 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const bx = sp.ballX;
    const by = sp.ballY - sp.ballZ * 0.72;
    const speedMag = Math.hypot(sp.ballVx, sp.ballVy);
    if (highEffects && speedMag > 80) {
      const tx = bx - sp.ballVx * 0.045;
      const ty = by - (sp.ballVy - sp.ballVz * 0.72) * 0.045;
      const trailGrad = ctx.createLinearGradient(tx, ty, bx, by);
      trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
      trailGrad.addColorStop(1, isPadel ? 'rgba(250, 204, 21, 0.55)' : 'rgba(248, 250, 252, 0.55)');
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = isPadel ? 9 : 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    if (isPadel) {
      const bg = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 8.5);
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(0.65, '#eab308');
      bg.addColorStop(1, '#854d0e');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      // Feathered Badminton Shuttlecock
      ctx.save();
      ctx.translate(bx, by);
      const ang = Math.atan2(sp.ballVy, sp.ballVx) + Math.PI * 0.5;
      ctx.rotate(ang);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, -8);
      ctx.lineTo(3, 2);
      ctx.lineTo(-3, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 3.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Status Banner (Serve / Score Point!)
    if (sp.statusBanner) {
      this.drawTagBox(ctx, c.centerX, 42, sp.statusBanner, '#1c1917', '#fef3c7');
    }
  }

  private drawSportsPlayer(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    characterId: CharacterId,
    facingCourt: 'up' | 'down',
    swingTimer: number,
    label: string,
    tagColor: string,
    timeSec: number,
  ) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    drawDetailedCharacter(ctx, {
      x,
      y,
      facing: 'right',
      walkPhase: timeSec * 5,
      isMoving: false,
      variant: characterId,
      scale: 1.08,
    });

    // Racket Swing Visual
    const swingAngle =
      swingTimer > 0
        ? Math.sin((swingTimer / 0.24) * Math.PI) * (facingCourt === 'up' ? -1.4 : 1.4)
        : 0.2;
    ctx.save();
    ctx.translate(x + 12, y - 4);
    ctx.rotate(swingAngle);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -23, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    this.drawTagBox(ctx, x, y + 30, label, tagColor, '#ffffff');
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
      // Glossy shaded car body
      const carGrad = ctx.createLinearGradient(-40, -12, 40, 14);
      carGrad.addColorStop(0, color);
      carGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = carGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -40, -10, 80, 22, 7);
      ctx.fill();
      ctx.stroke();

      // Glossy hood reflection
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      drawRoundedRect(ctx, -35, -7, 26, 4, 2);
      ctx.fill();

      // Cabin roof & glass windshield
      const roofGrad = ctx.createLinearGradient(-24, -22, 22, -7);
      roofGrad.addColorStop(0, '#f8fafc');
      roofGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = roofGrad;
      drawRoundedRect(ctx, -24, -22, 46, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -20, -19, 17, 10, 2);
      ctx.fill();
      drawRoundedRect(ctx, 2, -19, 16, 10, 2);
      ctx.fill();
      // Windshield glare
      ctx.fillStyle = 'rgba(186,230,253,0.35)';
      ctx.fillRect(-18, -18, 6, 8);
      ctx.fillRect(4, -18, 5, 8);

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
    // Dual-layer soft contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 17.5, 11.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.id === 'p1' ? '#fbbf24' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 17, 15, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const isMasak = gameRoom === 'rumah_masak';
    const isSurvival = gameRoom === 'survival';

    drawDetailedCharacter(ctx, {
      x,
      y,
      facing: p.facing,
      walkPhase: p.walkPhase,
      isMoving: p.isMoving,
      variant: p.characterId,
      scale: 1.12,
      carryingBooks: p.carriedBooks.map((b) => ({color: SHELF_MAP[b.genre]?.color ?? '#16a34a'})),
      asChef: isMasak,
      asExplorer: isSurvival,
      dishes: isMasak,
    });

    const tagBg =
      p.id === 'p1' ? (isSurvival ? '#2d5a27' : isMasak ? '#7c2d12' : '#1e3a2f') : '#1e3a5f';
    const tagText = `${p.id.toUpperCase()} · ${p.name}`;
    this.drawTagBox(ctx, x, y + 31, tagText, tagBg, '#fef3c7');

    // Survival Health Bar above character
    if (isSurvival) {
      const hpPct = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
      ctx.fillStyle = '#1c1917';
      drawRoundedRect(ctx, x - 20, y - 34, 40, 6, 3);
      ctx.fill();
      ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
      drawRoundedRect(ctx, x - 18.5, y - 32.5, Math.max(3, Math.round(37 * hpPct)), 3, 1.5);
      ctx.fill();
    }

    if (p.activeTask && p.activeTask.elapsed > 0) {
      const pct = Math.min(1, p.activeTask.elapsed / p.activeTask.duration);
      const pw = 56;
      const px = Math.round(x - pw / 2);
      const py = Math.round(y - 46);
      ctx.fillStyle = '#1c1917';
      drawRoundedRect(ctx, px, py, pw, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      drawRoundedRect(ctx, px + 2, py + 2, Math.max(4, Math.round((pw - 4) * pct)), 4, 2);
      ctx.fill();
    }

    if (p.speechBubble) {
      const bob = Math.sin(timeSec * 5) * 1.5;
      this.drawTagBox(ctx, x, y - 55 + bob, p.speechBubble, '#1e3a2f', '#ffffff');
    }
  }

  // ---- SURVIVAL HD CO-OP RADAR MINIMAP & PARTNER BEACON ----

  private renderSurvivalMinimapAndMarkers(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    mySlot: PlayerSlotId,
    timeSec: number,
    vw: number,
    vh: number,
    effectiveZoom: number,
  ) {
    const surv = snapshot.survival;
    if (!surv) return;

    const focusPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
    if (!focusPlayer) return;

    const uiScale = clamp(Math.min(vw, vh) / 620, 0.8, 1.9);

    // 1. Off-screen Co-op Partner Directional Edge Beacon
    for (const p of snapshot.players) {
      if (p.id === mySlot) continue;
      const sx = vw / 2 + (p.x - this.camera.x) * effectiveZoom;
      const sy = vh / 2 + (p.y - this.camera.y) * effectiveZoom;
      const pad = 42 * uiScale;
      if (sx >= pad && sx <= vw - pad && sy >= pad && sy <= vh - pad) continue;

      const angle = Math.atan2(sy - vh / 2, sx - vw / 2);
      const bx = clamp(sx, pad, vw - pad);
      const by = clamp(sy, pad, vh - pad);
      const distM = Math.max(1, Math.round(Math.hypot(p.x - focusPlayer.x, p.y - focusPlayer.y) / 14));
      const label = `${p.name.split(' ')[0]} · ${distM}m`;

      ctx.save();
      ctx.translate(bx, by);
      const badgeColor = p.id === 'p1' ? '#d97706' : '#0284c7';

      ctx.font = `bold ${Math.round(10.5 * uiScale)}px "Plus Jakarta Sans", sans-serif`;
      const tw = ctx.measureText(label).width;
      const bw = tw + 22 * uiScale;
      const bh = 22 * uiScale;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 8 * uiScale);
      ctx.fill();
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 2 * uiScale;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0.5 * uiScale);

      // Directional arrow tip pointing outside viewport
      const ax = Math.cos(angle) * (bw / 2 + 6 * uiScale);
      const ay = Math.sin(angle) * (bh / 2 + 6 * uiScale);
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.moveTo(6 * uiScale, 0);
      ctx.lineTo(-4 * uiScale, -5 * uiScale);
      ctx.lineTo(-4 * uiScale, 5 * uiScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Top-Right HD Survival Co-op Radar / Minimap
    const mapSize = Math.round(138 * uiScale);
    const padX = Math.round(12 * uiScale);
    const padY = Math.round(12 * uiScale);
    const mx = vw - mapSize - padX;
    const my = padY;
    const centerX = mx + mapSize / 2;
    const centerY = my + mapSize / 2;
    const radarRange = 1500;
    const mapScale = (mapSize * 0.45) / radarRange;

    ctx.save();

    // Backdrop card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    drawRoundedRect(ctx, mx, my, mapSize, mapSize + 20 * uiScale, 12 * uiScale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
    ctx.lineWidth = 1.5 * uiScale;
    ctx.stroke();

    // Header
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    drawRoundedRect(ctx, mx + 2 * uiScale, my + 2 * uiScale, mapSize - 4 * uiScale, 18 * uiScale, 10 * uiScale);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = `bold ${Math.round(9 * uiScale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PETA SURVIVAL', mx + 8 * uiScale, my + 11 * uiScale);

    // Clip to radar viewport
    const viewY = my + 20 * uiScale;
    const viewCenterY = viewY + mapSize / 2;
    ctx.save();
    drawRoundedRect(ctx, mx + 3 * uiScale, viewY, mapSize - 6 * uiScale, mapSize - 3 * uiScale, 9 * uiScale);
    ctx.clip();

    ctx.fillStyle = 'rgba(22, 46, 26, 0.85)';
    ctx.fillRect(mx, viewY, mapSize, mapSize);

    // Highway grid lines on radar
    const minCx = Math.floor((focusPlayer.x - radarRange) / SURVIVAL_CHUNK_SIZE);
    const maxCx = Math.ceil((focusPlayer.x + radarRange) / SURVIVAL_CHUNK_SIZE);
    const minCy = Math.floor((focusPlayer.y - radarRange) / SURVIVAL_CHUNK_SIZE);
    const maxCy = Math.ceil((focusPlayer.y + radarRange) / SURVIVAL_CHUNK_SIZE);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = Math.max(1.5, 2.5 * uiScale);
    for (let cx = minCx; cx <= maxCx; cx++) {
      if (Math.abs(cx) % 4 !== 0) continue;
      const roadX = (cx + 0.5) * SURVIVAL_CHUNK_SIZE;
      const rx = centerX + (roadX - focusPlayer.x) * mapScale;
      ctx.beginPath();
      ctx.moveTo(rx, viewY);
      ctx.lineTo(rx, viewY + mapSize);
      ctx.stroke();
    }
    for (let cy = minCy; cy <= maxCy; cy++) {
      if (Math.abs(cy) % 4 !== 0) continue;
      const roadY = (cy + 0.5) * SURVIVAL_CHUNK_SIZE;
      const ry = viewCenterY + (roadY - focusPlayer.y) * mapScale;
      ctx.beginPath();
      ctx.moveTo(mx, ry);
      ctx.lineTo(mx + mapSize, ry);
      ctx.stroke();
    }

    // Concentric radar rings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (const frac of [0.45, 0.9]) {
      ctx.beginPath();
      ctx.arc(centerX, viewCenterY, mapSize * 0.45 * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Loot nodes, Shelter, Stove
    for (const node of surv.nodes) {
      const dx = (node.x - focusPlayer.x) * mapScale;
      const dy = (node.y - focusPlayer.y) * mapScale;
      if (Math.abs(dx) > mapSize * 0.52 || Math.abs(dy) > mapSize * 0.52) continue;
      if (node.kind === 'shelter') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(centerX + dx - 3.5 * uiScale, viewCenterY + dy - 3.5 * uiScale, 7 * uiScale, 7 * uiScale);
      } else if (node.kind === 'stove') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(centerX + dx, viewCenterY + dy, 3.2 * uiScale, 0, Math.PI * 2);
        ctx.fill();
      } else if (node.cooldown <= 0) {
        ctx.fillStyle = node.kind === 'fridge' ? '#38bdf8' : node.kind === 'crate' ? '#fbbf24' : '#86efac';
        ctx.beginPath();
        ctx.arc(centerX + dx, viewCenterY + dy, 2 * uiScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Survival Car Marker
    {
      const cdx = (surv.car.x - focusPlayer.x) * mapScale;
      const cdy = (surv.car.y - focusPlayer.y) * mapScale;
      const maxR = mapSize * 0.44;
      const cdist = Math.hypot(cdx, cdy);
      const clampedScale = cdist > maxR ? maxR / cdist : 1;
      const cx = centerX + cdx * clampedScale;
      const cy = viewCenterY + cdy * clampedScale;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, cx - 3.5 * uiScale, cy - 2.5 * uiScale, 7 * uiScale, 5 * uiScale, 1.5);
      ctx.fill();
      ctx.stroke();
    }

    // Zombie blips
    ctx.fillStyle = '#ef4444';
    for (const z of surv.zombies) {
      const zdx = (z.x - focusPlayer.x) * mapScale;
      const zdy = (z.y - focusPlayer.y) * mapScale;
      if (Math.hypot(zdx, zdy) > mapSize * 0.48) continue;
      ctx.beginPath();
      ctx.arc(centerX + zdx, viewCenterY + zdy, 2.3 * uiScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Both Players (P1 & P2) with clamping if partner is far away!
    const pulse = 1 + Math.sin(timeSec * 5) * 0.25;
    for (const p of snapshot.players) {
      const pdx = (p.x - focusPlayer.x) * mapScale;
      const pdy = (p.y - focusPlayer.y) * mapScale;
      const maxR = mapSize * 0.43;
      const pdist = Math.hypot(pdx, pdy);
      const isClamped = pdist > maxR;
      const scaleOut = isClamped ? maxR / pdist : 1;
      const px = centerX + pdx * scaleOut;
      const py = viewCenterY + pdy * scaleOut;
      const dotColor = p.id === 'p1' ? '#fbbf24' : '#38bdf8';

      // Outer pulse ring
      ctx.strokeStyle = dotColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5 * uiScale;
      ctx.beginPath();
      ctx.arc(px, py, 6.2 * pulse * uiScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Player dot
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(px, py, 3.8 * uiScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2 * uiScale;
      ctx.stroke();

      // Label ("P1" / "P2")
      ctx.font = `bold ${Math.round(8.5 * uiScale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(p.id.toUpperCase(), px, py - 8 * uiScale);
    }

    ctx.restore();

    // Co-op Distance Readout in top-right of radar header
    if (snapshot.players.length > 1) {
      const p1 = snapshot.players[0];
      const p2 = snapshot.players[1];
      const dMeters = Math.round(Math.hypot(p1.x - p2.x, p1.y - p2.y) / 14);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `bold ${Math.round(8.5 * uiScale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${dMeters}m`, mx + mapSize - 7 * uiScale, my + 11 * uiScale);
    }

    ctx.restore();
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
