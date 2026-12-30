import { createQueriesController as after } from '@demo/after'
import { createQueriesController as before } from '@demo/before'
import { QueryClient, QueryObserver } from '@tanstack/query-core'
import { LitElement, css, html } from 'lit'

const factories = { before, after }
const selected = new URLSearchParams(location.search).get('variant')
const variants = Object.hasOwn(factories, selected)
  ? [selected]
  : ['before', 'after']
const cards = document.querySelector('#cards')
const status = document.querySelector('#status')
const countSelect = document.querySelector('#count')
const runButton = document.querySelector('#run')
const download = document.querySelector('#download')
const task = () => new Promise((resolve) => setTimeout(resolve, 0))
const assert = (value, message) => {
  if (!value) throw Error(message)
}
const fmt = (number) => number.toLocaleString('en-US')
const ms = (number) => (number < 0.001 ? '<0.001' : number.toFixed(3))
let hosts = {}
let lastRun
let busy = false
let runNumber = 0

class QueryList extends LitElement {
  static styles = css`
    :host {
      display: block;
      font:
        12px ui-monospace,
        monospace;
      color: #b9d4c3;
    }
    p {
      margin: 13px 0;
      display: flex;
      justify-content: space-between;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      max-height: 154px;
      overflow-y: auto;
      scrollbar-color: #4b6d58 #17211e;
    }
    li {
      display: flex;
      justify-content: space-between;
      padding: 7px 0;
      border-bottom: 1px solid #2a3d30;
    }
    li span:first-child {
      color: #7e9b87;
    }
  `
  constructor(variant = 'before', n = 100) {
    super()
    this.variant = variant
    this.n = n
    this.tick = 0
    this.renders = 0
    this.lastValue = n - 1
    this.client = new QueryClient()
    this.result = factories[variant](
      this,
      {
        queries: Array.from({ length: n }, (_, i) => ({
          queryKey: ['row', i],
          queryFn: () => i,
          initialData: i,
          staleTime: Infinity,
          gcTime: Infinity,
          retry: false,
        })),
      },
      this.client,
    )
  }
  render() {
    this.renders++
    const values = this.result()
    return html`<p>
        <span>Counter <b>${this.tick}</b></span
        ><span>${this.n} cached rows</span>
      </p>
      <ul>
        ${values.map((result, i) => html`<li><span>Query ${i + 1}</span><span>${result.data}</span></li>`)}
      </ul>`
  }
  async rerender() {
    this.tick++
    this.requestUpdate()
    await this.updateComplete
  }
  verify() {
    const rows = [...this.shadowRoot.querySelectorAll('li')]
    assert(rows.length === this.n, 'Rendered row count differs')
    assert(
      rows.every(
        (row, i) =>
          Number(row.lastElementChild.textContent) ===
          (i === this.n - 1 ? this.lastValue : i),
      ),
      'Rendered data differs',
    )
    assert(
      Number(this.shadowRoot.querySelector('b').textContent) === this.tick,
      'Counter differs',
    )
  }
  dispose() {
    this.remove()
    this.result.destroy()
    assert(
      this.client
        .getQueryCache()
        .getAll()
        .every((query) => query.getObserversCount() === 0),
      'Observer leaked',
    )
    this.client.clear()
  }
}
customElements.define('tracking-query-list', QueryList)

