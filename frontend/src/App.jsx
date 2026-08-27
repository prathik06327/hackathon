import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 text-gray-900">
      <h1 className="text-3xl font-semibold">Hackathon Frontend</h1>
      <p className="text-gray-500">React + Vite + Tailwind, ready to build on.</p>
      <button
        type="button"
        onClick={() => setCount((c) => c + 1)}
        className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 transition"
      >
        Count is {count}
      </button>
    </div>
  )
}

export default App
