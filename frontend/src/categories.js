import {
  Atom,
  Clapperboard,
  Cpu,
  Globe2,
  Landmark,
  Layers,
  Lightbulb,
  Trophy,
} from 'lucide-react'

/** Identite visuelle de chaque categorie : icone, couleur et objet 3D. */
export const CATEGORY_META = {
  culture: { label: 'Culture générale', icon: Lightbulb, color: '#A78BFA', object: 'knot' },
  informatique: { label: 'Informatique', icon: Cpu, color: '#22D3EE', object: 'chip' },
  sciences: { label: 'Sciences', icon: Atom, color: '#10D9A0', object: 'atom' },
  geographie: { label: 'Géographie', icon: Globe2, color: '#3B82F6', object: 'globe' },
  histoire: { label: 'Histoire', icon: Landmark, color: '#FFB547', object: 'column' },
  sport: { label: 'Sport', icon: Trophy, color: '#FF5263', object: 'ball' },
  cinema: { label: 'Cinéma', icon: Clapperboard, color: '#F472B6', object: 'clapper' },
  all: { label: 'Toutes les catégories', icon: Layers, color: '#8B5CF6', object: 'question' },
}

export const DIFFICULTIES = [
  { id: 'facile', label: 'Facile', hint: 'Pour démarrer en douceur', color: '#10D9A0' },
  { id: 'moyen', label: 'Moyen', hint: 'Le bon équilibre', color: '#FFB547' },
  { id: 'difficile', label: 'Difficile', hint: 'Pour les experts', color: '#FF5263' },
]

export function categoryMeta(id) {
  return CATEGORY_META[id] ?? CATEGORY_META.all
}

export function difficultyMeta(id) {
  return DIFFICULTIES.find((item) => item.id === id) ?? DIFFICULTIES[1]
}
