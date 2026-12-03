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
  isMobileDevice: boolean;
  isRotatedPortrait: boolean;
  onFloorClick: (x: number, y: number) => void;
  onShelfClick: (shelfId: GenreId) => void;
  onCustomerClick: (customerId?: string) => void;
  onMessClick: (messId: string) => void;
  onVisitorClick: (visitorId: string) => void;
  onOutdoorNodeClick: (nodeId: string) => void;
  onAnalogMove: (vx: number, vy: number) => void;
  onInteractNearest: () => void;
}

export function LibraryCanvas({
  snapshotRef,
  mySlot,
  highEffects,
  showJoystick,
  isMobileDevice,
  isRotatedPortrait,
  onFloorClick,
  onShelfClick,
  onCustomerClick,
  onMessClick,
  onVisitorClick,
  onOutdoorNodeClick,
  onAnalogMove,
  onInteractNearest,
}: LibraryCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PixelLibraryRenderer | null>(null);
  const playedBurstIdsRef = useRef<Set<string>>(new Set());
  const highEffectsRef = useRef(highEffects);
  const mySlotRef = useRef(mySlot);
  highEffectsRef.current = highEffects;
  mySlotRef.current = mySlot;

  // Dynamically match backing canvas size to mobile fullscreen container aspect ratio
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const syncSize = () => {
      if (!isMobileDevice) {
        if (canvas.width !== BOARD_WIDTH || canvas.height !== BOARD_HEIGHT) {
          canvas.width = BOARD_WIDTH;
          canvas.height = BOARD_HEIGHT;
        }
        return;
      }

      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.max(480, Math.min(1440, Math.round(w * dpr)));
      const targetH = Math.max(320, Math.min(960, Math.round(h * dpr)));

      if (Math.abs(canvas.width - targetW) > 2 || Math.abs(canvas.height - targetH) > 2) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener('resize', syncSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [isMobileDevice, isRotatedPortrait]);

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
    // Strictly enforce joystick-only control when virtual joystick or touch input is active
    if (showJoystick || e.pointerType === 'touch') return;

    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;
    const rect = canvas.getBoundingClientRect();

    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const localX = (isRotatedPortrait ? ny : nx) * canvas.width;
    const localY = (isRotatedPortrait ? 1 - nx : ny) * canvas.height;

    const world = renderer.screenToWorld(localX, localY);
    const hit = hitTestBoard(world.x, world.y, snapshotRef.current);

    if (hit.kind === 'visitor') onVisitorClick(hit.id);
    else if (hit.kind === 'customer') onCustomerClick(hit.id);
    else if (hit.kind === 'mess') onMessClick(hit.id);
    else if (hit.kind === 'shelf') onShelfClick(hit.id);
    else if (hit.kind === 'outdoorNode') onOutdoorNodeClick(hit.id);
    else onFloorClick(hit.x, hit.y);
  };

  return (
    <div
      className={
        isMobileDevice
          ? 'w-full flex-1 flex items-center justify-center min-h-0 p-0 relative overflow-hidden'
          : 'w-full max-w-[1100px] mx-auto px-2 sm:px-6 flex-1 flex items-center justify-center min-h-0 py-1.5 relative'
      }
    >
      <div
        ref={containerRef}
        className={
          isMobileDevice
            ? 'relative w-full h-full bg-[#2a1911] overflow-hidden'
            : 'relative w-full aspect-[1000/620] max-h-[calc(100%-8px)] rounded-xl border-4 border-[#2e1c14] bg-[#2e1c14] shadow-[0_10px_0_rgba(28,18,12,0.35)] overflow-hidden'
        }
      >
        <canvas
          ref={canvasRef}
          width={BOARD_WIDTH}
          height={BOARD_HEIGHT}
          onPointerDown={handlePointerDown}
          aria-label="Arena Simulasi 2.5D Interaktif"
          className={`w-full h-full block touch-none ${
            showJoystick ? 'cursor-default' : 'cursor-crosshair'
          }`}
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
