import crmDevis from "../assets/crm-devis.webp";
import crmTableau from "../assets/crm-tableau.webp";
import lockerOuvert from "../assets/locker-ouvert.webp";
import lockerVerrouille from "../assets/locker-verrouille.webp";
import monitoringAlerte from "../assets/monitoring-alerte.webp";
import monitoringNormal from "../assets/monitoring-normal.webp";
import onsetAccueil from "../assets/onset-accueil.webp";
import onsetSeance from "../assets/onset-seance.webp";

const birthDate = "07/12/2003";

/** Âge en années révolues, à partir d'une date « jj/mm/aaaa ». */
function ageFrom(date, today = new Date()) {
  const [day, month, year] = date.split("/").map(Number);
  const beforeBirthday = today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  return today.getFullYear() - year - (beforeBirthday ? 1 : 0);
}

export const personalInfo = {
  age: ageFrom(birthDate),
  location: "Amiens, France",
  phone: "07 66 26 59 54",
  email: "atc.pro@myyahoo.com",
  linkedin: { url: "https://linkedin.com/in/omer-atici", value: "Ömer Atici" },
  github: { url: "https://github.com/mero-60160", value: "mero-60160" },
};

export const experiences = [
  {
    role: "Développeur Web Fullstack — Stage",
    company: "Opium Digital · Paris",
    dates: "Fév. 2024 – Mai 2024",
    order: 2024.1,
    tasks: [
      "Conception et déploiement d'interfaces utilisateur interactives en JavaScript, fidélité 100% aux maquettes graphiques.",
      "Création et maintenance de bases de données SQL/NoSQL et gestion des flux serveurs via API REST.",
      "Implémentation systématique de tests unitaires et fonctionnels, réduisant les bugs en production.",
      "Collaboration Agile intensive, utilisation de Git et participation aux réunions de suivi.",
    ],
  },
  {
    role: "Conseiller de Vente — Stage Erasmus+",
    company: "celio* · La Valette, Malte",
    dates: "Mai 2023 – Juin 2023",
    order: 2023.4,
    tasks: [
      "Accueil, accompagnement et conseil client en anglais au sein d'une équipe multiculturelle.",
      "Gestion des flux de marchandises, encaissement et participation au merchandising visuel de la boutique.",
    ],
  },
  {
    role: "Stagiaire en Agence Immobilière",
    company: "Stéphane Plaza Immobilier · Persan",
    dates: "2021 & 2022 (2 × 2 sem.)",
    order: 2021.5,
    tasks: [
      "Accueil physique et téléphonique de la clientèle, accompagnement lors des visites de biens.",
      "Aide à la prospection terrain, gestion administrative et mise à jour des annonces en vitrine.",
    ],
  },
];

// `shots` : les captures affichées dans le bloc de verre, avec leur taille en pixels.
export const projects = [
  {
    id: "crm",
    name: "CRM M-Atici",
    subtitle: "Gestion commerciale fullstack",
    tech: ["React", "Node.js", "PostgreSQL", "Prisma"],
    site: "/crm/",
    action: "Ouvrir la démo",
    shots: [
      { src: crmTableau, label: "Tableau de bord", w: 1800, h: 1125 },
      { src: crmDevis, label: "Liste des devis", w: 1800, h: 1125 },
    ],
    points: [
      "Application : Gestion des clients, devis et factures en React et Node.js.",
      "Backend & API : API REST Express.js, validation Zod et génération de PDF.",
      "Base de données : PostgreSQL avec Prisma ORM, migrations et seeding.",
      "Sécurité : Authentification JWT, mots de passe hachés (Bcrypt) et RGPD.",
      "Tableau de bord : Chiffre d'affaires, statut des devis et filtres dynamiques.",
    ],
  },
  {
    id: "monitoring",
    name: "Monitoring",
    subtitle: "Surveillance et alertes de services",
    tech: ["Prometheus", "Grafana", "AlertManager"],
    site: "/monitoring/",
    action: "Ouvrir la démo simulée",
    shots: [
      { src: monitoringNormal, label: "Tout va bien", w: 1800, h: 1125 },
      { src: monitoringAlerte, label: "Alertes en cours", w: 1800, h: 1125 },
    ],
    points: [
      "Déploiement de Prometheus, Grafana et AlertManager pour assurer une haute disponibilité des services.",
      "Tableaux de bord Grafana personnalisés avec alertes automatisées sur seuils critiques.",
    ],
  },
  {
    id: "mac-locker",
    name: "Mac-Locker",
    subtitle: "Verrouiller son Mac depuis son iPhone",
    tech: ["FastAPI", "SwiftUI", "WebSocket", "Docker"],
    site: "/mac-locker/",
    action: "Ouvrir la démo simulée",
    shots: [
      { src: lockerOuvert, label: "Session ouverte", w: 1800, h: 1125 },
      { src: lockerVerrouille, label: "Mac verrouillé", w: 1800, h: 1125 },
    ],
    points: [
      "Architecture 3 piliers : iPhone (télécommande), serveur relais et agent macOS pour un contrôle instantané.",
      "WebSockets bidirectionnels pour une latence minimale : le Mac se verrouille à distance en quelques millisecondes.",
      "Infrastructure conteneurisée avec Docker, gestion rigoureuse des secrets et roadmap JWT.",
    ],
  },
  {
    id: "onset",
    name: "ONSET",
    subtitle: "Suivi de musculation entre amis",
    tech: ["React", "TypeScript", "Supabase", "PWA"],
    site: "https://onset-muscu.pages.dev",
    action: "Ouvrir l'application",
    shots: [
      { src: onsetAccueil, label: "Accueil", w: 520, h: 1063 },
      { src: onsetSeance, label: "Séance", w: 520, h: 1063 },
    ],
    points: [
      "Application installable : Séances, records, amis et défis sur iPhone et Android, même quand le réseau coupe en pleine séance.",
      "Base de données & Sécurité : PostgreSQL avec Supabase, et des règles d'accès sur chaque table pour protéger les données de chacun.",
      "Mise en ligne : Vérifications avec GitHub Actions et publication sur Cloudflare Pages à chaque mise à jour.",
    ],
  },
];

