import { API_URL } from '../api/client'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'

const SAMPLES = ['sample.txt', 'sample.csv', 'report.pdf']

export default function Downloads() {
  usePageTitle('Downloads')
  const { toast } = useToast()

  const generate = () => {
    const blob = new Blob(['id,name\n1,Alpha\n2,Beta\n'], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'client-generated.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast('Client file generated', 'success')
  }

  return (
    <section>
      <h1>Downloads</h1>
      <h2>Server files</h2>
      <ul>
        {SAMPLES.map((f) => (
          <li key={f}>
            <a href={`${API_URL}/download/${f}`} download data-testid={`download-${f.replace('.', '-')}`}>
              {f}
            </a>
          </li>
        ))}
      </ul>
      <h2>Client-generated file</h2>
      <button type="button" data-testid="blob-download" onClick={generate}>
        Generate and download CSV
      </button>
    </section>
  )
}
