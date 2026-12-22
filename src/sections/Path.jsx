import Word from '../components/Word';
import { experiences, formations } from '../data/portfolio';

const STEPS = [
  ...formations.map((f) => ({ ...f, kind: 'Études', title: f.degree.replace(' — ', ', '), place: f.school.replace(' — ', ', '), when: f.years })),
  ...experiences.map((x) => ({ ...x, kind: 'En entreprise', title: x.role.replace(/ — Stage(.*)/, ' (stage$1)'), place: x.company.replace(' · ', ', '), when: x.dates })),
].sort((a, b) => b.order - a.order);

const YEARS = [...new Set(STEPS.map((s) => Math.floor(s.order)))].map((year) => ({ year, steps: STEPS.filter((s) => Math.floor(s.order) === year) }));

export default function Path() {
  return (
    <section id="parcours" className="path band band--bleu" data-scene data-band style={{ '--dives': YEARS.length, '--steps': STEPS.length }}>
      <div className="pin">
        <h2 className="sr">Parcours</h2>
        <ol>
          {YEARS.map(({ year, steps }, i) => (
            <li key={year} className={`year band band--${year}`} data-level>
              <p className="sr">{year}</p>
              <Word as="p" aria-hidden="true">
                <span>
                  2<span data-zero>0</span>
                </span>
                <span>
                  {year - 2000}
                  {i === 0 && <i className="path__drop" data-glass="drop" />}
                </span>
              </Word>
              <button type="button" className="year__dive" aria-label={i + 1 < YEARS.length ? `Voir ${YEARS[i + 1].year}` : 'Voir les outils'} />
              <div className="year__steps">
                {steps.map((s) => (
                  <article key={s.title} className="step">
                    <p className="step__when">
                      {s.kind}, {s.when}
                      {s.current && ' (en cours)'}
                    </p>
                    <h3>{s.title}</h3>
                    <p>{s.place}</p>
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
      </div>
    </section>
  );
}
