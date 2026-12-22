import { useEffect, useRef } from 'react';
import omer from '../assets/omer.webp';
import relief from '../assets/omer-relief.webp';
import earth from '../assets/terre.webp';
import { projects, skills, travels } from '../data/portfolio';
import { prefersStill } from '../glass/live.js';

const SHOTS = projects.flatMap((p) => p.shots.map((s) => ({ project: p.id, src: s.src, w: s.w, h: s.h })));

/** Le canvas du verre. Le moteur 3D se charge après la page, qui reste complète sans lui. */
export default function Glass() {
  const canvas = useRef(null);

  useEffect(() => {
    let story = null;
    let dead = false;
    const start = async () => {
      const [{ createStory }] = await Promise.all([
        import('../glass/story.js'),
        document.fonts.load('900 expanded 100px "Mona Sans Variable"', 'ÖMER'),
        document.fonts.load('700 100px "Mona Sans Variable"', 'şğıêîû'),
      ]);
      if (dead) return;
      const options = { still: prefersStill(), skills, places: travels.map((t) => t.at), art: { face: omer, relief, earth }, shots: SHOTS };
      story = createStory(canvas.current, options);
      if (import.meta.env.DEV) window.story = story;
      canvas.current.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('gl'), { once: true });
    };
    start();
    return () => {
      dead = true;
      story?.destroy();
    };
  }, []);

  return <canvas className="glass" ref={canvas} aria-hidden="true" />;
}
