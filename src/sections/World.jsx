import { useEffect, useRef, useState } from 'react';
import Elastic from '../components/Elastic';
import { centres, languages, travels } from '../data/portfolio';
import { prefersStill } from '../motion.js';

const GROUPS = [
  ['Sports', centres.sports],
  ['Cinéma', centres.cinema],
  ['Veille', centres.veille],
  ['Savoir-être', centres.softskills],
];

export default function World() {
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const globe = useRef(null);

  // Le globe voyage tout seul tant qu'on ne choisit pas un pays
  useEffect(() => {
    if (held || prefersStill()) return undefined;
    let timer;
    const seen = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => setActive((i) => (i + 1) % travels.length), 2800);
    });
    seen.observe(globe.current);
    return () => {
      clearInterval(timer);
      seen.disconnect();
    };
  }, [held]);

  const pick = (i) => {
    setHeld(true);
    setActive(i);
  };

  return (
    <section id="ailleurs" className="world wrap" data-dock="outils" data-tone="nuit">
      <Elastic as="h2" text="Sept voyages" className="title" />
      <div className="world__grid">
        <div className="world__text">
          <ul className="places">
            {travels.map((t, i) => (
              <li key={t.name}>
                <button type="button" aria-pressed={i === active} onClick={() => pick(i)} onPointerEnter={(e) => e.pointerType !== 'touch' && pick(i)}>
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
          <dl className="facts">
            <div>
              <dt>Langues</dt>
              <dd>{languages.map((l) => `${l.name.toLowerCase()} (${l.level.toLowerCase()})`).join(', ')}</dd>
            </div>
            {GROUPS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v.map((x, i) => (i ? x.toLowerCase().replace('github', 'GitHub').replace('medium', 'Medium') : x)).join(', ')}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="world__globe" ref={globe}>
          <div data-matter="globe" data-sel={active + 1} data-aim={travels[active].at.join(',')} />
        </div>
      </div>
    </section>
  );
}
