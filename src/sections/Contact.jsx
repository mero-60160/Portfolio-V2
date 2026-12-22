import { useEffect, useRef, useState } from 'react';
import { greetings, personalInfo } from '../data/portfolio';
import { prefersStill } from '../motion.js';

export default function Contact() {
  const [typed, setTyped] = useState('');
  const [word, setWord] = useState('');
  const [hello, setHello] = useState(0);
  const [copied, setCopied] = useState(false);
  const stage = useRef(null);
  const company = typed.trim();

  // Sans saisie, la matière dit bonjour dans les quatre langues d'Ömer
  useEffect(() => {
    if (company || prefersStill()) return undefined;
    let timer;
    const seen = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => setHello((i) => (i + 1) % greetings.length), 3600);
    });
    seen.observe(stage.current);
    return () => {
      clearInterval(timer);
      seen.disconnect();
    };
  }, [company]);

  useEffect(() => {
    const timer = setTimeout(() => setWord(company), 260);
    return () => clearTimeout(timer);
  }, [company]);

  const subject = `Stage 2026/27${company ? ` chez ${company}` : ''}`;
  const mail = `mailto:${personalInfo.email}?subject=${encodeURIComponent(subject)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(personalInfo.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.location.href = mail;
    }
  };

  return (
    <section id="contact" className="contact wrap" data-tone="jour">
      <h2 className="sr">Contact</h2>
      <div className="contact__word" ref={stage} data-matter="word" data-word={(word || greetings[hello]).toUpperCase()} aria-hidden="true">
        <span className="plain">{word || greetings[0]}</span>
      </div>
      <div className="contact__grid">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            window.location.href = mail;
          }}
        >
          <label htmlFor="entreprise">Écrivez le nom de votre entreprise, la matière le dessine.</label>
          <input
            id="entreprise"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={26}
            placeholder="Votre entreprise"
            autoComplete="organization"
            spellCheck="false"
          />
          <div className="actions">
            <button className="button" type="submit">
              {company ? `Proposer un stage chez ${company}` : 'M’écrire un email'}
            </button>
            <button className="link" type="button" onClick={copy}>
              <span aria-live="polite">{copied ? 'Adresse copiée' : 'Copier l’adresse'}</span>
            </button>
          </div>
        </form>
        <ul className="contact__links">
          <li>
            <span>Email</span>
            <a href={mail}>{personalInfo.email}</a>
          </li>
          <li>
            <span>Téléphone</span>
            <a href={`tel:${personalInfo.phone.replace(/\s/g, '')}`}>{personalInfo.phone}</a>
          </li>
          <li>
            <span>LinkedIn</span>
            <a href={personalInfo.linkedin.url} target="_blank" rel="noopener noreferrer">
              {personalInfo.linkedin.value}
            </a>
          </li>
          <li>
            <span>GitHub</span>
            <a href={personalInfo.github.url} target="_blank" rel="noopener noreferrer">
              {personalInfo.github.value}
            </a>
          </li>
        </ul>
      </div>
      <footer>© {new Date().getFullYear()} Ömer Atici</footer>
    </section>
  );
}
