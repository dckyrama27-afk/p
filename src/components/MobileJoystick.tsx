import React, {useRef, useState} from 'react';
import {Hand} from 'lucide-react';

interface MobileJoystickProps {
  isRotatedPortrait: boolean;
  onMove: (vx: number, vy: number) => void;
  onInteract: () => void;
}

export function MobileJoystick({
  isRotatedPortrait,
  onMove,
  onInteract,
}: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({x: 0, y: 0});
  const activePointerRef = useRef<number | null>(null);
  const maxRadius = 36;

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const sdx = clientX - cx;
    const sdy = clientY - cy;

    // Remap screen delta if parent container is CSS-rotated 90deg clockwise
    const dx = isRotatedPortrait ? sdy : sdx;
    const dy = isRotatedPortrait ? -sdx : sdy;

    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;

    setKnob({x: kx, y: ky});
    onMove(kx / maxRadius, ky / maxRadius);
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setKnob({x: 0, y: 0});
    onMove(0, 0);
  };

  return (
    <>
      {/* Left Virtual Analog Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          activePointerRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={resetStick}
        aria-label="Joystick Gerak Karakter"
        className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 z-40 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-stone-950/55 border border-amber-200/45 backdrop-blur-md flex items-center justify-center touch-none select-none shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
      >
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-amber-200/25 bg-white/5 pointer-events-none" />
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className="absolute w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border border-amber-100/80 shadow-[0_4px_12px_rgba(0,0,0,0.45)] pointer-events-none"
        />
      </div>

      {/* Right Quick-Action Button */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onInteract();
        }}
        aria-label="Aksi Cepat"
        className="absolute bottom-3.5 right-3 sm:bottom-6 sm:right-5 z-40 w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#1e3a2f]/90 hover:bg-[#234739] active:scale-95 backdrop-blur-md border border-amber-300/75 text-amber-100 shadow-[0_8px_24px_rgba(0,0,0,0.42)] flex flex-col items-center justify-center gap-0.5 touch-none select-none cursor-pointer transition-transform"
      >
        <Hand className="w-5 h-5 sm:w-6 sm:h-6" />
        <span className="text-[10px] sm:text-[11px] font-bold tracking-wide">Aksi</span>
      </button>
    </>
  );
}
