export const C = {
  bg: '#FAF8F5',
  card: '#FFFFFF',
  ink: '#1F2430',
  muted: '#6B7280',
  line: '#E7E2DA',
  accent: '#1E4E5F',
  danger: '#B4443A',
};

// Colores que el sistema asigna a los temas, en orden.
export const PALETTE = [
  '#4C6EF5', '#2FB380', '#F2A93B', '#EE6A5B',
  '#8B5CF6', '#22B8CF', '#E86A9A', '#64748B',
];

// Prioridades: urgente = hacer, importante = planear, no importante = delegar.
export const PRIORITIES = [
  { k: 'urgent', color: '#C0392B', label: 'urgent', action: 'doIt' },
  { k: 'important', color: '#B7791F', label: 'important', action: 'plan' },
  { k: 'low', color: '#5F7A8A', label: 'low', action: 'delegate' },
];