function card(variant) {
  const isAfter = variant === 'after'
  return `<article class="card ${variant}" id="${variant}">
    <div class="card-head"><div><h2>${isAfter ? 'After' : 'Before'}</h2><p class="sub">${isAfter ? 'Actual Lit adapter + local deduplication' : 'Actual Lit adapter · untouched baseline'}</p></div><span class="tag">${isAfter ? 'EXPERIMENTAL' : 'UPSTREAM BASELINE'}</span></div>
    <div class="metrics"><div class="metric"><span class="label">PROPERTY PASS · MEDIAN MS</span><strong data-property>—</strong><small data-property-detail>Run to measure</small></div><div class="metric"><span class="label">LIT UPDATE · MEDIAN MS</span><strong data-render>—</strong><small data-render-detail>DOM commit, not paint</small></div></div>
    <div class="counts"><span>trackProp · first data pass</span><b data-first>—</b><span>trackProp · repeated data pass</span><b data-repeat>—</b><span>trackProp · warm Lit update</span><b data-update>—</b></div>
    <div class="output-head"><span>LIVE QUERY OUTPUT · SCROLL FOR ALL ROWS</span><span data-verified>READY</span></div><div class="host-slot"></div>
  </article>`
}
function setBusy(value) {
  busy = value
  document.querySelectorAll('button, select').forEach((node) => {
    node.disabled = value
  })
  download.disabled = value || !lastRun
}
async function guarded(operation) {
  if (busy) return
  setBusy(true)
  try {
    await operation()
  } catch (error) {
    status.textContent = `Check failed: ${error.message}`
    console.error(error)
    throw error
  } finally {
    setBusy(false)
  }
}
async function reset() {
  Object.values(hosts).forEach((host) => host.dispose())
  hosts = {}
  lastRun = undefined
  const n = Number(countSelect.value)
  cards.classList.toggle('single', variants.length === 1)
  cards.innerHTML = variants.map(card).join('')
  for (const variant of variants) {
    const host = new QueryList(variant, n)
    hosts[variant] = host
    document.querySelector(`#${variant} .host-slot`).append(host)
    await host.updateComplete
    host.verify()
  }
  status.textContent = `${fmt(n)} cached queries per variant. Ready to measure.${n >= 1000 ? ' Stress workload: expect more CPU work.' : ''}`
}
function stats(samples, batch) {
  const sorted = [...samples].sort((a, b) => a - b)
  return {
    median: sorted[7],
    p95: sorted[14],
    samples,
    batch,
    warmups: 5,
    unit: 'ms/operation (batch average)',
  }
}
async function measure(host, kind, batch) {
  const snapshot = host.result()
  const expected = (host.n * (host.n - 1)) / 2 + host.lastValue - (host.n - 1)
  let checksum = 0
  const samples = []
  for (let sample = -5; sample < 15; sample++) {
    const renders = host.renders
    const start = performance.now()
    if (kind === 'property') {
      for (let op = 0; op < batch; op++) {
        checksum = 0
        for (const result of snapshot) checksum += result.data
      }
    } else {
      for (let op = 0; op < batch; op++) await host.rerender()
    }
    const elapsed = (performance.now() - start) / batch
    // All assertions and yielding sit outside the timed section.
    if (kind === 'property')
      assert(checksum === expected, 'Property checksum differs')
    else {
      assert(host.renders === renders + batch, 'Unexpected extra render')
      host.verify()
    }
    if (sample >= 0) samples.push(elapsed)
    await task()
  }
  return stats(samples, batch)
}
async function counts(variant, mounted) {
  const fresh = new QueryList(variant, mounted.n)
  const snapshot = fresh.result()
  const original = QueryObserver.prototype.trackProp
  let calls = 0
  QueryObserver.prototype.trackProp = function (property) {
    calls++
    return original.call(this, property)
  }
  try {
    let checksum = 0
    for (const result of snapshot) checksum += result.data
    const first = calls
    calls = 0
    for (const result of snapshot) checksum += result.data
    const repeat = calls
    calls = 0
    await mounted.rerender()
    const update = calls
    const n = mounted.n
    assert(checksum === n * (n - 1), 'Count pass checksum differs')
    assert(
      first === (variant === 'before' ? n * (n + 1) : 2 * n),
      'First-read tracking formula differs',
    )
    assert(
      repeat === (variant === 'before' ? n * (n + 1) : n),
      'Repeated tracking formula differs',
    )
    assert(update === repeat, 'Warm render count differs')
    return { first, repeat, update, verified: true }
  } finally {
    QueryObserver.prototype.trackProp = original
    fresh.dispose()
  }
}
async function run() {
  // Alternate which implementation is timed first; never run them concurrently.
  const order = runNumber++ % 2 ? [...variants].reverse() : [...variants]
  const n = Number(countSelect.value)
  const result = {
    n,
    order,
    baseline: 'd2a72c7d6a811baa3087fd31a904c9621bee7083',
    after: 'local experimental snapshot Set',
    at: new Date().toISOString(),
    userAgent: navigator.userAgent,
    visibility: document.visibilityState,
    rows: {},
  }
  for (const variant of order) {
    const host = hosts[variant]
    status.textContent = `Measuring ${variant}, ${fmt(n)} queries… Timings run sequentially without counters.`
    await task()
    result.rows[variant] = {
      property: await measure(
        host,
        'property',
        n <= 100 ? 100 : n === 1000 ? 5 : 1,
      ),
      render: await measure(host, 'render', n <= 100 ? 10 : n === 1000 ? 5 : 1),
    }
  }
  // Counting uses separate fresh snapshots, only after every timing has finished.
  for (const variant of variants) {
    const row = result.rows[variant]
    row.counts = await counts(variant, hosts[variant])
    const panel = document.querySelector(`#${variant}`)
    panel.querySelector('[data-property]').textContent = ms(row.property.median)
    panel.querySelector('[data-render]').textContent = ms(row.render.median)
    panel.querySelector('[data-property-detail]').textContent =
      `p95 ${ms(row.property.p95)} ms · ${row.property.batch} passes/sample`
    panel.querySelector('[data-render-detail]').textContent =
      `p95 ${ms(row.render.p95)} ms · ${row.render.batch} updates/sample`
    for (const name of ['first', 'repeat', 'update'])
      panel.querySelector(`[data-${name}]`).textContent = fmt(row.counts[name])
    hosts[variant].verify()
    panel.querySelector('[data-verified]').textContent = 'OUTPUT VERIFIED ✓'
  }
  lastRun = result
  status.textContent = `Complete · ${fmt(n)} queries · 15 measured samples after 5 warmups · counts and rendered output verified. Values are milliseconds per operation.`
  return result
}
runButton.textContent =
  variants.length === 1 ? 'Measure this variant' : 'Run comparison'
