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
    const root = document.documentElement;
    // index.html affiche un Ö en attendant le verre ; sans verre, la page normale prend le relais
    const show = () => root.classList.remove('attente');
    const giveUp = () => {
      story?.destroy();
      story = null;
      show();
      window.dispatchEvent(new Event('scroll')); // la page sans verre reprend la main
    };
    const start = async () => {
      const [{ createStory }] = await Promise.all([
        import('../glass/story.js'),
        document.fonts.load('900 expanded 100px "Mona Sans Variable"', 'ÖMER'),
        document.fonts.load('700 100px "Mona Sans Variable"', 'şğıêîû'),
      ]);
      if (dead) return;
      const options = { still: prefersStill(), skills, places: travels.map((t) => t.at), art: { face: omer, relief, earth }, shots: SHOTS, onReady: show, onSlow: giveUp };
      story = createStory(canvas.current, options);
      if (!story) return show();
      if (import.meta.env.DEV) window.story = story;
      canvas.current.addEventListener('webglcontextlost', giveUp, { once: true });
    };
    start().catch(show);
    return () => {
      dead = true;
      story?.destroy();
    };
  }, []);

  return <canvas className="glass" ref={canvas} aria-hidden="true" />;
}
