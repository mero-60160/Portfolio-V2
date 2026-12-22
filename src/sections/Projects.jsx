import { useEffect, useRef, useState } from 'react';
import Elastic from '../components/Elastic';
import { projects } from '../data/portfolio';

/** L'objet du projet se forme, puis la matière imprime la capture d'écran. */
function Stage({ project }) {
  const [view, setView] = useState(0); // 0 : l'objet, 1 et 2 : les captures
  const [printed, setPrinted] = useState(false);
  const chosen = useRef(false);
  const stage = useRef(null);
  const shot = project.shots[view - 1];

  useEffect(() => {
    let timer;
    const seen = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.isIntersecting && !chosen.current) {
          timer = setTimeout(() => {
            chosen.current = true;
            setView(1);
          }, 4200);
        }
      },
      { threshold: 0.5 },
    );
    seen.observe(stage.current);
    return () => {
      clearTimeout(timer);
      seen.disconnect();
    };
  }, []);

  // La vraie image prend le relais une fois les grains en place
  useEffect(() => {
    if (!view) return undefined;
    const timer = setTimeout(() => setPrinted(true), 1900);
    return () => clearTimeout(timer);
  }, [view]);

  const show = (v) => {
    chosen.current = true;
    if (v === view) return;
    setPrinted(false);
    setView(v);
  };

  return (
    <div className="stage" ref={stage}>
      <div className="stage__view" data-matter={shot ? 'plate' : project.matter} data-src={shot?.src}>
        {project.shots.map((s, i) => (
          <img key={s.src} src={s.src} alt={`${project.name}, ${s.label.toLowerCase()}`} loading="lazy" decoding="async" className={view !== i + 1 ? '' : printed ? 'is-view is-on' : 'is-view'} />
        ))}
      </div>
      <div className="stage__views" role="group" aria-label={`Vues de ${project.name}`}>
        {[project.object, ...project.shots.map((s) => s.label)].map((label, i) => (
          <button key={label} type="button" aria-pressed={view === i} onClick={() => show(i)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Point({ text }) {
  const [title, rest] = text.includes(' : ') && text.indexOf(' : ') < 30 ? text.split(/ : (.*)/s) : [null, text];
  return (
    <li>
      {title && <strong>{title}. </strong>}
      {rest}
    </li>
  );
}

export default function Projects() {
  return (
    <section id="projets" className="projects wrap">
      <Elastic as="h2" text="Quatre projets" className="title" />
      {projects.map((p) => (
        <article key={p.id} className="project" data-tone="jour">
          <div className="project__text">
            <Elastic as="h3" text={p.name} className="project__name" />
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
          <Stage project={p} />
        </article>
      ))}
    </section>
  );
}
