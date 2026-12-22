import { personalInfo } from '../data/portfolio';

const FACTS = [
  ['Âge', `${personalInfo.age} ans`],
  ['Base', personalInfo.location],
  ['Mobilité', 'Toute la France, permis B'],
  ['Formation', 'Bac+3 Chef de projet Développement & Data, La Manu'],
  ['Recherche', 'Stage de 2 à 6 mois, 2026/27'],
];

export default function Profile() {
  return (
    <section id="profil" className="profile wrap" data-tone="nuit">
      <div className="profile__face" data-matter="portrait" role="img" aria-label="Portrait d’Ömer Atici, dessiné par des milliers de grains en 3D">
        <img className="plain" src="/photo.jpg" alt="" loading="lazy" />
      </div>
      <div className="profile__text">
        <h2 className="big">J’ai appris à construire des applications web. Maintenant, j’avance vers la data, l’IA et le cloud.</h2>
        <p>
          Développeur fullstack de formation, je poursuis un Bac+3 Chef de projet Développement & Data à La Manu, à Amiens. Je m’y forme à l’ingénierie et à l’analyse de données,
          et j’y renforce ma gestion de projet.
        </p>
        <p>Ce que j’apporte à une équipe : de la polyvalence, de la curiosité et l’envie d’apprendre.</p>
        <dl className="facts">
          {FACTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
