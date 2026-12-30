import { useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import './AssemblyStudy.css';

const faces = ['rotateY(0deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateY(270deg)', 'rotateX(90deg)', 'rotateX(-90deg)'];
const grid = Array.from({ length: 9 }, (_, i) => {
  const offset = (i + 1) * 10;
  return `M ${offset} 0 v 100 M 0 ${offset} h 100`;
}).join(' ');

export default function AssemblyStudy() {
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [angles, setAngles] = useState({ pitch: -30, yaw: 45 });
  const pointer = useRef(null);

  function rotate(yawDelta, pitchDelta) {
    setAngles(({ pitch, yaw }) => ({
      pitch: Math.max(-85, Math.min(85, pitch + pitchDelta)),
      yaw: (yaw + yawDelta) % 360,
    }));
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0 || pointer.current) return;
    const grip = event.currentTarget;
    grip.setPointerCapture(event.pointerId);
    pointer.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      degreesPerPixel: 180 / grip.getBoundingClientRect().width,
    };
    setDragging(true);
  }

  function moveDrag(event) {
    const drag = pointer.current;
    if (drag?.id !== event.pointerId) return;
    rotate((event.clientX - drag.x) * drag.degreesPerPixel, (drag.y - event.clientY) * drag.degreesPerPixel);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function endDrag(event) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    setDragging(false);
  }

  function rotateWithKeys(event) {
    const delta = {
      ArrowLeft: [-10, 0], ArrowRight: [10, 0],
      ArrowUp: [0, 10], ArrowDown: [0, -10],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    rotate(...delta);
  }

  return <div className="assembly-study">
    <img src="/assembly-backdrop.jpg" alt="An engraved hand balances a cobalt wireframe cube against a vermilion sun." width="1402" height="1122" fetchPriority="high" />
    <div className="assembly-cube" aria-hidden="true" style={{
      '--pitch': `${angles.pitch}deg`,
      '--yaw': `${angles.yaw}deg`,
      animationPlayState: paused || dragging ? 'paused' : 'running',
    }}>
      {faces.map(rotation => <svg key={rotation} className="assembly-face" viewBox="0 0 100 100"
        style={{ transform: `${rotation} translateZ(var(--cube-depth))` }} fill="none" stroke="currentColor">
        <path d={grid} strokeWidth=".76" />
        <rect width="100" height="100" strokeWidth="1.6" />
      </svg>)}
    </div>
    <div className="cube-grip" role="group" tabIndex={0} aria-label="Rotating wireframe cube"
      aria-description="Drag or use the arrow keys to rotate the cube." title="Drag or use the arrow keys to rotate"
      data-dragging={dragging} onPointerDown={startDrag} onPointerMove={moveDrag}
      onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onKeyDown={rotateWithKeys} />
    <button type="button" className="cube-control" onClick={() => setPaused(!paused)}
      aria-label={paused ? 'Resume cube rotation' : 'Pause cube rotation'}
      title={paused ? 'Resume cube rotation' : 'Pause cube rotation'}>
      {paused ? <Play size={14} /> : <Pause size={14} />}
    </button>
  </div>;
}
