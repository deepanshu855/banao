import './App.css'

export default function App() {
  const workspace = window.parent !== window && (document.referrer || window.location.ancestorOrigins?.[0])

  function askAssistant() {
    window.parent.postMessage({ channel: 'banao.preview', kind: 'open-assistant' }, new URL(workspace).origin)
  }

  return <main className="sheet">
    <header><img src="/banao-logo.svg" alt="बनाओ · Banao" /><span>WEBSITE PREVIEW</span></header>
    <section>
      <h1>What shall<br />we <em>build?</em></h1>
      <p>Describe the website you have in mind. The Banao assistant will build it here for you to preview.</p>
      {workspace && <button type="button" onClick={askAssistant}>Ask AI to build <span aria-hidden="true">↗</span></button>}
    </section>
  </main>
}
