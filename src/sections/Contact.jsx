import { useState } from 'react';
import { personalInfo } from '../data/portfolio';

export default function Contact() {
  const [typed, setTyped] = useState('');
  const [copied, setCopied] = useState(false);
  const company = typed.trim();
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
    <section id="contact" className="contact band band--bleu" data-scene data-band>
      <div className="pin">
        <div className="contact__grid">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              window.location.href = mail;
            }}
          >
            <h2>
              <label htmlFor="entreprise">Un stage de 2 à 6 mois chez</label>
              <input
                id="entreprise"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                maxLength={26}
                placeholder="votre entreprise ?"
                autoComplete="organization"
                spellCheck="false"
              />
            </h2>
            <div className="actions">
              <button className="button" type="submit">
                {company ? `Écrire à Ömer pour ${company}` : 'M’écrire un email'}
              </button>
              <button className="link" type="button" onClick={copy}>
                <span aria-live="polite">{copied ? 'Adresse copiée' : 'Copier l’adresse'}</span>
              </button>
            </div>
          </form>
          <dl className="contact__links">
            <div>
              <dt>Email</dt>
              <dd>
                <a href={mail}>{personalInfo.email}</a>
              </dd>
            </div>
            <div>
              <dt>Téléphone</dt>
              <dd>
                <a href={`tel:${personalInfo.phone.replace(/\s/g, '')}`}>{personalInfo.phone}</a>
              </dd>
            </div>
            <div>
              <dt>LinkedIn</dt>
              <dd>
                <a href={personalInfo.linkedin.url} target="_blank" rel="noopener noreferrer">
                  {personalInfo.linkedin.value}
                </a>
              </dd>
            </div>
            <div>
              <dt>GitHub</dt>
              <dd>
                <a href={personalInfo.github.url} target="_blank" rel="noopener noreferrer">
                  {personalInfo.github.value}
                </a>
              </dd>
            </div>
          </dl>
        </div>
        <p className="word contact__name" data-word="" aria-hidden="true">
          <span data-letter="">Ö</span>mer
        </p>
        <i data-glass="dot" data-side="right" />
        <i data-glass2="dot" data-side="left" />
      </div>
    </section>
  );
}
