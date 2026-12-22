import { useId } from 'react'

/**
 * Huit avatars SVG originaux, dessines a la main.
 * Chaque avatar est une forme geometrique differente avec ses couleurs.
 */
export const AVATARS = [
  { id: 'bolt', label: 'Éclair', from: '#8B5CF6', to: '#3B82F6' },
  { id: 'core', label: 'Noyau', from: '#22D3EE', to: '#3B82F6' },
  { id: 'prism', label: 'Prisme', from: '#A78BFA', to: '#F472B6' },
  { id: 'orbit', label: 'Orbite', from: '#10D9A0', to: '#22D3EE' },
  { id: 'nova', label: 'Nova', from: '#FFB547', to: '#FF5263' },
  { id: 'pulse', label: 'Pulsar', from: '#3B82F6', to: '#A78BFA' },
  { id: 'vortex', label: 'Vortex', from: '#8B5CF6', to: '#22D3EE' },
  { id: 'cipher', label: 'Chiffre', from: '#64748B', to: '#A78BFA' },
]

const SHAPES = {
  bolt: <path d="M26 6 L11 25 H21 L18 38 L33 19 H23 Z" />,
  core: (
    <>
      <circle cx="22" cy="22" r="7" />
      <circle cx="22" cy="22" r="13" fill="none" strokeWidth="2.2" stroke="currentColor" opacity="0.5" />
    </>
  ),
  prism: <path d="M22 7 L37 33 H7 Z" />,
  orbit: (
    <>
      <circle cx="22" cy="22" r="6" />
      <ellipse cx="22" cy="22" rx="15" ry="6.5" fill="none" strokeWidth="2.2" stroke="currentColor" opacity="0.55" transform="rotate(-28 22 22)" />
    </>
  ),
  nova: <path d="M22 5 L26.5 17.5 L39 22 L26.5 26.5 L22 39 L17.5 26.5 L5 22 L17.5 17.5 Z" />,
  pulse: (
    <>
      <rect x="9" y="19" width="5" height="6" rx="1.5" />
      <rect x="17" y="12" width="5" height="20" rx="1.5" />
      <rect x="25" y="16" width="5" height="13" rx="1.5" />
      <rect x="32" y="20" width="5" height="5" rx="1.5" />
    </>
  ),
  vortex: (
    <path
      d="M22 8 a14 14 0 1 1 -9.9 4.1"
      fill="none"
      strokeWidth="5"
      stroke="currentColor"
      strokeLinecap="round"
    />
  ),
  cipher: (
    <>
      <rect x="11" y="11" width="9" height="9" rx="2" />
      <rect x="24" y="11" width="9" height="9" rx="2" opacity="0.55" />
      <rect x="11" y="24" width="9" height="9" rx="2" opacity="0.55" />
      <rect x="24" y="24" width="9" height="9" rx="2" />
    </>
  ),
}

const SIZES = { xs: 28, sm: 34, md: 44, lg: 60, xl: 86 }

export default function Avatar({ id = 'bolt', size = 'md', ring = false, className = '' }) {
  const avatar = AVATARS.find((item) => item.id === id) ?? AVATARS[0]
  const pixels = SIZES[size] ?? size
  // useId garantit un identifiant unique : deux avatars identiques sur la
  // meme page ne peuvent pas se voler leur degrade SVG.
  const gradientId = `av-${avatar.id}-${useId().replace(/:/g, '')}`

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl ${
        ring ? 'ring-2 ring-purple/70 ring-offset-2 ring-offset-night' : ''
      } ${className}`}
      style={{
        width: pixels,
        height: pixels,
        background: `linear-gradient(140deg, ${avatar.from}22, ${avatar.to}14)`,
        border: `1px solid ${avatar.from}44`,
      }}
      title={avatar.label}
    >
      <svg viewBox="0 0 44 44" width={pixels * 0.62} height={pixels * 0.62} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={avatar.from} />
            <stop offset="100%" stopColor={avatar.to} />
          </linearGradient>
        </defs>
        <g fill={`url(#${gradientId})`} style={{ color: avatar.to }}>
          {SHAPES[avatar.id]}
        </g>
      </svg>
    </span>
  )
}
