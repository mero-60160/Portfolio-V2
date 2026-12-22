import { useEffect, useRef, useState } from 'react';

const LINKS = [
  { id: 'profil', label: 'Profil' },
  { id: 'projets', label: 'Projets' },
  { id: 'parcours', label: 'Parcours' },
  { id: 'outils', label: 'Outils' },
  { id: 'contact', label: 'Contact' },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const bar = useRef(null);

  // Texte clair ou foncé selon la section dessous. Avec le verre, c'est story.js qui le règle.
  useEffect(() => {
    const read = () => {
      if (document.documentElement.classList.contains('gl')) return;
      const band = [...document.querySelectorAll('[data-band], [data-level]')].findLast((b) => b.getBoundingClientRect().top <= 44);
      const [r, g, b] = getComputedStyle(band ?? document.body).color.match(/\d+/g).map(Number);
      bar.current.dataset.tone = Math.min(r, g, b) > 200 ? 'clair' : 'fonce';
    };
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <header className={open ? 'nav is-open' : 'nav'} ref={bar} data-nav data-tone="clair">
      <a className="nav__home" href="#accueil" onClick={() => setOpen(false)}>
        Ömer Atici
      </a>
      <button className="nav__toggle" type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? 'Fermer' : 'Menu'}
      </button>
      <nav id="menu" className="nav__links" aria-label="Navigation principale">
        {LINKS.map((l) => (
          <a key={l.id} href={`#${l.id}`} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
