import Word from '../components/Word';
import { experiences, formations } from '../data/portfolio';

const STEPS = [
  ...formations.map((f) => ({ ...f, kind: 'Études', title: f.degree.replace(' — ', ', '), place: f.school.replace(' — ', ', '), when: f.years })),
  ...experiences.map((x) => ({ ...x, kind: 'Terrain', title: x.role.replace(/ — Stage(.*)/, ' (stage$1)'), place: x.company.replace(' · ', ', '), when: x.dates })),
].sort((a, b) => b.order - a.order);

const YEARS = [...new Set(STEPS.map((s) => Math.floor(s.order)))].map((year) => ({ year, steps: STEPS.filter((s) => Math.floor(s.order) === year) }));

export default function Path() {
  return (
    <section id="parcours" className="path band band--blanc" data-scene data-band>
      <h2 className="sr">Parcours</h2>
      <div className="path__rail" aria-hidden="true">
        <i data-glass="tube" />
      </div>
      <ol className="path__years">
        {YEARS.map(({ year, steps }) => (
          <li key={year} className="year">
            <div className="year__box">
              <Word as="p">{year}</Word>
            </div>
            <div className="year__steps">
              {steps.map((s) => (
                <article key={s.title}>
                  <p className="year__when">
                    {s.kind}, {s.when}
                    {s.current && ' (en cours)'}
                  </p>
                  <h3>{s.title}</h3>
                  <p className="year__place">{s.place}</p>
                  {s.tasks && (
                    <ul className="points">
                      {s.tasks.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
