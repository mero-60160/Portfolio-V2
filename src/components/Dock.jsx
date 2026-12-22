import { useEffect, useState } from 'react';

const LINKS = [
  { id: 'profil', label: 'Profil' },
  { id: 'projets', label: 'Projets' },
  { id: 'parcours', label: 'Parcours' },
  { id: 'outils', label: 'Outils' },
  { id: 'contact', label: 'Contact' },
];

export default function Dock() {
  const [active, setActive] = useState('');

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.dataset.dock ?? e.target.id)),
      { root: document, rootMargin: '-50% 0px -49% 0px' },
    );
    document.querySelectorAll('main > section').forEach((s) => seen.observe(s));
    return () => seen.disconnect();
  }, []);

  return (
    <nav className="dock" aria-label="Navigation principale">
      {LINKS.map((l) => (
        <a key={l.id} href={`#${l.id}`} aria-current={active === l.id ? 'true' : undefined}>
          {l.label}
        </a>
      ))}
    </nav>
  );
}
