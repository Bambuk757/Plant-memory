import { EmptyState } from '../components/ui'

/** Temporary page used for routes that are not built yet. */
export default function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">{title}</h1>
      <EmptyState title="Эта страница ещё не готова" hint="Она будет сделана на следующем этапе." />
    </div>
  )
}
