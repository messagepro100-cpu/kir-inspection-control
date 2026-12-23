import { useState } from 'react'

const emptyForm = { registrationNumber: '', category: '', nonconformityCount: '' }
const fields = [
  { name: 'registrationNumber', label: 'Регистрационный номер объекта', type: 'text' },
  { name: 'category', label: 'Категория объекта', type: 'text' },
  { name: 'nonconformityCount', label: 'Количество несоответствий', type: 'number' },
]

// Показывает форму и передаёт проверенный объект в реестр.
export default function InspectionForm({ inspections, onAdd }) {
  const [values, setValues] = useState(emptyForm)
  const [errors, setErrors] = useState({})

  // Обновляет поле и убирает его прежнюю ошибку.
  function handleChange(e) {
    const { name, value } = e.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: '' })
  }

  // Проверяет поля и очищает форму только после добавления.
  function handleSubmit(e) {
    e.preventDefault()
    const registrationNumber = values.registrationNumber.trim()
    const category = values.category.trim()
    const countText = values.nonconformityCount.trim()
    const nonconformityCount = Number(countText)
    const issues = {}

    if (!registrationNumber) {
      issues.registrationNumber = 'Введите регистрационный номер.'
    } else if (inspections.some(item =>
      item.registrationNumber.toUpperCase() === registrationNumber.toUpperCase()
    )) {
      issues.registrationNumber = 'Объект с таким номером уже есть.'
    }
    if (!category) {
      issues.category = 'Введите категорию объекта.'
    }
    if (!countText || Number.isNaN(nonconformityCount) ||
        !Number.isInteger(nonconformityCount) || nonconformityCount < 0) {
      issues.nonconformityCount = 'Введите целое число, равное нулю или больше.'
    } else if (!Number.isSafeInteger(nonconformityCount)) {
      issues.nonconformityCount = 'Введите число не больше 9 007 199 254 740 991.'
    }

    setErrors(issues)
    const firstError = Object.keys(issues)[0]
    if (firstError) {
      e.currentTarget.elements.namedItem(firstError).focus()
      return
    }
    onAdd({ registrationNumber, category, nonconformityCount })
    setValues(emptyForm)
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mb-6 rounded-xl bg-white p-4 text-primary shadow-sm sm:p-6">
      <h2 className="mb-4 text-xl font-bold">Добавить объект</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {fields.map(({ name, label, type }) => (
          <div key={name} className="flex min-w-0 flex-col">
            <label htmlFor={name} className="mb-2 font-medium">{label}</label>
            <input
              id={name}
              name={name}
              type={type}
              value={values[name]}
              onChange={handleChange}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? name + '-error' : undefined}
              className="min-h-11 w-full rounded-lg border border-primary px-4 py-2"
            />
            {errors[name] && (
              <p id={name + '-error'} role="alert" className="mt-2 text-sm font-medium">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
      </div>
      <button type="submit" className="mt-4 min-h-11 rounded-lg bg-primary px-4 py-2 font-medium text-surface">
        Добавить объект
      </button>
    </form>
  )
}
