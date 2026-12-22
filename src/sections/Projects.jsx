import { useState } from 'react';
import Word from '../components/Word';
import { projects } from '../data/portfolio';
import { live, tell } from '../glass/live.js';

function Point({ text }) {
  const [title, rest] = text.includes(' : ') && text.indexOf(' : ') < 30 ? text.split(/ : (.*)/s) : [null, text];
  return (
    <li>
      {title && <strong>{title}. </strong>}
      {rest}
    </li>
  );
}

function Project({ project: p }) {
  const [shot, setShot] = useState(0);

  const show = (i) => {
    tell({ shots: { ...live.shots, [p.id]: i } });
    setShot(i);
  };

  return (
    <article id={`projet-${p.id}`} className={`project band band--${p.id}`} data-scene data-band data-state={shot}>
      <Word as="h3">{p.name}</Word>
      <div className="project__text">
        <p className="project__sub">{p.subtitle}</p>
        <ul className="points">
          {p.points.map((t) => (
            <Point key={t} text={t} />
          ))}
        </ul>
        <p className="tech">{p.tech.join(', ')}</p>
        <a className="button" href={p.site} target="_blank" rel="noopener noreferrer">
          {p.action}
        </a>
      </div>
      <div className="project__stage">
        <button type="button" className={`project__slab project__slab--${p.shots[0].w > p.shots[0].h ? 'large' : 'haut'}`} data-glass="slab" data-shot={p.id} onClick={() => show(1 - shot)}>
          {p.shots.map((s, i) => (
            <img key={s.src} src={s.src} width={s.w} height={s.h} alt={`${p.name}, ${s.label.toLowerCase()}`} loading="lazy" decoding="async" hidden={i !== shot} />
          ))}
        </button>
        <div className="chips" role="group" aria-label={`Captures de ${p.name}`}>
          {p.shots.map((s, i) => (
            <button key={s.label} type="button" aria-pressed={shot === i} onClick={() => show(i)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function Projects() {
  return (
    <section id="projets">
      <h2 className="sr">Projets</h2>
      {projects.map((p) => (
        <Project key={p.id} project={p} />
      ))}
    </section>
  );
}
