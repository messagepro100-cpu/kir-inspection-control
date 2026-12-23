import { useState } from 'react'
import Header from './components/Header.jsx'
import InspectionCard from './components/InspectionCard.jsx'
import './App.css'

const inspections = [
  { registrationNumber: 'L-101', category: 'Лифт', nonconformityCount: 2 },
  { registrationNumber: 'L-102', category: 'Лифт', nonconformityCount: 0 },
  { registrationNumber: 'A-201', category: 'Аттракцион', nonconformityCount: 3 },
  { registrationNumber: 'E-301', category: 'Эскалатор', nonconformityCount: 1 },
]

// Выводит заголовок реестра и карточки всех объектов.
export default function App() {
  const [showObjects, setShowObjects] = useState(true)

  return (
    <main className="min-h-screen bg-surface px-4 py-8 sm:px-8">
      <section className="mx-auto max-w-5xl">
        <Header
          title="Реестр объектов инспекции на React"
         subtitle="ТОО «Качество и Результат» — реестр объектов инспекции"
        />
        <button
          type="button"
          className="mb-4 min-h-11 rounded-lg bg-primary px-4 py-2 font-medium text-surface"
          aria-expanded={showObjects}
          onClick={() => setShowObjects(visible => !visible)}
        >
          {showObjects ? 'Скрыть объекты' : 'Показать объекты'}
        </button>
        {showObjects && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inspections.map((inspection) => (
              <InspectionCard
                key={inspection.registrationNumber}
                registrationNumber={inspection.registrationNumber}
                category={inspection.category}
                nonconformityCount={inspection.nonconformityCount}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
