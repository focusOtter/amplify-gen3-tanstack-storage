import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { backend } from '#/lib/backend'

export const Route = createFileRoute('/')({ ssr: false, component: Home })

type StoredFile = { key: string; name: string; size: number; lastModified: string | null; url: string }

function Home() {
  const [email, setEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    backend.auth.getSession().then(({ data }) => {
      setEmail(data?.session?.user?.email ?? null)
      setLoading(false)
    })
  }, [])

  useEffect(refresh, [refresh])

  return (
    <main className="page">
      <h1>Anna&apos;s Dog Grooming Photos</h1>
      <p className="muted">TanStack Start on Amplify Gen 3: built-in auth, S3 uploads through API routes.</p>
      {loading ? <p className="muted">Loading…</p> : email ? <Files email={email} onSignOut={refresh} /> : <AuthForm onSignedIn={refresh} />}
    </main>
  )
}

function AuthForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    const { error } =
      mode === 'signUp'
        ? await backend.auth.signUp.email({ email, password, name: String(form.get('name') || email) })
        : await backend.auth.signIn.email({ email, password })
    if (error) setError(error.message ?? 'Something went wrong')
    else onSignedIn()
  }

  return (
    <form onSubmit={submit} className="card">
      <h2>{mode === 'signIn' ? 'Sign in' : 'Create an account'}</h2>
      {mode === 'signUp' && <input name="name" placeholder="Your name" />}
      <input name="email" type="email" required placeholder="Email" />
      <input name="password" type="password" required minLength={8} placeholder="Password" />
      {error && <p className="error">{error}</p>}
      <button type="submit">{mode === 'signIn' ? 'Sign in' : 'Sign up'}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
        {mode === 'signIn' ? 'New here? Create an account' : 'Have an account? Sign in'}
      </button>
    </form>
  )
}

function Files({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [files, setFiles] = useState<StoredFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch('/api/files')
    const body = await res.json()
    if (!res.ok) setError(body.error)
    else setFiles(body.files)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      const put = await fetch(body.url, { method: 'PUT', headers: { 'content-type': file.type }, body: file })
      if (!put.ok) throw new Error(`S3 upload failed (${put.status})`)
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(key: string) {
    const res = await fetch(`/api/files?key=${encodeURIComponent(key)}`, { method: 'DELETE' })
    if (!res.ok) setError((await res.json()).error)
    await load()
  }

  return (
    <section className="card wide">
      <div className="row">
        <span>
          Signed in as <strong>{email}</strong>
        </span>
        <button className="link" onClick={async () => { await backend.auth.signOut(); onSignOut() }}>
          Sign out
        </button>
      </div>
      <label className="upload">
        {busy ? 'Uploading…' : 'Upload a dog photo'}
        <input type="file" accept="image/*" onChange={upload} disabled={busy} className="visually-hidden" />
      </label>
      {error && <p className="error">{error}</p>}
      {files.length === 0 ? (
        <p className="muted">No photos yet.</p>
      ) : (
        <ul className="grid">
          {files.map((f) => (
            <li key={f.key}>
              <img src={f.url} alt={f.name} />
              <span title={f.name}>{f.name}</span>
              <button className="link" onClick={() => remove(f.key)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
