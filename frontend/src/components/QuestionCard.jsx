import { motion } from 'framer-motion'
import { categoryMeta } from '../categories'

/** Enonce de la question, avec une animation d'entree a chaque changement. */
export default function QuestionCard({ question }) {
  const meta = categoryMeta(question.category)
  const Icon = meta.icon

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="panel panel-topline px-5 py-7 text-center sm:px-10 sm:py-9"
    >
      <span className="chip mx-auto mb-5" style={{ borderColor: `${meta.color}44` }}>
        <Icon size={13} style={{ color: meta.color }} />
        {meta.label}
      </span>

      <h2 className="mx-auto max-w-3xl text-balance font-display text-[22px] font-semibold leading-snug text-ink sm:text-[28px] lg:text-[32px]">
        {question.text}
      </h2>
    </motion.div>
  )
}
