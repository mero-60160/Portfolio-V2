import { useState } from 'react';
import Word from '../components/Word';
import { centres, languages, travels } from '../data/portfolio';
import { tell } from '../glass/live.js';

const GROUPS = [
  ['Langues', languages.map((l) => `${l.name} (${l.level.toLowerCase()})`)],
  ['Sports', centres.sports],
  ['Cinéma', centres.cinema],
  ['Veille', centres.veille],
  ['Savoir-être', centres.softskills],
];

export default function World() {
  const [active, setActive] = useState(0);

  const pick = (i) => {
    tell({ place: i });
    setActive(i);
  };

  return (
    <section id="ailleurs" className="world band band--nuit" data-scene data-band>
      <Word>Ailleurs</Word>
      <div className="world__grid">
        <div className="world__text">
          <p className="world__lead">Sept voyages. Choisissez-en un, le globe s’y rend.</p>
          <ul className="places">
            {travels.map((t, i) => (
              <li key={t.name}>
                <button type="button" aria-pressed={i === active} onClick={() => pick(i)} onFocus={() => pick(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && pick(i)}>
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
          <dl className="facts facts--wide">
            {GROUPS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="world__rail">
          <i data-glass="globe" />
        </div>
      </div>
      <div className="world__exit" id="sortie" data-scene>
        <i data-glass="globe" />
      </div>
    </section>
  );
}
