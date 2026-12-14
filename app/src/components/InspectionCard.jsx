// Показывает номер, категорию и количество несоответствий одного объекта.
export default function InspectionCard({ registrationNumber, category, nonconformityCount }) {
  return (
    <article className="rounded-xl border-t-4 border-primary bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-primary">{registrationNumber}</h2>
      <p className="mt-2">{category}</p>
      <p className="mt-4 font-medium">Несоответствия: {nonconformityCount}</p>
    </article>
  )
}
