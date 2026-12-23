import { useState } from 'react'
import Header from './components/Header.jsx'
import InspectionForm from './components/InspectionForm.jsx'
import InspectionCard from './components/InspectionCard.jsx'
import './App.css'

const initialInspections = [
  { registrationNumber: 'L-101', category: 'Лифт', nonconformityCount: 2 },
  { registrationNumber: 'L-102', category: 'Лифт', nonconformityCount: 0 },
  { registrationNumber: 'A-201', category: 'Аттракцион', nonconformityCount: 3 },
  { registrationNumber: 'E-301', category: 'Эскалатор', nonconformityCount: 1 },
]

// Выводит заголовок реестра и карточки всех объектов.
export default function App() {
  const [inspections, setInspections] = useState(initialInspections)
  const [showObjects, setShowObjects] = useState(true)
  const total = inspections.reduce((sum, item) => sum + item.nonconformityCount, 0)

  // Добавляет объект в конец реестра.
  function addInspection(inspection) {
    setInspections(previous => [...previous, inspection])
  }

  // Удаляет объект по регистрационному номеру.
  function deleteInspection(registrationNumber) {
    setInspections(previous =>
      previous.filter(inspection => inspection.registrationNumber !== registrationNumber)
    )
  }

  return (
    <main className="min-h-screen bg-surface px-4 py-8 sm:px-8">
      <section className="mx-auto max-w-5xl">
        <Header
          title="Реестр объектов инспекции на React"
         subtitle="ТОО «Качество и Результат» — реестр объектов инспекции"
        />
        <InspectionForm inspections={inspections} onAdd={addInspection} />
        <div aria-live="polite" className="mb-4 flex flex-wrap gap-x-6 gap-y-2 font-medium text-primary">
          <p>Всего объектов: {inspections.length}</p>
          <p>Всего несоответствий: {total}</p>
        </div>
        <button
          type="button"
          className="mb-4 min-h-11 rounded-lg bg-primary px-4 py-2 font-medium text-surface"
          aria-expanded={showObjects}
          onClick={() => setShowObjects(visible => !visible)}
        >
          {showObjects ? 'Скрыть объекты' : 'Показать объекты'}
        </button>
        {showObjects && (
          <div className="grid gap-4 wrap-anywhere sm:grid-cols-2 lg:grid-cols-3">
            {inspections.map((inspection) => (
              <InspectionCard
                key={inspection.registrationNumber}
                registrationNumber={inspection.registrationNumber}
                category={inspection.category}
                nonconformityCount={inspection.nonconformityCount}
                onDelete={deleteInspection}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
