import { useEffect, useRef, useState } from 'react';
import Word from '../components/Word';
import { skills } from '../data/portfolio';
import { prefersStill, tell } from '../glass/live.js';

const COUNT = skills.reduce((n, s) => n + s.items.length, 0);
/** Part du défilement réservée à la chute des pastilles, avant et après les catégories. */
const [FROM, TO] = [0.16, 0.94];

export default function Tools() {
  const [active, setActive] = useState(-1);
  const section = useRef(null);

  // Les catégories défilent avec la page, une par une
  useEffect(() => {
    const read = () => {
      const r = section.current.getBoundingClientRect();
      const q = -r.top / (r.height - window.innerHeight);
      const i = q < FROM ? -1 : Math.min(skills.length - 1, Math.floor(((q - FROM) / (TO - FROM)) * skills.length));
      tell({ tool: i });
      setActive(i);
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, []);

  const goTo = (i) => {
    const el = section.current;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const q = FROM + ((i + 0.5) / skills.length) * (TO - FROM);
    window.scrollTo({ top: top + q * (el.offsetHeight - window.innerHeight), behavior: prefersStill() ? 'auto' : 'smooth' });
  };

  return (
    <section id="outils" className="tools band band--citron" data-scene data-band ref={section}>
      <div className="pin" data-pills="">
        <i className="tools__top" data-glass="away" />
        <Word>{COUNT} outils</Word>
        <div className="tools__grid">
          <ul className="tools__list">
            {skills.map((s, i) => (
              <li key={s.title}>
                <button type="button" aria-pressed={i === active} onClick={() => goTo(i)}>
                  {s.title}
                </button>
                <span className="tools__items">{s.items.join(', ')}</span>
              </li>
            ))}
          </ul>
          <div className="tools__shelf" data-shelf="" />
        </div>
      </div>
    </section>
  );
}
