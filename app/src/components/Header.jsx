// Выводит заголовок и подзаголовок страницы.
export default function Header({ title, subtitle }) {
  return (
    <header className="mb-6 text-primary">
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-2 text-base">{subtitle}</p>
    </header>
  )
}
