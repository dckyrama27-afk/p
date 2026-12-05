import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ENTRANCE_POS,
  getStationsForRoom,
  LONG_ROAD_VEHICLES,
  MASAK_ENTRANCE_POS,
  OUTDOOR_HEIGHT,
  OUTDOOR_ROAD_WAYPOINTS,
  OUTDOOR_TENT_POS,
  OUTDOOR_TREES,
  OUTDOOR_WIDTH,
  READING_TABLES,
  SHELF_MAP,
  WEAPON_CATALOG,
} from './constants.ts';
import type {
  CharacterId,
  Customer,
  GameRoomId,
  GameSnapshot,
  GenreId,
  LibrarianState,
  LongRoadState,
  MessPile,
  OutdoorCampState,
  OutdoorCarState,
  OutdoorNode,
  OutdoorWildlife,
  OutdoorZombie,
  PlayerSlotId,
  ShelfDef,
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
  | {kind: 'outdoorNode'; id: string}
  | {kind: 'floor'; x: number; y: number};

export function hitTestBoard(x: number, y: number, snapshot: GameSnapshot): HitTarget {
  if (snapshot.gameRoom === 'long_road') {
    return {kind: 'floor', x, y};
  }

  if (snapshot.gameRoom === 'outdoor' && snapshot.outdoor) {
    for (let i = snapshot.outdoor.zombies.length - 1; i >= 0; i--) {
      const z = snapshot.outdoor.zombies[i];
      if (Math.hypot(x - z.x, y - (z.y - 8)) <= 36) {
        return {kind: 'visitor', id: z.id};
      }
    }
    const car = snapshot.outdoor.car;
    if (Math.hypot(x - car.x, y - car.y) <= 52) {
      return {kind: 'visitor', id: 'outdoor-car'};
    }
    for (let i = snapshot.outdoor.wildlife.length - 1; i >= 0; i--) {
      const w = snapshot.outdoor.wildlife[i];
      if (w.state === 'ROAMING' && Math.hypot(x - w.x, y - (w.y - 6)) <= 36) {
        return {kind: 'visitor', id: w.id};
      }
    }
    for (let i = snapshot.outdoor.nodes.length - 1; i >= 0; i--) {
      const n = snapshot.outdoor.nodes[i];
      const rad = n.kind === 'tent_base' ? 58 : 48;
      if (Math.hypot(x - n.x, y - n.y) <= rad) {
        return {kind: 'outdoorNode', id: n.id};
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
  private outdoorBgCanvas: HTMLCanvasElement;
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

    this.outdoorBgCanvas = document.createElement('canvas');
    this.outdoorBgCanvas.width = OUTDOOR_WIDTH;
    this.outdoorBgCanvas.height = OUTDOOR_HEIGHT;
    this.prerenderOutdoorBackground();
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

  private prerenderOutdoorBackground() {
    const ctx = this.outdoorBgCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;

    // 1. Lush Painterly Meadow Grass Base Gradient (2600x1600)
    const grassGrad = ctx.createRadialGradient(1250, 780, 180, 1250, 780, 1650);
    grassGrad.addColorStop(0, '#69994e');
    grassGrad.addColorStop(0.55, '#4b7a39');
    grassGrad.addColorStop(1, '#2c4f24');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, 0, OUTDOOR_WIDTH, OUTDOOR_HEIGHT);

    // 2. Organic Dappled Meadow Patches, Ferns & Forest Glades
    const patches = [
      {x: 1180, y: 740, rx: 320, ry: 220, col: 'rgba(163, 198, 108, 0.25)'},
      {x: 1620, y: 540, rx: 280, ry: 180, col: 'rgba(145, 184, 92, 0.22)'},
      {x: 840, y: 390, rx: 240, ry: 160, col: 'rgba(58, 99, 44, 0.24)'},
      {x: 1920, y: 980, rx: 320, ry: 220, col: 'rgba(130, 175, 86, 0.2)'},
      {x: 860, y: 1220, rx: 240, ry: 170, col: 'rgba(155, 190, 98, 0.22)'},
      {x: 2050, y: 360, rx: 260, ry: 180, col: 'rgba(50, 88, 38, 0.28)'},
    ];
    for (const p of patches) {
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dense grass tufts, boulders & wildflowers scattered across 2600x1600
    for (let i = 0; i < 420; i++) {
      const gx = ((i * 229 + 47) % (OUTDOOR_WIDTH - 100)) + 50;
      const gy = ((i * 313 + 83) % (OUTDOOR_HEIGHT - 100)) + 50;
      if (gx < 510 && gy > 520 && gy < 1340) continue;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(38, 70, 30, 0.45)' : 'rgba(182, 214, 120, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 6);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 5);
      ctx.stroke();

      if (i % 5 === 0) {
        ctx.fillStyle = i % 10 === 0 ? '#fef08a' : i % 15 === 0 ? '#fbcfe8' : '#ffffff';
        ctx.beginPath();
        ctx.arc(gx + 6, gy - 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (i % 19 === 0) {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.48)';
        ctx.beginPath();
        ctx.ellipse(gx - 10, gy + 4, 8, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Scenic Loop Gravel/Asphalt Road for Exploration Car!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traceRoad = () => {
      ctx.beginPath();
      OUTDOOR_ROAD_WAYPOINTS.forEach(([rx, ry], idx) => {
        if (idx === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      });
    };
    ctx.strokeStyle = 'rgba(87, 68, 44, 0.45)';
    ctx.lineWidth = 88;
    traceRoad();
    ctx.stroke();

    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 70;
    traceRoad();
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 58;
    traceRoad();
    ctx.stroke();

    ctx.setLineDash([22, 18]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    traceRoad();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 4. Soft Winding Camp Footpaths
    const drawTrail = (pts: Array<[number, number]>, width: number) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(120, 86, 52, 0.36)';
      ctx.lineWidth = width + 12;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      ctx.strokeStyle = '#c8a97e';
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    };

    drawTrail([[1225, 725], [960, 810], [660, 880], [475, 880]], 34); // To Pier
    drawTrail([[1225, 725], [1090, 635]], 34); // To Base Tenda
    drawTrail([[1225, 725], [1395, 680], [1580, 480], [1840, 390]], 26); // To Woods & Iron

    // 5. Central Camp Base Gravel & Lantern Clearing
    const campGrad = ctx.createRadialGradient(1195, 710, 40, 1195, 710, 295);
    campGrad.addColorStop(0, '#c8a87e');
    campGrad.addColorStop(0.7, '#b28f64');
    campGrad.addColorStop(1, 'rgba(148, 122, 82, 0)');
    ctx.fillStyle = campGrad;
    ctx.beginPath();
    ctx.ellipse(1195, 710, 325, 225, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6. Expanded Western Forest Lake + Sandy Pebble Shore
    ctx.save();
    ctx.fillStyle = '#d6bf96';
    ctx.beginPath();
    ctx.moveTo(0, 515);
    ctx.bezierCurveTo(280, 495, 488, 560, 502, 745);
    ctx.bezierCurveTo(512, 880, 498, 1120, 512, 1275);
    ctx.bezierCurveTo(502, 1365, 310, 1410, 0, 1420);
    ctx.closePath();
    ctx.fill();

    const waterGrad = ctx.createRadialGradient(230, 920, 45, 240, 920, 460);
    waterGrad.addColorStop(0, '#1d6b7d');
    waterGrad.addColorStop(0.65, '#19566b');
    waterGrad.addColorStop(1, '#103749');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(0, 534);
    ctx.bezierCurveTo(265, 518, 468, 578, 478, 750);
    ctx.bezierCurveTo(486, 885, 474, 1110, 486, 1260);
    ctx.bezierCurveTo(476, 1345, 290, 1385, 0, 1392);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(218, 245, 250, 0.42)';
    ctx.lineWidth = 4;
    ctx.stroke();

    for (const [rx, ry] of [
      [482, 665],
      [488, 790],
      [490, 1020],
      [496, 1165],
    ]) {
      ctx.fillStyle = '#4d7c3f';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(rx + k * 4, ry + 8);
        ctx.quadraticCurveTo(rx + k * 6, ry - 8, rx + k * 5, ry - 16);
        ctx.lineTo(rx + k * 4 + 2, ry + 8);
        ctx.fill();
      }
    }
    ctx.restore();

    // 7. Detailed 3D Wooden Fishing Pier (x: 345..520, y: 848..906)
    ctx.fillStyle = 'rgba(10, 28, 38, 0.35)';
    drawRoundedRect(ctx, 348, 856, 174, 56, 5);
    ctx.fill();

    const pierWood = ctx.createLinearGradient(345, 848, 345, 906);
    pierWood.addColorStop(0, '#a66e46');
    pierWood.addColorStop(1, '#734729');
    ctx.fillStyle = pierWood;
    drawRoundedRect(ctx, 345, 848, 174, 56, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 30, 14, 0.45)';
    ctx.lineWidth = 1.4;
    for (let px = 358; px < 514; px += 14) {
      ctx.beginPath();
      ctx.moveTo(px, 849);
      ctx.lineTo(px, 903);
      ctx.stroke();
    }
    for (const [mx, my] of [
      [352, 850],
      [352, 898],
      [432, 850],
      [432, 898],
      [508, 850],
      [508, 898],
    ]) {
      ctx.fillStyle = '#4b2a14';
      ctx.beginPath();
      ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b77f54';
      ctx.beginPath();
      ctx.arc(mx - 1, my - 1.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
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

    // Dedicated Most Wanted Exterior Chase POV for Long Road
    if (snapshot.gameRoom === 'long_road' && snapshot.longRoad) {
      this.renderLongRoadChase(ctx, snapshot, timeSec, dt, highEffects);
      return;
    }

    const isOutdoor = snapshot.gameRoom === 'outdoor';
    const isMasak = snapshot.gameRoom === 'rumah_masak';
    const worldW = isOutdoor ? OUTDOOR_WIDTH : BOARD_WIDTH;
    const worldH = isOutdoor ? OUTDOOR_HEIGHT : BOARD_HEIGHT;

    const vw = ctx.canvas.width || BOARD_WIDTH;
    const vh = ctx.canvas.height || BOARD_HEIGHT;
    const coverScale = Math.max(vw / BOARD_WIDTH, vh / BOARD_HEIGHT);
    const isWideMobile = vw / vh > BOARD_WIDTH / BOARD_HEIGHT + 0.12;

    // 1. Update Living 2.5D Camera POV (keeps crisp close-up zoom while panning Open World)
    const focusPlayer = snapshot.players.find((p) => p.id === mySlot) ?? snapshot.players[0];
    const targetZoom = isOutdoor
      ? focusPlayer?.drivingCar
        ? 0.84
        : snapshot.mode === 'local_coop'
          ? 0.92
          : isWideMobile
            ? 0.96
            : 1.02
      : snapshot.mode === 'local_coop'
        ? 1.03
        : isWideMobile
          ? 1.02
          : 1.13;

    const camLerp = Math.min(1, dt * 5.2);
    this.camera.zoom += (targetZoom - this.camera.zoom) * camLerp;

    const effectiveZoom = coverScale * this.camera.zoom;
    const halfViewW = vw / (2 * effectiveZoom);
    const halfViewH = vh / (2 * effectiveZoom);

    let targetCamX = worldW / 2;
    let targetCamY = worldH / 2;
    if (focusPlayer) {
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
    ctx.fillStyle = isOutdoor ? '#213a1c' : '#2a1911';
    ctx.fillRect(0, 0, vw, vh);

    // Apply Camera POV Transform
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(effectiveZoom, effectiveZoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    if (isOutdoor && snapshot.outdoor) {
      this.renderOutdoorWorld(ctx, snapshot, timeSec, dt, highEffects);
    } else {
      // 2. Blit Pre-rendered 3D-shaded Indoor Background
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

  private renderOutdoorWorld(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    dt: number,
    highEffects: boolean,
  ) {
    const outdoor = snapshot.outdoor!;
    const camp = outdoor.camp;

    // 1. Pre-rendered Meadow, Loop Road, Trails & Lake Shore
    ctx.drawImage(this.outdoorBgCanvas, 0, 0);

    // 2. Animated Lake Ripples, Water Caustics & Swimming Fish Shadows
    for (let i = 0; i < 8; i++) {
      const rx = 120 + ((i * 77) % 300);
      const ry = 630 + ((i * 93) % 580);
      const pulse = (timeSec * 0.65 + i * 0.35) % 1;
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.32 * (1 - pulse)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 10 + pulse * 24, 4 + pulse * 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      const fx = 160 + ((i * 55 + timeSec * 18) % 230);
      const fy = 660 + i * 74 + Math.sin(timeSec * 2 + i) * 7;
      ctx.fillStyle = 'rgba(12, 42, 58, 0.48)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 9, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bamboo Dock Extension when upgraded via Bushcraft
    if (camp.dockUpgraded) {
      ctx.fillStyle = 'rgba(10, 28, 38, 0.32)';
      drawRoundedRect(ctx, 285, 858, 70, 50, 4);
      ctx.fill();
      ctx.fillStyle = '#ca9a4e';
      drawRoundedRect(ctx, 285, 851, 70, 50, 4);
      ctx.fill();
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.2;
      for (let bx = 295; bx < 350; bx += 11) {
        ctx.beginPath();
        ctx.moveTo(bx, 852);
        ctx.lineTo(bx, 900);
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(352, 840, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Depth-sorted Trees, Tent Base, Nodes, Exploration Car, Wildlife, Zombies & Explorers
    type DrawEntity = {y: number; draw: () => void};
    const drawList: DrawEntity[] = [];

    for (const tree of OUTDOOR_TREES) {
      drawList.push({
        y: tree.y,
        draw: () => this.drawOutdoorTree(ctx, tree.x, tree.y, tree.scale, tree.kind, timeSec),
      });
    }

    if (camp.lanternsLit) {
      for (const [lx, ly] of [
        [1020, 680],
        [1360, 630],
        [1010, 815],
        [1350, 820],
      ]) {
        drawList.push({
          y: ly,
          draw: () => this.drawCampLanternPost(ctx, lx, ly, timeSec),
        });
      }
    }

    for (const node of outdoor.nodes) {
      drawList.push({
        y: node.y,
        draw: () => this.drawOutdoorNode(ctx, node, camp, timeSec),
      });
    }

    // Exploration Car
    const carPos = this.smoothPos('outdoor-car', outdoor.car.x, outdoor.car.y, dt);
    drawList.push({
      y: carPos.y + 4,
      draw: () =>
        this.drawOutdoorCar(
          ctx,
          outdoor.car,
          carPos.x,
          carPos.y,
          snapshot.dayProgress,
          snapshot.players,
        ),
    });

    for (const wild of outdoor.wildlife) {
      if (wild.state !== 'ROAMING') continue;
      const pos = this.smoothPos(wild.id, wild.x, wild.y, dt);
      drawList.push({
        y: pos.y,
        draw: () => this.drawOutdoorWildlife(ctx, wild, pos.x, pos.y, timeSec),
      });
    }

    for (const z of outdoor.zombies) {
      const pos = this.smoothPos(z.id, z.x, z.y, dt);
      drawList.push({
        y: pos.y + 1,
        draw: () => this.drawOutdoorZombie(ctx, z, pos.x, pos.y, timeSec),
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

    // 4. Outdoor Day/Night Lighting + Campfire Warmth + Weather Overlay (Rain/Fog/Storm Lightning)
    this.drawOutdoorDayNightLighting(ctx, snapshot, camp, timeSec, highEffects);
    this.drawOutdoorWeatherOverlay(
      ctx,
      outdoor.weather,
      outdoor.weatherIntensity,
      outdoor.lightningFlash,
      timeSec,
    );
  }

  private drawOutdoorTree(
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

    // Soft dappled ground shadow
    ctx.fillStyle = 'rgba(18, 36, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(8, 6, 36, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Textured bark trunk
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

  private drawOutdoorTent(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dayProgress: number,
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Tent ground shadow
    ctx.fillStyle = 'rgba(20, 30, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(6, 12, 52, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Olive & cream 3D canvas A-frame tent
    ctx.fillStyle = '#3f5732';
    ctx.beginPath();
    ctx.moveTo(-42, 8);
    ctx.lineTo(-10, -44);
    ctx.lineTo(36, -42);
    ctx.lineTo(46, 6);
    ctx.closePath();
    ctx.fill();

    const frontGrad = ctx.createLinearGradient(-42, -44, 16, 12);
    frontGrad.addColorStop(0, '#c8b68e');
    frontGrad.addColorStop(1, '#8c7a56');
    ctx.fillStyle = frontGrad;
    ctx.strokeStyle = '#2b2116';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-42, 8);
    ctx.lineTo(-10, -44);
    ctx.lineTo(18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Interior tent doorway (warm lantern glow at dusk/night)
    ctx.fillStyle = dayProgress >= 0.52 ? '#f59e0b' : '#261c12';
    ctx.beginPath();
    ctx.moveTo(-24, 9);
    ctx.lineTo(-10, -24);
    ctx.lineTo(4, 10);
    ctx.closePath();
    ctx.fill();

    this.drawTagBox(ctx, 2, -56, 'Tenda Liburan', '#3f6212', '#fef3c7');
    ctx.restore();
  }

  private drawCampLanternPost(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    timeSec: number,
  ) {
    ctx.fillStyle = '#452613';
    drawRoundedRect(ctx, x - 3, y - 34, 6, 36, 2);
    ctx.fill();
    ctx.fillRect(x - 2, y - 34, 12, 4);
    const sway = Math.sin(timeSec * 3 + x) * 1.2;
    ctx.fillStyle = '#fef08a';
    drawRoundedRect(ctx, x + 5 + sway, y - 30, 8, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  private drawOutdoorNode(
    ctx: CanvasRenderingContext2D,
    node: OutdoorNode,
    camp: OutdoorCampState,
    timeSec: number,
  ) {
    const dim = node.cooldown > 0;
    ctx.save();
    ctx.translate(node.x, node.y);
    if (dim) ctx.globalAlpha = 0.45;

    if (node.kind === 'tent_base') {
      // Enterable Tent Base with HP Bar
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

      // Warm entrance doorway
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-27, 11);
      ctx.lineTo(-12, -26);
      ctx.lineTo(5, 12);
      ctx.closePath();
      ctx.fill();

      // Base HP bar
      const pct = Math.max(0, Math.min(1, camp.baseHp / Math.max(1, camp.baseMaxHp)));
      ctx.fillStyle = '#1c1917';
      drawRoundedRect(ctx, -38, -72, 76, 8, 4);
      ctx.fill();
      ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
      drawRoundedRect(ctx, -36, -70, Math.max(4, Math.round(72 * pct)), 4, 2);
      ctx.fill();

      this.drawTagBox(ctx, 2, 30, 'Base Tenda · Masuk', '#365314', '#fef3c7');
    } else if (node.kind === 'campfire') {
      // Ash pit & stone ring (more stones at Lv.2)
      ctx.fillStyle = 'rgba(20, 14, 10, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      const stoneCount = camp.campfireLevel >= 2 ? 12 : 8;
      for (let i = 0; i < stoneCount; i++) {
        const ang = (Math.PI * 2 * i) / stoneCount;
        ctx.fillStyle = i % 2 === 0 ? '#78716c' : '#57534e';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 24, Math.sin(ang) * 11 + 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(-14, -1, 28, 6);
      ctx.fillRect(-4, -6, 8, 16);

      const fl = Math.sin(timeSec * 14) * 3;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-12, 2);
      ctx.quadraticCurveTo(-8, -22 - fl, 0, -28 - fl);
      ctx.quadraticCurveTo(10, -20 + fl, 12, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.quadraticCurveTo(-2, -14 + fl * 0.5, 0, -18 - fl * 0.5);
      ctx.quadraticCurveTo(5, -12, 6, 2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#3f2312';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, 6);
      ctx.lineTo(0, -34);
      ctx.lineTo(22, 6);
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -14, 9, 0, Math.PI);
      ctx.fill();

      this.drawTagBox(
        ctx,
        0,
        28,
        camp.campfireLevel >= 2 ? 'Api Unggun Lv.2 · Masak' : 'Api Unggun · Masak',
        '#9a3412',
        '#fef3c7',
      );
    } else if (node.kind === 'bushcraft_bench') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      drawRoundedRect(ctx, -30, -6, 64, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      drawRoundedRect(ctx, -32, -12, 64, 32, 6);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      drawRoundedRect(ctx, -30, -16, 60, 24, 5);
      ctx.fill();
      // 3x3 Minecraft crafting grid top graphic!
      ctx.fillStyle = '#fef3c7';
      drawRoundedRect(ctx, -20, -12, 20, 16, 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.8;
      for (let g = 1; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(-20 + (20 * g) / 3, -12);
        ctx.lineTo(-20 + (20 * g) / 3, 4);
        ctx.moveTo(-20, -12 + (16 * g) / 3);
        ctx.lineTo(0, -12 + (16 * g) / 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(8, -10, 12, 6);
      this.drawTagBox(ctx, 0, 28, 'Meja Craft 3x3', '#78350f', '#ffffff');
    } else if (node.kind === 'picnic_table') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      drawRoundedRect(ctx, -34, -8, 72, 36, 7);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      drawRoundedRect(ctx, -36, -14, 72, 34, 7);
      ctx.fill();
      ctx.fillStyle = '#fef2f2';
      drawRoundedRect(ctx, -24, -12, 48, 28, 4);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-16, -10, 10, 24);
      ctx.fillRect(6, -10, 10, 24);
      this.drawTagBox(ctx, 0, 30, 'Meja Piknik · Sajikan', '#047857', '#ffffff');
    } else if (node.kind === 'fishing_spot') {
      const pulse = 1 + Math.sin(timeSec * 3.5 + node.x) * 0.14;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 16 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-6, Math.sin(timeSec * 4) * 2 - 2, 4.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, Math.sin(timeSec * 4) * 2 - 2, 4.5, 0, Math.PI);
      ctx.fill();
      this.drawTagBox(ctx, 0, 24, `${node.label} · Pancing`, '#0369a1', '#ffffff');
    } else if (node.kind === 'forage_wood') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [lx, ly] of [
        [-8, 2],
        [4, 2],
        [-2, -6],
      ]) {
        ctx.fillStyle = '#7c4724';
        drawRoundedRect(ctx, lx - 10, ly - 4, 20, 8, 3);
        ctx.fill();
        ctx.fillStyle = '#d9b99b';
        ctx.beginPath();
        ctx.arc(lx + 9, ly, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawTagBox(ctx, 0, 23, dim ? 'Tumbuh...' : node.label, '#5c3317', '#fef3c7');
    } else if (node.kind === 'forage_stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(-6, 1, 13, 9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(7, -2, 10, 7.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      this.drawTagBox(ctx, 0, 23, dim ? 'Tumbuh...' : node.label, '#475569', '#ffffff');
    } else if (node.kind === 'forage_iron') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -14, -7, 16, 13, 3);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      drawRoundedRect(ctx, -2, -10, 16, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-10, -4, 5, 4);
      ctx.fillRect(4, -7, 6, 4);
      this.drawTagBox(ctx, 0, 23, dim ? 'Pulih...' : node.label, '#1e293b', '#fde047');
    } else if (node.kind === 'forage_herb') {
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
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-5, -4, 2.5, 0, Math.PI * 2);
      ctx.arc(6, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      this.drawTagBox(ctx, 0, 23, dim ? 'Tumbuh...' : node.label, '#166534', '#fef3c7');
    }

    ctx.restore();
  }

  private drawOutdoorCar(
    ctx: CanvasRenderingContext2D,
    car: OutdoorCarState,
    x: number,
    y: number,
    dayProgress: number,
    players: LibrarianState[],
  ) {
    ctx.save();
    ctx.translate(x, y);

    ctx.save();
    ctx.rotate(car.angle);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    drawRoundedRect(ctx, -38, -19, 80, 42, 10);
    ctx.fill();

    // Headlight cones at dusk/night or when driven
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

    // 4 Rugged off-road tires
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

    // SUV / Jeep Body
    const bodyGrad = ctx.createLinearGradient(-36, -18, 36, 18);
    bodyGrad.addColorStop(0, '#f59e0b');
    bodyGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#1c120d';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -36, -18, 72, 36, 8);
    ctx.fill();
    ctx.stroke();

    // Windshield & Roof
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, -20, -14, 34, 28, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    drawRoundedRect(ctx, 4, -12, 9, 24, 2);
    ctx.fill();

    // Spare tire on rear
    ctx.fillStyle = '#18181b';
    drawRoundedRect(ctx, -40, -9, 5, 18, 2);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(34, -14, 3, 7);
    ctx.fillRect(34, 7, 3, 7);
    ctx.restore();

    const driver = car.driverId ? players.find((p) => p.id === car.driverId) : null;
    this.drawTagBox(
      ctx,
      0,
      -34,
      driver ? `${driver.name.split(' ')[0]} · Mobil Jelajah` : 'Mobil Jelajah · Naik',
      driver ? '#b45309' : '#1e3a2f',
      '#fef3c7',
    );
    ctx.restore();
  }

  private drawOutdoorZombie(
    ctx: CanvasRenderingContext2D,
    z: OutdoorZombie,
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

    // Legs
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, -6, 2, 5, 11 + walk * 2.5, 2);
    ctx.fill();
    drawRoundedRect(ctx, 2, 2, 5, 11 - walk * 2.5, 2);
    ctx.fill();

    // Tattered Coat/Torso
    ctx.fillStyle = z.hitFlash > 0 ? '#fecaca' : z.kind === 'brute' ? '#3f3f46' : '#365314';
    ctx.strokeStyle = '#090d07';
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -9, -10, 18, 15, 4);
    ctx.fill();
    ctx.stroke();

    // Outstretched zombie arms
    ctx.fillStyle = z.hitFlash > 0 ? '#fecaca' : '#65a30d';
    drawRoundedRect(ctx, 6, -8 + walk * 1.5, 12, 4.5, 2);
    ctx.fill();
    ctx.stroke();

    // Zombie Head
    ctx.fillStyle = z.hitFlash > 0 ? '#fef2f2' : z.kind === 'runner' ? '#84cc16' : '#4d7c0f';
    ctx.beginPath();
    ctx.arc(0, -18, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing red/amber undead eyes
    ctx.fillStyle = z.kind === 'runner' ? '#ef4444' : '#fde047';
    ctx.beginPath();
    ctx.arc(3.8, -18.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // HP Bar above zombie
    const pct = Math.max(0, Math.min(1, z.hp / Math.max(1, z.maxHp)));
    ctx.fillStyle = '#1c1917';
    drawRoundedRect(ctx, -18, -35, 36, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    drawRoundedRect(ctx, -17, -34, Math.max(3, Math.round(34 * pct)), 3.5, 1.5);
    ctx.fill();

    ctx.restore();
  }

  private drawOutdoorWeatherOverlay(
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
        const py = minY + (((i * 151 + timeSec * 780) % spanH + spanH) % spanH);
        ctx.moveTo(px, py);
        ctx.lineTo(px - 8, py + 19);
      }
      ctx.stroke();
    }

    if (lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(241, 245, 249, ${lightningFlash * 0.45})`;
      ctx.fillRect(minX, minY, spanW, spanH);
    }
  }

  private drawOutdoorWildlife(
    ctx: CanvasRenderingContext2D,
    wild: OutdoorWildlife,
    x: number,
    y: number,
    timeSec: number,
  ) {
    ctx.save();
    ctx.translate(x, y);
    const dir = wild.facing === 'left' ? -1 : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 10, wild.species === 'deer' ? 16 : 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(dir, 1);
    const hop = Math.abs(Math.sin(timeSec * 6 + wild.x * 0.05)) * 2.5;
    ctx.translate(0, -hop);

    if (wild.species === 'rabbit') {
      ctx.fillStyle = '#f5f5f4';
      ctx.strokeStyle = '#44403c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Long rabbit ears
      ctx.beginPath();
      ctx.ellipse(4, -13, 2, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(7.5, -13, 2, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (wild.species === 'deer') {
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.3;
      // Legs
      ctx.fillRect(-10, 2, 3, 9);
      ctx.fillRect(6, 2, 3, 9);
      // Body & neck
      drawRoundedRect(ctx, -13, -6, 24, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(-4, -2, 1.4, 0, Math.PI * 2);
      ctx.arc(2, -1, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(11, -11, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Antlers
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(10, -16);
      ctx.lineTo(13, -24);
      ctx.moveTo(11, -20);
      ctx.lineTo(16, -21);
      ctx.stroke();
    } else {
      // Wild duck
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(7, -6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(11, -6);
      ctx.lineTo(16, -4.5);
      ctx.lineTo(11, -3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    this.drawTagBox(ctx, 0, -28, `${wild.name} · Buru`, '#14532d', '#fef3c7');
    ctx.restore();
  }

  private drawOutdoorDayNightLighting(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    camp: OutdoorCampState,
    timeSec: number,
    highEffects: boolean,
  ) {
    const p = snapshot.dayProgress;
    if (p >= 0.52 && p < 0.72) {
      const duskAlpha = ((p - 0.52) / 0.2) * 0.2;
      ctx.fillStyle = `rgba(217, 119, 6, ${duskAlpha})`;
      ctx.fillRect(0, 0, OUTDOOR_WIDTH, OUTDOOR_HEIGHT);
    } else if (p >= 0.72) {
      const nightStrength = Math.min(1, (p - 0.72) / 0.1);
      ctx.fillStyle = `rgba(10, 18, 42, ${0.42 * nightStrength})`;
      ctx.fillRect(0, 0, OUTDOOR_WIDTH, OUTDOOR_HEIGHT);
    }

    if (highEffects) {
      const fireBoost = p >= 0.72 ? 0.54 : p >= 0.52 ? 0.38 : 0.24;
      const lights = [
        {x: 1225, y: 715, r: camp.campfireLevel >= 2 ? 235 : 185, a: fireBoost},
        {x: OUTDOOR_TENT_POS.x, y: OUTDOOR_TENT_POS.y, r: 150, a: p >= 0.52 ? 0.36 : 0.16},
      ];
      if (camp.dockUpgraded) {
        lights.push({x: 352, y: 840, r: 120, a: p >= 0.52 ? 0.35 : 0.16});
      }
      if (camp.lanternsLit) {
        for (const [lx, ly] of [
          [1020, 680],
          [1360, 630],
          [1010, 815],
          [1350, 820],
        ]) {
          lights.push({x: lx, y: ly, r: 125, a: p >= 0.52 ? 0.38 : 0.18});
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        const fl = Math.sin(timeSec * 4 + l.x) * 5;
        const g = ctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r + fl);
        g.addColorStop(0, `rgba(253, 224, 110, ${l.a})`);
        g.addColorStop(0.55, `rgba(249, 115, 22, ${l.a * 0.35})`);
        g.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r + fl, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p >= 0.48) {
        for (let i = 0; i < 24; i++) {
          const fx = 640 + ((i * 173) % 1580) + Math.sin(timeSec * 1.4 + i) * 24;
          const fy = 220 + ((i * 129) % 1080) + Math.cos(timeSec * 1.2 + i * 2) * 18;
          const glow = 0.35 + 0.55 * Math.abs(Math.sin(timeSec * 2.8 + i));
          ctx.fillStyle = `rgba(254, 240, 138, ${glow})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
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
    const isOutdoor = gameRoom === 'outdoor';

    // Fishing rod & cast line while fishing in Outdoor
    if (isOutdoor && p.activeTask?.type === 'FISH') {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 4);
      ctx.lineTo(x - 36, y - 26);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 36, y - 26);
      ctx.lineTo(x - 42, y + 6);
      ctx.stroke();
    }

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
      asExplorer: isOutdoor,
      dishes: isMasak,
    });

    // Equipped Crafted Weapon Visual in Outdoor
    if (isOutdoor && p.equippedWeapon !== 'tangan') {
      const dir = p.facing === 'left' ? -1 : 1;
      const swing = p.attackAnimTimer > 0 ? Math.sin((p.attackAnimTimer / 0.24) * Math.PI) * 1.1 : 0;
      const weaponDef = WEAPON_CATALOG[p.equippedWeapon];
      ctx.save();
      ctx.translate(x + dir * 11, y - 2);
      ctx.rotate(dir * (0.25 + swing));
      if (p.equippedWeapon === 'busur_panah') {
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 12, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(1, -11);
        ctx.lineTo(1, 11);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-1.5, -16, 3, 18);
        ctx.fillStyle = weaponDef.color;
        if (p.equippedWeapon === 'pedang_besi') {
          ctx.fillRect(-2, -26, 4, 16);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(-5, -10, 10, 3);
        } else if (p.equippedWeapon === 'kapak_rimba') {
          drawRoundedRect(ctx, -2, -22, 10, 9, 2);
          ctx.fill();
        } else if (p.equippedWeapon === 'tombak_batu') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-1.2, -24, 2.4, 26);
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.moveTo(-4, -22);
          ctx.lineTo(0, -32);
          ctx.lineTo(4, -22);
          ctx.closePath();
          ctx.fill();
        } else {
          drawRoundedRect(ctx, -3, -22, 6, 12, 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    const tagBg =
      p.id === 'p1' ? (isOutdoor ? '#2d5a27' : isMasak ? '#7c2d12' : '#1e3a2f') : '#1e3a5f';
    const tagText = `${p.id.toUpperCase()} · ${p.name}`;
    this.drawTagBox(ctx, x, y + 31, tagText, tagBg, '#fef3c7');

    // Outdoor Health Bar under tag
    if (isOutdoor) {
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

  // ---- LONG ROAD: MOST WANTED EXTERIOR CHASE CAMERA RENDERER ----

  private renderLongRoadChase(
    ctx: CanvasRenderingContext2D,
    snapshot: GameSnapshot,
    timeSec: number,
    _dt: number,
    highEffects: boolean,
  ) {
    const lr: LongRoadState = snapshot.longRoad!;
    const vw = ctx.canvas.width || BOARD_WIDTH;
    const vh = ctx.canvas.height || BOARD_HEIGHT;
    const p = snapshot.dayProgress;
    const isNight = p >= 0.72;
    const isSunset = p >= 0.48 && p < 0.72;

    const horizonY = vh * (0.43 - lr.trackHill * 0.05);
    const roadBottomW = vw * 1.08;
    const roadTopW = vw * 0.075;

    // 1. Dynamic Sky Backdrop (Morning -> Noon -> Most Wanted Sunset -> Neon Night)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    if (isNight) {
      skyGrad.addColorStop(0, '#070b19');
      skyGrad.addColorStop(0.6, '#172554');
      skyGrad.addColorStop(1, '#1e1b4b');
    } else if (isSunset) {
      skyGrad.addColorStop(0, '#431407');
      skyGrad.addColorStop(0.45, '#c2410c');
      skyGrad.addColorStop(1, '#fbbf24');
    } else {
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.65, '#38bdf8');
      skyGrad.addColorStop(1, '#fef3c7');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, vw, horizonY + 14);

    // Sun / Moon & Stars
    const sunX = vw * 0.5 + lr.trackCurve * vw * 0.08;
    const sunY = horizonY * (isNight ? 0.34 : isSunset ? 0.8 : 0.42);
    if (isNight) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 193 + 37) % vw);
        const sy = ((i * 71 + 19) % Math.max(40, horizonY - 20));
        ctx.fillRect(sx, sy, (i % 3) + 1, (i % 3) + 1);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 90);
      sunGlow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      sunGlow.addColorStop(0.4, isSunset ? 'rgba(251, 146, 60, 0.45)' : 'rgba(253, 224, 71, 0.28)');
      sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 90, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant Mountain Ridge / City Skyline Silhouette
    ctx.fillStyle = isNight ? '#0f172a' : isSunset ? '#451a03' : '#1e3a2f';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 6);
    for (let x = 0; x <= vw + 40; x += 48) {
      const h =
        lr.biome === 'Kota Pesisir' || lr.biome === 'Tol Malam'
          ? 18 + ((x * 7) % 38)
          : 14 + Math.sin(x * 0.012 - lr.trackCurve) * 24 + Math.cos(x * 0.03) * 10;
      ctx.lineTo(x, horizonY - Math.max(8, h));
    }
    ctx.lineTo(vw, horizonY + 6);
    ctx.closePath();
    ctx.fill();

    // 2. Ground Meadow / Coastal Terrain
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, vh);
    if (isNight) {
      groundGrad.addColorStop(0, '#0c1a14');
      groundGrad.addColorStop(1, '#09110d');
    } else if (lr.biome === 'Kota Pesisir') {
      groundGrad.addColorStop(0, '#9a8c6c');
      groundGrad.addColorStop(1, '#57534e');
    } else {
      groundGrad.addColorStop(0, '#365e2d');
      groundGrad.addColorStop(1, '#24411e');
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, vw, vh - horizonY);

    // 3. Perspective Scanline / Strip Road Projection (Vanishing Point Highway)
    const strips = 48;
    const roadOffsetBase = -lr.playerX * vw * 0.36;

    interface StripGeom {
      y1: number;
      y2: number;
      cx1: number;
      cx2: number;
      w1: number;
      w2: number;
      z: number;
      band: boolean;
    }
    const geoms: StripGeom[] = [];

    for (let i = 0; i < strips; i++) {
      const t1 = i / strips; // 0 = horizon, 1 = bottom
      const t2 = (i + 1) / strips;
      // Perspective non-linear mapping
      const p1 = Math.pow(t1, 1.85);
      const p2 = Math.pow(t2, 1.85);
      const y1 = horizonY + p1 * (vh - horizonY);
      const y2 = horizonY + p2 * (vh - horizonY);

      const z1 = 14 / Math.max(0.035, p1); // approx meters ahead
      const curveShift1 = lr.trackCurve * vw * 0.24 * Math.pow(1 - t1, 1.8);
      const curveShift2 = lr.trackCurve * vw * 0.24 * Math.pow(1 - t2, 1.8);

      const cx1 = vw / 2 + roadOffsetBase * t1 + curveShift1;
      const cx2 = vw / 2 + roadOffsetBase * t2 + curveShift2;
      const w1 = roadTopW + (roadBottomW - roadTopW) * t1;
      const w2 = roadTopW + (roadBottomW - roadTopW) * t2;

      const worldZ = lr.distanceMeters + z1;
      const band = Math.floor(worldZ / 8) % 2 === 0;
      geoms.push({y1, y2, cx1, cx2, w1, w2, z: z1, band});
    }

    for (const g of geoms) {
      // Shoulder Rumble Curbs
      ctx.fillStyle = g.band ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(g.cx1 - g.w1 * 0.54, g.y1);
      ctx.lineTo(g.cx1 + g.w1 * 0.54, g.y1);
      ctx.lineTo(g.cx2 + g.w2 * 0.54, g.y2 + 1);
      ctx.lineTo(g.cx2 - g.w2 * 0.54, g.y2 + 1);
      ctx.closePath();
      ctx.fill();

      // Asphalt Surface
      ctx.fillStyle = g.band ? '#27272a' : '#1f2937';
      ctx.beginPath();
      ctx.moveTo(g.cx1 - g.w1 * 0.5, g.y1);
      ctx.lineTo(g.cx1 + g.w1 * 0.5, g.y1);
      ctx.lineTo(g.cx2 + g.w2 * 0.5, g.y2 + 1);
      ctx.lineTo(g.cx2 - g.w2 * 0.5, g.y2 + 1);
      ctx.closePath();
      ctx.fill();

      // Dashed Highway Lane Stripes (4 lanes)
      if (g.band) {
        ctx.fillStyle = '#fde047';
        for (const laneFrac of [-0.18, 0.18]) {
          const sw1 = Math.max(1.5, g.w1 * 0.015);
          const sw2 = Math.max(2, g.w2 * 0.015);
          ctx.beginPath();
          ctx.moveTo(g.cx1 + g.w1 * laneFrac - sw1, g.y1);
          ctx.lineTo(g.cx1 + g.w1 * laneFrac + sw1, g.y1);
          ctx.lineTo(g.cx2 + g.w2 * laneFrac + sw2, g.y2 + 1);
          ctx.lineTo(g.cx2 + g.w2 * laneFrac - sw2, g.y2 + 1);
          ctx.closePath();
          ctx.fill();
        }
        // Center double line
        ctx.fillStyle = '#f8fafc';
        const cw1 = Math.max(1, g.w1 * 0.01);
        const cw2 = Math.max(1.5, g.w2 * 0.01);
        ctx.beginPath();
        ctx.moveTo(g.cx1 - cw1, g.y1);
        ctx.lineTo(g.cx1 + cw1, g.y1);
        ctx.lineTo(g.cx2 + cw2, g.y2 + 1);
        ctx.lineTo(g.cx2 - cw2, g.y2 + 1);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Helper: map world distance ahead (relZ in 4..400m) to perspective screen coords
    const projectZ = (relZ: number) => {
      const pVal = clamp(14 / Math.max(6, relZ), 0.035, 1.15);
      const t = Math.pow(pVal, 1 / 1.85);
      const y = horizonY + Math.pow(t, 1.85) * (vh - horizonY);
      const curveShift = lr.trackCurve * vw * 0.24 * Math.pow(Math.max(0, 1 - t), 1.8);
      const cx = vw / 2 + roadOffsetBase * t + curveShift;
      const roadW = roadTopW + (roadBottomW - roadTopW) * t;
      return {y, cx, roadW, scale: t};
    };

    // 4. Starting House Diorama ("Depan Rumah") when near start line!
    if (lr.distanceMeters < 185) {
      const fadeOut = clamp(1 - lr.distanceMeters / 185, 0, 1);
      const relHouseZ = Math.max(12, 58 - lr.distanceMeters * 0.25);
      const hp = projectZ(relHouseZ);
      const hs = hp.scale * 1.45;
      const hx = hp.cx + hp.roadW * 0.72;
      const hy = hp.y;

      ctx.save();
      ctx.globalAlpha = fadeOut;
      // Driveway apron
      ctx.fillStyle = '#b45309';
      ctx.fillRect(hx - 140 * hs, hy - 6 * hs, 160 * hs, 14 * hs);

      // Cozy Two-Story Rumah Buku House Facade
      ctx.fillStyle = '#5c3317';
      drawRoundedRect(ctx, hx - 95 * hs, hy - 125 * hs, 175 * hs, 125 * hs, 6 * hs);
      ctx.fill();
      ctx.fillStyle = '#2d180e';
      ctx.beginPath();
      ctx.moveTo(hx - 110 * hs, hy - 122 * hs);
      ctx.lineTo(hx - 7 * hs, hy - 185 * hs);
      ctx.lineTo(hx + 95 * hs, hy - 122 * hs);
      ctx.closePath();
      ctx.fill();
      // Warm glowing windows & Rumah Buku signboard
      ctx.fillStyle = '#fde047';
      drawRoundedRect(ctx, hx - 70 * hs, hy - 95 * hs, 36 * hs, 32 * hs, 3 * hs);
      ctx.fill();
      drawRoundedRect(ctx, hx + 18 * hs, hy - 95 * hs, 36 * hs, 32 * hs, 3 * hs);
      ctx.fill();
      ctx.fillStyle = '#1e3a2f';
      drawRoundedRect(ctx, hx - 58 * hs, hy - 134 * hs, 100 * hs, 22 * hs, 4 * hs);
      ctx.fill();
      if (hs > 0.35) {
        ctx.fillStyle = '#fef3c7';
        ctx.font = `bold ${Math.max(9, Math.round(12 * hs))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('DEPAN RUMAH · START', hx - 8 * hs, hy - 119 * hs);
      }
      ctx.restore();
    }

    // 5. Roadside Trees, Streetlights & Mile Markers
    const startZ = Math.floor(lr.distanceMeters / 28) * 28;
    const roadsideObjs: Array<{relZ: number}> = [];
    for (let z = startZ + 336; z > lr.distanceMeters + 8; z -= 28) {
      roadsideObjs.push({relZ: z - lr.distanceMeters});
    }
    for (const obj of roadsideObjs) {
      const proj = projectZ(obj.relZ);
      const s = proj.scale;
      if (s < 0.08 || s > 1.2) continue;
      for (const side of [-1, 1]) {
        const ox = proj.cx + side * proj.roadW * 0.68;
        const oy = proj.y;
        // Streetlight on right or both at night
        if (side === 1 || isNight) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(ox - 2 * s, oy - 75 * s, 4 * s, 75 * s);
          ctx.fillStyle = isNight || isSunset ? '#fef08a' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(ox - side * 8 * s, oy - 74 * s, 5 * s, 0, Math.PI * 2);
          ctx.fill();
          if (highEffects && (isNight || isSunset)) {
            const lg = ctx.createRadialGradient(
              ox - side * 8 * s,
              oy - 72 * s,
              2,
              ox - side * 8 * s,
              oy - 42 * s,
              46 * s,
            );
            lg.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
            lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(ox - side * 8 * s, oy - 54 * s, 46 * s, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Roadside Pine Trees
        const tx = proj.cx + side * proj.roadW * 0.88;
        ctx.fillStyle = '#451a03';
        ctx.fillRect(tx - 4 * s, oy - 35 * s, 8 * s, 35 * s);
        ctx.fillStyle = isNight ? '#14532d' : '#166534';
        ctx.beginPath();
        ctx.moveTo(tx, oy - 125 * s);
        ctx.lineTo(tx + 34 * s, oy - 28 * s);
        ctx.lineTo(tx - 34 * s, oy - 28 * s);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 6. Traffic Vehicles (depth-sorted far to near)
    const sortedTraffic = [...lr.traffic].sort((a, b) => b.distanceZ - a.distanceZ);
    for (const tr of sortedTraffic) {
      const relZ = tr.distanceZ - lr.distanceMeters;
      if (relZ < 3 || relZ > 360) continue;
      const proj = projectZ(relZ);
      const s = proj.scale * 1.1;
      const tx = proj.cx + tr.laneOffset * proj.roadW * 0.44;
      const ty = proj.y;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      drawRoundedRect(ctx, -46, -6, 92, 16, 6);
      ctx.fill();

      const bodyH = tr.kind === 'truck' ? 56 : tr.kind === 'suv' ? 40 : 32;
      ctx.fillStyle = tr.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -42, -bodyH, 84, bodyH, 8);
      ctx.fill();
      ctx.stroke();

      // Rear windshield
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, -32, -bodyH + 5, 64, bodyH * 0.36, 4);
      ctx.fill();

      // Glowing red taillights
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, -38, -14, 16, 7, 2);
      ctx.fill();
      drawRoundedRect(ctx, 22, -14, 16, 7, 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Player Vehicle — Exterior Rear Chase POV (Mobil / Motor / Truck)
    const spec = LONG_ROAD_VEHICLES[lr.vehicleKind];
    const px = vw / 2 + lr.playerX * vw * 0.14;
    const py = vh * 0.86 + Math.sin(timeSec * 22) * (lr.speedKmh > 40 ? 1.5 : 0);
    const chaseScale = Math.min(vw, vh) / 480;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(chaseScale, chaseScale);
    ctx.rotate(lr.steerAngle * (lr.vehicleKind === 'motor' ? 0.28 : 0.07));

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 12, lr.vehicleKind === 'motor' ? 32 : 76, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nitro Flame Cones
    if (lr.nitroActive) {
      const fl = 28 + Math.sin(timeSec * 45) * 10;
      const drawFlame = (fx: number, fy: number) => {
        const fg = ctx.createRadialGradient(fx, fy + 10, 2, fx, fy + fl * 0.6, fl);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.35, '#38bdf8');
        fg.addColorStop(0.75, '#2563eb');
        fg.addColorStop(1, 'rgba(37, 99, 235, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy + 14, fl * 0.55, 0, Math.PI * 2);
        ctx.fill();
      };
      if (lr.vehicleKind === 'motor') {
        drawFlame(0, 6);
      } else {
        drawFlame(-34, 6);
        drawFlame(34, 6);
      }
    }

    if (lr.vehicleKind === 'motor') {
      // Sport Motorcycle + Leaning Rider Rear View
      ctx.fillStyle = '#09090b';
      drawRoundedRect(ctx, -11, -18, 22, 34, 8);
      ctx.fill();
      ctx.fillStyle = spec.bodyColor;
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -20, -44, 40, 32, 10);
      ctx.fill();
      ctx.stroke();
      // Taillight
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, -10, -24, 20, 6, 3);
      ctx.fill();
      // Rider Jacket & Helmet
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -22, -74, 44, 34, 12);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -84, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = spec.bodyColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (lr.vehicleKind === 'truck') {
      // Heavy Pickup / Semi Truck Rear View
      ctx.fillStyle = '#09090b';
      drawRoundedRect(ctx, -72, -16, 22, 30, 5);
      ctx.fill();
      drawRoundedRect(ctx, 50, -16, 22, 30, 5);
      ctx.fill();

      // Cargo Bed & Cab
      const truckGrad = ctx.createLinearGradient(0, -82, 0, 8);
      truckGrad.addColorStop(0, '#3b82f6');
      truckGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = truckGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, -64, -52, 128, 56, 8);
      ctx.fill();
      ctx.stroke();

      // Tall Cab Roof & Clearance Lights
      drawRoundedRect(ctx, -52, -88, 104, 40, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, -42, -80, 84, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      for (const lx of [-24, 0, 24]) {
        ctx.beginPath();
        ctx.arc(lx, -85, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tailgate & Taillights
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, -58, -32, 14, 18, 3);
      ctx.fill();
      drawRoundedRect(ctx, 44, -32, 14, 18, 3);
      ctx.fill();
    } else {
      // Sport Coupe ("Mobil") — Most Wanted Style Wide Rear!
      ctx.fillStyle = '#09090b';
      drawRoundedRect(ctx, -68, -14, 20, 28, 5);
      ctx.fill();
      drawRoundedRect(ctx, 48, -14, 20, 28, 5);
      ctx.fill();

      // Wide sculpted rear body
      const carGrad = ctx.createLinearGradient(0, -64, 0, 10);
      carGrad.addColorStop(0, '#f59e0b');
      carGrad.addColorStop(0.5, '#d97706');
      carGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = carGrad;
      ctx.strokeStyle = '#1c120d';
      ctx.lineWidth = 2.8;
      drawRoundedRect(ctx, -64, -40, 128, 44, 12);
      ctx.fill();
      ctx.stroke();

      // Fastback Cabin & Glass
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-48, -38);
      ctx.lineTo(-34, -68);
      ctx.lineTo(34, -68);
      ctx.lineTo(48, -38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.beginPath();
      ctx.moveTo(-36, -42);
      ctx.lineTo(-27, -62);
      ctx.lineTo(27, -62);
      ctx.lineTo(36, -42);
      ctx.closePath();
      ctx.fill();

      // GT Rear Spoiler
      ctx.fillStyle = '#18181b';
      drawRoundedRect(ctx, -58, -48, 116, 6, 3);
      ctx.fill();

      // Aggressive Red Tail Light Bars
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, -56, -28, 28, 9, 3);
      ctx.fill();
      drawRoundedRect(ctx, 28, -28, 28, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(-52, -25, 18, 3);
      ctx.fillRect(34, -25, 18, 3);

      // License Plate & Twin Exhausts
      ctx.fillStyle = '#fef3c7';
      drawRoundedRect(ctx, -16, -24, 32, 12, 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(-34, 4, 5, 0, Math.PI * 2);
      ctx.arc(34, 4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 8. Speed Blur Lines & Weather Rain
    if (lr.speedKmh > 165 || lr.nitroActive) {
      const intensity = lr.nitroActive ? 0.45 : clamp((lr.speedKmh - 165) / 100, 0, 0.35);
      ctx.strokeStyle = `rgba(255, 255, 255, ${intensity})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + ((timeSec * 3) % 0.4);
        const r1 = Math.min(vw, vh) * 0.34;
        const r2 = Math.max(vw, vh) * 0.65;
        ctx.beginPath();
        ctx.moveTo(vw / 2 + Math.cos(ang) * r1, vh / 2 + Math.sin(ang) * r1);
        ctx.lineTo(vw / 2 + Math.cos(ang) * r2, vh / 2 + Math.sin(ang) * r2);
        ctx.stroke();
      }
    }

    if (lr.weather === 'HUJAN' || lr.weather === 'BADAI') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 75; i++) {
        const rx = ((i * 113 + timeSec * 420) % vw);
        const ry = ((i * 179 + timeSec * 780) % vh);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 8, ry + 20);
      }
      ctx.stroke();
    }

    if (lr.hitFlash > 0) {
      ctx.fillStyle = `rgba(220, 38, 38, ${lr.hitFlash * 0.32})`;
      ctx.fillRect(0, 0, vw, vh);
    }

    // Screen-space Floating Feedbacks
    const now = Date.now();
    for (const fb of snapshot.feedbacks) {
      const age = (now - fb.createdAt) / 1000;
      const progress = Math.min(1, age / 1.1);
      const fx = (fb.x / BOARD_WIDTH) * vw;
      const fy = (fb.y / BOARD_HEIGHT) * vh - progress * 28;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, progress - 0.55) / 0.45);
      this.drawTagBox(
        ctx,
        fx,
        fy,
        fb.text,
        fb.tone === 'positive' ? '#065f46' : fb.tone === 'danger' ? '#991b1b' : '#d97706',
        '#ffffff',
      );
      ctx.globalAlpha = 1;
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