export const formations = [
  {
    degree: "Bac+3 — Chef de projet Développement & Data",
    school: "La Manu — Amiens",
    years: "2026 – 2027",
    order: 2026.7,
    current: true,
  },
  {
    degree: "Bachelor Bac+3 — Architecte des Systèmes d'Information",
    school: "ECOLE-IT — Amiens",
    years: "2025 – 2026",
    order: 2025.7,
  },
  {
    degree: "Administrateur Système et Réseaux",
    school: "ETNA — Ivry-sur-Seine",
    years: "2024 – 2025",
    order: 2024.7,
  },
  {
    degree: "Titre Professionnel Bac+2 — Développeur Web & Web Mobile (DWWM)",
    school: "SJT — Nogent-sur-Oise",
    years: "2023 – 2024",
    order: 2023.7,
  },
  {
    degree: "Bac Pro Vente — Option B",
    school: "Lycée Amyot d'Inville — Senlis",
    years: "2021 – 2023",
    order: 2021.7,
  },
];

// Une pastille de verre par outil, rangées par catégorie
export const skills = [
  { title: "Data & IA", items: ["Python", "Big Data", "IA", "MCD / MLD", "Cloud"] },
  { title: "Frontend", items: ["React", "TypeScript", "Vue.js", "JavaScript ES6+", "HTML5 / CSS3"] },
  { title: "Backend", items: ["Node.js", "Express", "PHP", "Prisma ORM", "API REST"] },
  { title: "Bases de données", items: ["PostgreSQL", "MySQL", "MongoDB", "Heidi SQL"] },
  { title: "Cloud & DevOps", items: ["Docker", "Docker Desktop", "CI/CD", "Prometheus", "Grafana"] },
  { title: "Outils & gestion", items: ["VS Code", "Fork", "Antigravity", "Word", "Figma", "Canva", "Trello", "Teams"] },
];

export const languages = [
  { name: "Français", level: "Courant" },
  { name: "Anglais", level: "Intermédiaire" },
  { name: "Turc", level: "Courant" },
  { name: "Kurde", level: "Courant" },
];

export const centres = {
  veille: ["Hacker News", "Medium", "GitHub"],
  cinema: ["Fantastique", "Action", "Horreur"],
  sports: ["Football", "Boxe Anglaise", "Boxe Française", "Randonnée"],
  softskills: ["Autonomie", "Esprit d'équipe", "Rigueur", "Adaptabilité", "Curiosité technique"],
};

// `at` = longitude, latitude
export const travels = [
  { name: "Malte", at: [14.4, 35.9] },
  { name: "Turquie", at: [33, 39] },
  { name: "Rhodes", at: [28, 36.2] },
  { name: "Bosnie", at: [17.8, 44.2] },
  { name: "Croatie", at: [16.4, 45.4] },
  { name: "Belgique", at: [4.6, 50.6] },
  { name: "Allemagne", at: [10.4, 51.1] },
];

// La phrase du profil, ligne par ligne. Le français est sur la page, les autres langues se lisent à travers le verre.
export const statement = [
  { code: "fr", name: "Français", lines: [["J’ai appris à", "construire"], ["des applications", "web."], ["Maintenant,", "j’avance vers"], ["la data, l’IA", "et le cloud."]] },
  { code: "en", name: "English", lines: [["I learned", "to build"], ["web", "applications."], ["Now I’m moving", "towards"], ["data, AI", "and the cloud."]] },
  { code: "tr", name: "Türkçe", lines: [["Web uygulamaları", "geliştirmeyi"], ["öğrendim.", "Şimdi"], ["veri, yapay zekâ", "ve bulut"], ["alanlarına", "yöneliyorum."]] },
  { code: "ku", name: "Kurdî", lines: [["Ez fêrî çêkirina", "sepanên"], ["webê bûm.", "Niha ez"], ["ber bi dane,", "hişê çêkirî"], ["û cloudê", "ve diçim."]] },
];
