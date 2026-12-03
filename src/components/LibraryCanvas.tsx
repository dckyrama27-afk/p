import React, {useEffect, useRef} from 'react';
import {BOARD_HEIGHT, BOARD_WIDTH} from '../game/constants';
import {hitTestBoard, PixelLibraryRenderer} from '../game/pixelRenderer';
import {soundFX} from '../game/sound';
import type {GameSnapshot, GenreId, PlayerSlotId} from '../game/types';
import {MobileJoystick} from './MobileJoystick';

interface LibraryCanvasProps {
  snapshotRef: React.MutableRefObject<GameSnapshot>;
  mySlot: PlayerSlotId;
  highEffects: boolean;
  showJoystick: boolean;
  isRotatedPortrait: boolean;
  onFloorClick: (x: number, y: number) => void;
  onShelfClick: (shelfId: GenreId) => void;
  onCustomerClick: (customerId?: string) => void;
  onMessClick: (messId: string) => void;
  onVisitorClick: (visitorId: string) => void;
  onAnalogMove: (vx: number, vy: number) => void;
  onInteractNearest: () => void;
}

export function LibraryCanvas({
  snapshotRef,
  mySlot,
  highEffects,
  showJoystick,
  isRotatedPortrait,
  onFloorClick,
  onShelfClick,
  onCustomerClick,
  onMessClick,
  onVisitorClick,
  onAnalogMove,
  onInteractNearest,
}: LibraryCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PixelLibraryRenderer | null>(null);
  const playedBurstIdsRef = useRef<Set<string>>(new Set());
  const highEffectsRef = useRef(highEffects);
  const mySlotRef = useRef(mySlot);
  highEffectsRef.current = highEffects;
  mySlotRef.current = mySlot;

  useEffect(() => {
    if (!rendererRef.current) {
      rendererRef.current = new PixelLibraryRenderer();
    }

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      const snap = snapshotRef.current;

      if (canvas && renderer && snap) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderer.render(
            ctx,
            snap,
            mySlotRef.current,
            now / 1000,
            dt,
            highEffectsRef.current,
          );
        }

        for (const burst of snap.particleBursts) {
          if (!playedBurstIdsRef.current.has(burst.id)) {
            playedBurstIdsRef.current.add(burst.id);
            if (burst.kind === 'sale') soundFX.playSaleChime();
            else if (burst.kind === 'tidy') soundFX.playTidy();
            else if (burst.kind === 'shush') soundFX.playShush();
            else if (burst.kind === 'catch') soundFX.playCatchThief();
            else if (burst.kind === 'pickup') soundFX.playBookPickup();
            else if (burst.kind === 'alert') soundFX.playAlertBad();
          }
        }
        if (playedBurstIdsRef.current.size > 120) {
          playedBurstIdsRef.current.clear();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [snapshotRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;
    const rect = canvas.getBoundingClientRect();

    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const localX = (isRotatedPortrait ? ny : nx) * BOARD_WIDTH;
    const localY = (isRotatedPortrait ? 1 - nx : ny) * BOARD_HEIGHT;

    const world = renderer.screenToWorld(localX, localY);
    const hit = hitTestBoard(world.x, world.y, snapshotRef.current);

    if (hit.kind === 'visitor') onVisitorClick(hit.id);
    else if (hit.kind === 'customer') onCustomerClick(hit.id);
    else if (hit.kind === 'mess') onMessClick(hit.id);
    else if (hit.kind === 'shelf') onShelfClick(hit.id);
    else onFloorClick(hit.x, hit.y);
  };

  return (
    <div className="w-full max-w-[1100px] mx-auto px-2 sm:px-6 flex-1 flex items-center justify-center min-h-0 py-1.5 relative">
      <div className="relative w-full aspect-[1000/620] max-h-[calc(100%-8px)] rounded-xl border-4 border-[#2e1c14] bg-[#2e1c14] shadow-[0_10px_0_rgba(28,18,12,0.35)] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={BOARD_WIDTH}
          height={BOARD_HEIGHT}
          onPointerDown={handlePointerDown}
          aria-label="Arena Perpustakaan 3D Interaktif"
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {showJoystick && (
          <MobileJoystick
            isRotatedPortrait={isRotatedPortrait}
            onMove={onAnalogMove}
            onInteract={onInteractNearest}
          />
        )}
      </div>
    </div>
  );
}
