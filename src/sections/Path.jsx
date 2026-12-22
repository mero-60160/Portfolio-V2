import Elastic from '../components/Elastic';
import { experiences, formations } from '../data/portfolio';

const STEPS = [
  ...formations.map((f) => ({ ...f, kind: 'etudes', title: f.degree.replace(' — ', ', '), place: f.school.replace(' — ', ', '), when: f.years })),
  ...experiences.map((x) => ({ ...x, kind: 'terrain', title: x.role.replace(/ — Stage(.*)/, ' (stage$1)'), place: x.company.replace(' · ', ', '), when: x.dates })),
].sort((a, b) => b.order - a.order);

export default function Path() {
  return (
    <section id="parcours" className="path wrap" data-tone="nuit">
      <Elastic as="h2" text="Huit étapes" className="title" />
      <p className="intro">
        Mon parcours tient sur deux fils qui s’enroulent : <b className="etudes">les études</b> et <b className="terrain">le terrain</b>.
      </p>
      <div className="path__grid">
        <div className="path__strand">
          <div data-matter="strands" />
        </div>
        <ol>
          {STEPS.map((s) => (
            <li key={s.title} className={`step step--${s.kind}`}>
              <p className="step__when">
                {s.when}
                {s.current && <span> (en cours)</span>}
              </p>
              <h3>{s.title}</h3>
              <p className="step__place">{s.place}</p>
              {s.tasks && (
                <ul className="points">
                  {s.tasks.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
