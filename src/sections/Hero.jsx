import Elastic from '../components/Elastic';

export default function Hero() {
  return (
    <section id="accueil" className="hero" data-tone="nuit">
      <h1 className="poster" aria-label="Ömer Atici">
        <span className="poster__row" aria-hidden="true">
          {/* Sur grand écran, le Ö du nom est l'objet en matière lui-même */}
          <span className="poster__o" data-matter="umlaut" />
          <Elastic text="ÖMER" className="poster__full" fill />
          <Elastic text="MER" className="poster__rest" fill />
        </span>
        <span className="poster__row" aria-hidden="true">
          <Elastic text="ATICI" fill />
        </span>
      </h1>
      <div className="hero__foot">
        <p>
          Développeur fullstack, en route vers la data, l’IA et le cloud. Je cherche un stage de 2 à 6 mois pour 2026/27, partout en France.
        </p>
        <div className="actions">
          <a className="button" href="#projets">
            Voir les projets
          </a>
          <a className="link" href="#contact">
            Me contacter
          </a>
        </div>
      </div>
    </section>
  );
}
