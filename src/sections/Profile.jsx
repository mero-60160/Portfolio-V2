import { useState } from 'react';
import { personalInfo, statement } from '../data/portfolio';
import { tell } from '../glass/live.js';

const FACTS = [
  ['Âge', `${personalInfo.age} ans`],
  ['Base', `${personalInfo.location}, permis B`],
  ['Recherche', 'Stage de 2 à 6 mois en 2026/27, partout en France'],
];

/** Une ligne par idée. Sur petit écran, chaque ligne se coupe en deux au même endroit dans toutes les langues. */
function Lines({ lines }) {
  return lines.map(([a, b]) => (
    <span className="phrase__line" key={a}>
      <span>{a}</span> <span>{b}</span>
    </span>
  ));
}

export default function Profile() {
  const [lang, setLang] = useState('en');
  const [french, ...others] = statement;

  const choose = (code) => {
    tell({ lang: code });
    setLang(code);
  };

  return (
    <section id="profil" className="profile band band--blanc" data-scene data-band>
      <div className="pin">
        <div className="profile__stage">
          <h2 className="phrase" data-word="">
            <Lines lines={french.lines} />
          </h2>
          {others.map((s) => (
            <p key={s.code} className={lang === s.code ? 'phrase phrase--alt is-on' : 'phrase phrase--alt'} lang={s.code} data-word="" data-lang={s.code}>
              <Lines lines={s.lines} />
            </p>
          ))}
          <i className="profile__bar" data-glass="bar" />
        </div>
        <div className="profile__foot">
          <div className="profile__langs" role="group" aria-label="Langue lue à travers le verre">
            <p>À travers le verre, la phrase se lit en</p>
            <div className="chips">
              {others.map((s) => (
                <button key={s.code} type="button" lang={s.code} aria-pressed={lang === s.code} onClick={() => choose(s.code)}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <p>
            Je poursuis un Bac+3 Chef de projet Développement & Data à La Manu, à Amiens. J’apporte à une équipe de la polyvalence, de la curiosité et l’envie d’apprendre.
          </p>
          <dl className="facts">
            {FACTS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
