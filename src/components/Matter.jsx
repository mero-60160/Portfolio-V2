import { useEffect, useRef } from 'react';
import { createMatter } from '../matter/engine';
import { prefersStill } from '../motion.js';

export default function Matter() {
  const canvas = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    let matter = null;
    let dead = false;
    // La police doit être prête : la matière sait aussi écrire des mots avec
    document.fonts.load('800 40px "Anybody Variable"').finally(() => {
      if (dead) return;
      matter = createMatter(canvas.current, { still: prefersStill() });
      root.classList.toggle('sans-matiere', !matter);
    });
    return () => {
      dead = true;
      matter?.destroy();
    };
  }, []);

  return <canvas className="matter" ref={canvas} aria-hidden="true" />;
}
