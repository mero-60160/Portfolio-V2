/** Vrai si le visiteur a demandé moins d'animations dans les réglages de son appareil. */
export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
