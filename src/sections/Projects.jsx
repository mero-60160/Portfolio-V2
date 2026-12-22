import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SectionLabel, SplitWords } from '../components/Split';
import { personalInfo, projects } from '../data/portfolio';
import crmTableau from '../assets/crm-tableau.webp';
import crmDevis from '../assets/crm-devis.webp';
import lockerOuvert from '../assets/locker-ouvert.webp';
import lockerVerrouille from '../assets/locker-verrouille.webp';
import monitoringAlerte from '../assets/monitoring-alerte.webp';
import monitoringNormal from '../assets/monitoring-normal.webp';
import onsetAccueil from '../assets/onset-accueil.webp';
import onsetSeance from '../assets/onset-seance.webp';

gsap.registerPlugin(ScrollTrigger);

/* ---------- Visuels génératifs, un par projet ---------- */

function WindowsVisual({ shots }) {
  return (
    <div className="viz viz--windows" aria-hidden="true">
      <div className="windows">
        {shots.map(({ src, label }, i) => (
          <div key={src} className="viz__window windows__item" style={{ '--i': i }}>
            <div className="viz__chrome">
              <i />
              <i />
              <i />
              <span>{label}</span>
            </div>
            <img src={src} alt="" width="1200" height="750" loading="lazy" decoding="async" />
          </div>
        ))}
      </div>
    </div>
  );
}

const CRM_SHOTS = [
  { src: crmTableau, label: 'tableau de bord' },
  { src: crmDevis, label: 'devis' },
];
const MONITORING_SHOTS = [
  { src: monitoringNormal, label: 'tout va bien' },
  { src: monitoringAlerte, label: 'alertes en cours' },
];
const LOCKER_SHOTS = [
  { src: lockerOuvert, label: 'session ouverte' },
  { src: lockerVerrouille, label: 'mac verrouillé' },
];

const CrmVisual = () => <WindowsVisual shots={CRM_SHOTS} />;
const MonitoringVisual = () => <WindowsVisual shots={MONITORING_SHOTS} />;
const LockerVisual = () => <WindowsVisual shots={LOCKER_SHOTS} />;

function OnsetVisual() {
  return (
    <div className="viz viz--onset" aria-hidden="true">
      {[onsetAccueil, onsetSeance].map((src, i) => (
        <img key={src} className="onset__phone" src={src} alt="" width="520" height="1063" loading="lazy" decoding="async" style={{ '--i': i }} />
      ))}
    </div>
  );
}

const VISUALS = [CrmVisual, MonitoringVisual, LockerVisual, OnsetVisual];

function ProjectCard({ project, index, total }) {
  const Visual = VISUALS[index % VISUALS.length];
  const [name, subtitle] = project.name.split(' — ');
  return (
    <article className="project">
      <div className="project__info">
        <header className="project__top">
          <span className="project__code">{project.code}</span>
          <span className="project__status">
            <span className="pulse" aria-hidden="true" />
            {project.status}
          </span>
        </header>

        <p className="project__num" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
          <span>/{String(total).padStart(2, '0')}</span>
        </p>

        <h3 className="project__title">
          {name}
          {subtitle && <em>{subtitle}</em>}
        </h3>
        <p className="project__slug">{project.slug}</p>

        <ul className="project__tech" aria-label="Technologies">
          {project.tech.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <ul className="project__points">
          {project.points.slice(0, 3).map((p) => {
            const [title, ...rest] = p.split(' : ');
            return (
              <li key={p}>
                {rest.length ? (
                  <>
                    <strong>{title}</strong> {rest.join(' : ')}
                  </>
                ) : (
                  p
                )}
              </li>
            );
          })}
        </ul>

        <a
          className="project__link"
          href={project.site ?? project.github}
          target="_blank"
          rel="noopener noreferrer"
          data-cursor={project.site ? (project.demo ? 'Démo' : 'Site') : 'GitHub'}
        >
          {project.site ? (project.demo ? 'Voir la démo' : 'Voir le site') : 'Voir le code'} <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div className="project__visual">
        <Visual />
      </div>
    </article>
  );
}

export default function Projects() {
  const root = useRef(null);
  const viewport = useRef(null);
  const track = useRef(null);
  const bar = useRef(null);
  const counter = useRef(null);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 960px) and (prefers-reduced-motion: no-preference)', () => {
      const cards = gsap.utils.toArray('.project, .project-end', track.current);
      const distance = () => track.current.scrollWidth - viewport.current.clientWidth;

      const tween = gsap.to(track.current, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
            if (counter.current) {
              const i = Math.min(projects.length, Math.floor(self.progress * projects.length) + 1);
              counter.current.textContent = String(i).padStart(2, "0");
            }
          },
        },
      });

      // Parallaxe et inclinaison des cartes pendant le défilement horizontal
      cards.forEach((card) => {
        const visual = card.querySelector('.project__visual');
        if (visual) {
          gsap.fromTo(
            visual,
            { xPercent: 10 },
            { xPercent: -10, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } },
          );
        }
        gsap.fromTo(
          card,
          { rotate: 2.5, scale: 0.92, opacity: 0.4 },
          {
            rotate: 0,
            scale: 1,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 95%', end: 'left 35%', scrub: true },
          },
        );
      });
    });

    mm.add('(max-width: 959px), (prefers-reduced-motion: reduce)', () => {
      if (bar.current) bar.current.style.transform = 'scaleX(1)';
    });

    return () => mm.revert();
  }, []);

  return (
    <section id="projets" className="projects" ref={root}>
      <div className="projects__head container">
        <SectionLabel index={2}>Projets sélectionnés</SectionLabel>
        <h2 className="h2" data-split>
          <SplitWords text="Ce que j'ai construit" />
        </h2>
        <div className="projects__progress" aria-hidden="true">
          <span ref={counter} className="tabular">
            01
          </span>
          <span className="projects__progress-bar">
            <span ref={bar} />
          </span>
          <span className="tabular">{String(projects.length).padStart(2, '0')}</span>
        </div>
      </div>

      <div className="projects__viewport" ref={viewport}>
        <div className="projects__track" ref={track}>
          {projects.map((p, i) => (
            <ProjectCard key={p.code} project={p} index={i} total={projects.length} />
          ))}
          <a className="project-end" href={personalInfo.github.url} target="_blank" rel="noopener noreferrer" data-cursor="GitHub">
            <span className="project-end__kicker">Et ce n&apos;est pas tout</span>
            <span className="project-end__title">
              Plus de code
              <br />
              sur GitHub
            </span>
            <span className="project-end__handle">@{personalInfo.github.value} ↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}
