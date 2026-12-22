/** Etat vide illustre, utilise quand il n'y a encore aucune donnee. */
export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative mb-6">
        <span className="absolute inset-0 rounded-2xl bg-purple/15 blur-2xl" />
        <span className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-line bg-elevated">
          {Icon && <Icon size={30} className="text-purple-soft" />}
        </span>
        {/* Decor geometrique discret */}
        <svg className="absolute -right-10 -top-6 opacity-40" width="60" height="60" viewBox="0 0 60 60">
          <path d="M30 4 L52 30 L30 56 L8 30 Z" fill="none" stroke="#25304A" strokeWidth="1" />
        </svg>
      </div>

      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
