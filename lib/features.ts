// Endpoint Premium SportSRC; aktifkan hanya setelah berlangganan (api-standards.md §8.2, roadmap.md Fase 6).
export const FEATURES = {
  standings: false,
  lineups: false,
  stats: false,
  incidents: false,
  h2h: false,
  allScores: false,
} as const;
