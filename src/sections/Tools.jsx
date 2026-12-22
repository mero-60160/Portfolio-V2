import { useEffect, useRef, useState } from 'react';
import Elastic from '../components/Elastic';
import { skills } from '../data/portfolio';

const COUNT = skills.reduce((n, s) => n + s.items.length, 0);

export default function Tools() {
  const [active, setActive] = useState(0);
  const list = useRef(null);

  // La couche au milieu de l'écran s'allume dans la pile
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number(e.target.dataset.i))),
      { root: document, rootMargin: '-52% 0px -44% 0px' },
    );
    [...list.current.children].forEach((li) => seen.observe(li));
    return () => seen.disconnect();
  }, []);

  return (
    <section id="outils" className="tools wrap" data-tone="nuit">
      <Elastic as="h2" text={`${COUNT} outils`} className="title" />
      <div className="tools__grid">
        <div className="tools__stack">
          <div data-matter="stack" data-sel={active} />
        </div>
        <ul ref={list}>
          {skills.map((s, i) => (
            <li key={s.title} data-i={i} className={i === active ? 'is-on' : ''} onPointerEnter={(e) => e.pointerType !== 'touch' && setActive(i)}>
              <h3>{s.title}</h3>
              <p>{s.items.join(', ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
