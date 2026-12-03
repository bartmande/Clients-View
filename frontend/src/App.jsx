import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function App() {
  const [session, setSession] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [companies, setCompanies] = useState([])
  const [loadingCompanies, setLoadingCompanies] = useState(false)
  const [workspaceId, setWorkspaceId] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [website, setWebsite] = useState('')
  const [companyEmail, setCompanyEmail] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [searchText, setSearchText] = useState('')
  const [consentForms, setConsentForms] = useState({})
  const [webSearchTerm, setWebSearchTerm] = useState('')
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setCheckingSession(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
        setCheckingSession(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return

    async function loadCompanies() {
      setLoadingCompanies(true)
      setMessage('')
      

      const { data: membership, error: memberError } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', session.user.id)
        .limit(1)
        .maybeSingle()

      if (memberError || !membership) {
        setMessage(memberError?.message || 'Nie znaleziono Twojej przestrzeni.')
        setLoadingCompanies(false)
        return
      }

      setWorkspaceId(membership.workspace_id)

      const { data: workspace, error: workspaceError } = await supabase
        .from('workspaces')
        .select('name')
        .eq('id', membership.workspace_id)
        .single()

      const { data, error } = await supabase
        .from('companies')
        .select('id, name, category, city, email, consent_status')
        .eq('workspace_id', membership.workspace_id)
        .order('name')

      if (workspaceError || error) {
        setMessage(workspaceError?.message || error?.message)
      } else {
        setWorkspaceName(workspace.name)
        setCompanies(data)
      }

      setLoadingCompanies(false)
    }

    loadCompanies()
  }, [session])

  async function handleLogin(event) {
    event.preventDefault()
    setMessage('')

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setMessage(error.message)
  }

  async function handleAddCompany(event) {
  event.preventDefault()
  setMessage('')

  const { data, error } = await supabase
    .from('companies')
    .insert({
      workspace_id: workspaceId,
      created_by: session.user.id,
      name: companyName,
      category: category || null,
      city: city || null,
      website: website || null,
      email: companyEmail || null,
      source_url: sourceUrl || null,
    })
    .select('id, name, category, city, email, consent_status')
    .single()

  if (error) {
    setMessage(error.message)
    return
  }

  setCompanies((current) =>
    [...current, data].sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  )
  setCompanyName('')
  setCategory('')
  setCity('')
  setWebsite('')
  setCompanyEmail('')
  setSourceUrl('')
  setMessage('Firma została zapisana.')
}
function updateConsentForm(companyId, field, value) {
  setConsentForms((current) => ({
    ...current,
    [companyId]: { ...current[companyId], [field]: value },
  }))
}

async function saveConsent(companyId, status) {
  const form = consentForms[companyId] || {}

  if (!form.at || !form.evidence?.trim()) {
    setMessage('Podaj datę i dowód uzyskanej zgody.')
    return
  }

  const { data, error } = await supabase
    .from('companies')
    .update({
      consent_status: status,
      consent_at: new Date(form.at).toISOString(),
      consent_evidence: form.evidence.trim(),
    })
    .eq('id', companyId)
    .select('id, consent_status, consent_at, consent_evidence')
    .single()

  if (error) {
    setMessage(error.message)
    return
  }

  setCompanies((current) =>
    current.map((company) =>
      company.id === companyId ? { ...company, ...data } : company
    )
  )
  setMessage('Zgoda została zapisana.')
}
function handleWebSearch(event) {
  event.preventDefault()
  const query = `${webSearchTerm.trim()} Polska kontakt e-mail`
  window.open(
    `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    '_blank',
    'noopener,noreferrer'
  )
}
  async function handleLogout() {
    await supabase.auth.signOut()
    setCompanies([])
    setWorkspaceName('')
  }

  const query = searchText.trim().toLocaleLowerCase('pl')
  const filteredCompanies = companies.filter((company) =>
  [company.name, company.category, company.city, company.email]
    .some((value) => value?.toLocaleLowerCase('pl').includes(query))
)

  if (checkingSession) return <main style={{ padding: 32 }}>Ładowanie…</main>

  if (!session) {
    return (
      <main style={{ maxWidth: 420, margin: '4rem auto', padding: '1rem', fontFamily: 'sans-serif' }}>
        <h1>Firmy eventowe</h1>
        <p>Zaloguj się do wspólnej bazy kontaktów.</p>
        <form onSubmit={handleLogin}>
          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              style={{ display: 'block', width: '100%', padding: 10, margin: '6px 0 16px' }}
            />
          </label>
          <label>
            Hasło
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              style={{ display: 'block', width: '100%', padding: 10, margin: '6px 0 16px' }}
            />
          </label>
          <button type="submit">Zaloguj się</button>
        </form>
        {message && <p>{message}</p>}
      </main>
    )
  }

  return (
    <main style={{ maxWidth: 900, margin: '2rem auto', padding: '1rem', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Firmy eventowe</h1>
          <p>{workspaceName || 'Twoja przestrzeń'} · {session.user.email}</p>
        </div>
        <button onClick={handleLogout}>Wyloguj</button>
      </header>
<form onSubmit={handleWebSearch} style={{ display: 'flex', gap: 8, margin: '20px 0' }}>
  <input
    value={webSearchTerm}
    onChange={(event) => setWebSearchTerm(event.target.value)}
    placeholder="np. agencja eventowa, catering, sala konferencyjna"
    required
    style={{ flex: 1, minWidth: 0, padding: 10 }}
  />
  <button type="submit">Szukaj w Google</button>
</form>
      <input
  type="search"
  placeholder="Szukaj w zapisanej liście: nazwa, kategoria, miasto…"
  value={searchText}
  onChange={(event) => setSearchText(event.target.value)}
  style={{ width: '100%', maxWidth: 500, boxSizing: 'border-box', padding: 10 }}
/>

      <form
  onSubmit={handleAddCompany}
  style={{
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
    margin: '24px 0',
  }}
>
  <input placeholder="Nazwa firmy" value={companyName}
    onChange={(e) => setCompanyName(e.target.value)} required />
  <input placeholder="Kategoria, np. catering" value={category}
    onChange={(e) => setCategory(e.target.value)} />
  <input placeholder="Miasto" value={city}
    onChange={(e) => setCity(e.target.value)} />
  <input placeholder="Strona WWW" value={website}
    onChange={(e) => setWebsite(e.target.value)} />
  <input placeholder="E-mail" type="email" value={companyEmail}
    onChange={(e) => setCompanyEmail(e.target.value)} />
  <input placeholder="Źródło kontaktu (URL)" value={sourceUrl}
    onChange={(e) => setSourceUrl(e.target.value)} />
  <button type="submit">Dodaj firmę</button>
</form>

      <h2>Firmy</h2>
      {loadingCompanies && <p>Ładowanie firm…</p>}
      {message && <p role="alert">{message}</p>}
      {!loadingCompanies && !message && companies.length === 0 && (
        <p>Brak firm w tej przestrzeni. W kolejnym kroku dodamy formularz.</p>
      )}
      <ul>
        {filteredCompanies.map((company) => (
  <li key={company.id} style={{ marginBottom: 20 }}>
    <strong>{company.name}</strong>
    {' — '}{company.category || 'bez kategorii'}
    {company.city && `, ${company.city}`}
    {company.email && ` · ${company.email}`}
    {` · zgoda: ${company.consent_status}`}

    {company.consent_status !== 'granted' && (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <label>
          Data i godzina zgody
          <input
            type="datetime-local"
            value={consentForms[company.id]?.at || ''}
            onChange={(event) =>
              updateConsentForm(company.id, 'at', event.target.value)
            }
          />
        </label>

        <label>
          Dowód zgody
          <input
            placeholder="np. formularz lub wiadomość"
            value={consentForms[company.id]?.evidence || ''}
            onChange={(event) =>
              updateConsentForm(company.id, 'evidence', event.target.value)
            }
          />
        </label>

        <button type="button" onClick={() => saveConsent(company.id, 'granted')}>
  Zapisz zgodę
</button>
<button type="button" onClick={() => saveConsent(company.id, 'refused')}>
  Zapisz odmowę
</button>
<button type="button" onClick={() => saveConsent(company.id, 'unsubscribed')}>
  Zapisz rezygnację
</button>
      </div>
    )}
  </li>
))}
      </ul>
    </main>
  )
}

export default App