runButton.addEventListener('click', () => guarded(run))
countSelect.addEventListener('change', () => guarded(reset))
document.querySelector('#rerender').addEventListener('click', () =>
  guarded(async () => {
    for (const host of Object.values(hosts)) {
      await host.rerender()
      host.verify()
    }
    status.textContent =
      'Counter advanced once. Query data is unchanged; both lists rendered again.'
  }),
)
document.querySelector('#change').addEventListener('click', () =>
  guarded(async () => {
    for (const host of Object.values(hosts)) {
      host.lastValue++
      host.client.setQueryData(['row', host.n - 1], host.lastValue)
      // Wait for Query's scheduled notification, then Lit's DOM commit.
      for (let i = 0; i < 100; i++) {
        await task()
        await host.updateComplete
        if (
          Number(
            host.shadowRoot.querySelector('li:last-child span:last-child')
              .textContent,
          ) === host.lastValue
        )
          break
      }
      host.verify()
      host.shadowRoot
        .querySelector('li:last-child')
        .scrollIntoView({ block: 'nearest' })
    }
    status.textContent =
      'Last query incremented in each independent cache. Both lists received the data update.'
  }),
)
download.addEventListener('click', () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(lastRun, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `lit-tracking-${lastRun.n}-${Date.now()}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
})
// Browser automation reads the same data shown in the UI; it does not supply results.
window.trackingDemo = {
  get results() {
    return lastRun
  },
  get busy() {
    return busy
  },
  get hosts() {
    return hosts
  },
}
await guarded(reset)
