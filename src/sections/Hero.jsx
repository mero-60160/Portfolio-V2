import omer from '../assets/omer.webp';
import Word from '../components/Word';

export default function Hero() {
  return (
    <section id="accueil" className="hero band band--bleu" data-scene data-band>
      <div className="pin">
        <h1 className="sr">Ömer Atici, développeur fullstack</h1>
        <div className="hero__name" aria-hidden="true">
          <Word as="p">Ömer</Word>
          <Word as="p" className="hero__last">
            Atici
          </Word>
        </div>
        <img className="hero__photo" src={omer} width="1200" height="1800" alt="Portrait d’Ömer Atici" data-portrait />
        <i className="hero__drop" data-glass="drop" />
        <i className="hero__dot" data-glass2="drop" />
        <div className="hero__foot">
          <p>Développeur fullstack, en route vers la data, l’IA et le cloud.</p>
          <div className="hero__cta">
            <p>Je cherche un stage de 2 à 6 mois pour 2026/27, partout en France.</p>
            <a className="button" href="#projets">
              Voir les projets
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
