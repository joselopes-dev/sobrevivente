import { ArrowUp, Footprints, Hand, Shield, Swords } from 'lucide-react';
import { useRef, useState } from 'react';

interface MobileControlsProps {
  visible: boolean;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onAttack: () => void;
  onToggleCrouch: () => void;
  onSprint: (active: boolean) => void;
  isCrouching: boolean;
}

export function MobileControls({
  visible,
  onMove,
  onLook,
  onJump,
  onInteract,
  onAttack,
  onToggleCrouch,
  onSprint,
  isCrouching,
}: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement>(null);
  const touchIdRef = useRef<number | null>(null);
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {/* Right-side invisible touch-look pad */}
      <div
        className="absolute right-0 top-24 bottom-44 w-1/2 pointer-events-auto touch-none"
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          if (t) lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          if (!lookTouchRef.current) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchRef.current.id) {
              onLook(t.clientX - lookTouchRef.current.x, t.clientY - lookTouchRef.current.y);
              lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
            }
          }
        }}
        onTouchEnd={() => {
          lookTouchRef.current = null;
        }}
        onTouchCancel={() => {
          lookTouchRef.current = null;
        }}
      />

      {/* Left virtual joystick */}
      <div
        ref={baseRef}
        className="absolute w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0b150f]/60 border border-[#8ba884]/40 pointer-events-auto flex items-center justify-center touch-none select-none"
        style={{
          left: 'max(1rem, var(--safe-left))',
          bottom: 'max(1rem, var(--safe-bottom))',
        }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          if (!t) return;
          touchIdRef.current = t.identifier;
          updateStick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === touchIdRef.current) updateStick(t.clientX, t.clientY);
          }
        }}
        onTouchEnd={() => {
          touchIdRef.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onTouchCancel={() => {
          touchIdRef.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
      >
        <div
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#d9a441]/85 border border-[#f5e3ba]/70"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right action buttons */}
      <div
        className="absolute grid grid-cols-2 gap-2 sm:gap-2.5 pointer-events-auto touch-none select-none"
        style={{
          right: 'max(1rem, var(--safe-right))',
          bottom: 'max(1rem, var(--safe-bottom))',
        }}
      >
        <button
          onTouchStart={(e) => { e.preventDefault(); onInteract(); }}
          onClick={onInteract}
          aria-label="Interagir"
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#d9a441]/85 text-[#0d150f] flex items-center justify-center active:scale-95 touch-none"
        >
          <Hand className="w-5 h-5" />
        </button>
        <button
          onTouchStart={(e) => { e.preventDefault(); onAttack(); }}
          onClick={onAttack}
          aria-label="Usar equipamento"
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#8f2d24]/85 text-[#fff0eb] border border-[#f2a89e]/40 flex items-center justify-center active:scale-95 touch-none"
        >
          <Swords className="w-5 h-5" />
        </button>
        <button
          onTouchStart={(e) => { e.preventDefault(); onToggleCrouch(); }}
          onClick={onToggleCrouch}
          aria-label="Agachar"
          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border active:scale-95 touch-none ${
            isCrouching ? 'bg-[#3c8556]/90 text-white border-white/40' : 'bg-[#0b150f]/75 text-[#dce6d9] border-[#8ba884]/40'
          }`}
        >
          <Shield className="w-5 h-5" />
        </button>
        <button
          onTouchStart={(e) => { e.preventDefault(); onJump(); }}
          onClick={onJump}
          aria-label="Pular"
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0b150f]/75 text-[#dce6d9] border border-[#8ba884]/40 flex items-center justify-center active:scale-95 touch-none"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <button
          onTouchStart={(e) => { e.preventDefault(); onSprint(true); }}
          onTouchEnd={(e) => { e.preventDefault(); onSprint(false); }}
          onTouchCancel={() => onSprint(false)}
          aria-label="Correr"
          className="col-span-2 h-8 sm:h-9 rounded-full bg-[#0b150f]/75 text-[#d9a441] border border-[#8ba884]/40 flex items-center justify-center gap-1.5 text-xs font-medium touch-none"
        >
          <Footprints className="w-3.5 h-3.5" /> Correr
        </button>
      </div>
    </div>
  );
}
