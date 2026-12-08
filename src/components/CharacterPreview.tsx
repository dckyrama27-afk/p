import {useEffect, useRef} from 'react';
import {drawCharacterPreviewToCanvas} from '../game/pixelRenderer';
import type {CharacterId} from '../game/types';

interface CharacterPreviewProps {
  characterId: CharacterId;
  animate?: boolean;
  size?: number;
}

export function CharacterPreview({
  characterId,
  animate = true,
  size = 64,
}: CharacterPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let frame = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        drawCharacterPreviewToCanvas(canvas, characterId, animate ? (frame % 3) : 0);
      }
      frame += 1;
    };

    render();
    if (!animate) return;
    const id = window.setInterval(render, 240);
    return () => window.clearInterval(id);
  }, [characterId, animate]);

  const sizeClass =
    size === 38
      ? 'w-[38px] h-[38px]'
      : size === 42
        ? 'w-[42px] h-[42px]'
        : size === 46
          ? 'w-[46px] h-[46px]'
          : size === 54
            ? 'w-[54px] h-[54px]'
            : 'w-16 h-16';

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size * 2}
      className={`${sizeClass} shrink-0`}
      aria-hidden="true"
    />
  );
}
