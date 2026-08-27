/**
 * Temporary runtime smoke harness: mounts the real app in jsdom through Vite's
 * module graph and drives the interactive surfaces, failing on any console error
 * or uncaught exception.
 */
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})

const { window } = dom

// --- jsdom shims for browser APIs the app touches ---
const REDUCED = process.env.SMOKE_REDUCED_MOTION === '1'
window.matchMedia = (query) => ({
  matches: REDUCED && query.includes('prefers-reduced-motion'),
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
})
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.Element.prototype.scrollIntoView = function () {}
window.Element.prototype.setPointerCapture = function () {}
window.Element.prototype.releasePointerCapture = function () {}
window.Element.prototype.hasPointerCapture = () => false
window.Element.prototype.getBoundingClientRect = function () {
  return { x: 0, y: 0, width: 900, height: 520, top: 0, left: 0, right: 900, bottom: 520, toJSON() {} }
}
if (!window.SVGElement.prototype.getBBox) {
  window.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 })
}
window.HTMLElement.prototype.scrollTo = function () {}

for (const key of [
  'window', 'document', 'navigator', 'HTMLElement', 'SVGElement', 'Element', 'Node',
  'Event', 'MouseEvent', 'KeyboardEvent', 'PointerEvent', 'CustomEvent', 'getComputedStyle',
  'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'DOMRect', 'NodeFilter',
]) {
  if (!(key in window)) continue
  try {
    globalThis[key] = window[key]
  } catch {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true })
  }
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const problems = []
console.error = (...args) => {
  problems.push(args.map(String).join(' '))
}
window.addEventListener('error', (e) => problems.push(`window error: ${e.message}`))
process.on('unhandledRejection', (reason) => problems.push(`unhandled rejection: ${reason}`))

globalThis.REDUCED = REDUCED
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const server = await createServer({
  configFile: './vite.config.ts',
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})

try {
  const entry = await server.ssrLoadModule('/scripts/smokeEntry.tsx')
  const { document } = window
  const container = document.getElementById('root')

  const text = () => document.body.textContent ?? ''
  const all = (sel) => [...document.querySelectorAll(sel)]
  const byText = (sel, needle) =>
    all(sel).find((el) => (el.textContent ?? '').toLowerCase().includes(needle.toLowerCase()))
  const click = async (el, label) => {
    if (!el) throw new Error(`element not found: ${label}`)
    await entry.flush(() => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })))
  }

  await entry.mount(container)
  check('app mounts', text().includes('MunicipalShield'))

  // Skip the boot sequence (with reduced motion it completes on its own)
  const skip = byText('button', 'Skip')
  if (skip) await click(skip, 'Skip')
  else await entry.flush(() => {})
  check(
    REDUCED ? 'reduced motion bypasses the boot sequence' : 'boot sequence skips to overview',
    text().includes('Municipal ICS Attack Path Prioritisation'),
  )

  // --- Wow moment: chokepoint scan (run before navigation so no page exit is pending) ---
  await click(byText('button', 'Find the Highest-Impact Fix'), 'scan button')
  check('scan starts', text().includes('Scanning shared transitions'))
  let revealed = false
  for (let i = 0; i < 25 && !revealed; i++) {
    await new Promise((r) => setTimeout(r, 200))
    await entry.flush(() => {})
    revealed = text().includes('Chokepoint detected')
  }
  check('chokepoint scan reveals the shared transition', revealed)
  check(
    'reveal names the contractor boundary and its 47 paths',
    text().includes('Contractor Laptop → Engineering VLAN') && text().includes('47 reachable paths'),
  )

  // --- Navigation: every nav item renders its page ---
  const expectations = [
    ['Attack Graph', 'Purdue-layered reachability model'],
    ['Critical Assets', 'Safety-critical systems and physical processes'],
    ['Attack Paths', 'Enumerated attacker routes'],
    ['Hardening Prioritisation', 'Recommended remediation work order'],
    ['Vulnerability Inventory', 'All ingested findings'],
    ['What-If Analysis', 'Test a hardening action before changing the network'],
    ['Methodology', 'From network model to work order'],
    ['Overview', 'Turn hundreds of vulnerabilities'],
  ]
  for (const [label, marker] of expectations) {
    const navBtn = all('nav[aria-label="Primary"] button').find(
      (b) => (b.textContent ?? '').trim() === label,
    )
    await click(navBtn, `nav ${label}`)
    let arrived = false
    for (let i = 0; i < 20 && !arrived; i++) {
      await new Promise((r) => setTimeout(r, 40))
      await entry.flush(() => {})
      arrived = text().includes(marker)
    }
    check(`nav → ${label}`, arrived, arrived ? '' : 'marker missing')
  }

  // --- Sidebar entry-point filter changes headline metrics ---
  const readPaths = () => text().match(/(\d+) reachable paths?/)?.[1]
  const pathsBefore = readPaths()
  const boxes = all('input[type="checkbox"]')
  check('entry point checkboxes render', boxes.length === 7, `${boxes.length} found`)
  await click(boxes[0], 'entry point checkbox')
  const pathsAfter = readPaths()
  check(
    'deselecting an entry point changes path count',
    pathsBefore !== undefined && pathsAfter !== undefined && pathsBefore !== pathsAfter,
    `${pathsBefore} → ${pathsAfter}`,
  )
  await click(boxes[0], 'entry point checkbox restore')
  check('re-selecting restores the baseline', readPaths() === pathsBefore, `back to ${readPaths()}`)

  // --- Budget slider changes the work order ---
  const setNativeValue = (el, value) => {
    const proto = el instanceof window.HTMLSelectElement
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
  }
  const slider = document.querySelector('input[type="range"]')
  const actionsBefore = text().match(/Actions[\s\S]{0,40}?(\d+)/)?.[1]
  await entry.flush(() => {
    setNativeValue(slider, '6')
    slider.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  check(
    'budget slider updates constraints',
    text().includes('6 cost units'),
    `actions before: ${actionsBefore}`,
  )
  await entry.flush(() => {
    setNativeValue(slider, '18')
    slider.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  check('budget restored to 18', text().includes('18 cost units'))

  // --- Graph node click opens the detail drawer ---
  const nodeGroup = all('g[data-interactive="node"]').find((g) =>
    (g.getAttribute('aria-label') ?? '').includes('PLC-01'),
  )
  await click(nodeGroup, 'PLC-01 node')
  const drawerOpen = !!document.querySelector('div[role="dialog"]')
  check('graph node opens detail panel', drawerOpen && text().includes('Incoming attack paths'))
  await click(byText('button[aria-label="Close panel"]', ''), 'close drawer')

  // --- Graph edge click ---
  const edgeHit = all('path[data-interactive="edge"]')[2]
  await click(edgeHit, 'graph edge')
  check(
    'graph edge opens transition panel',
    text().includes('Attack paths dependent on this transition'),
  )
  await click(byText('button[aria-label="Close panel"]', ''), 'close edge drawer')

  // --- Legend toggle ---
  const legendBtn = byText('button', 'Permitted Flow')
  const edgesBefore = all('path[data-interactive="edge"]').length
  await click(legendBtn, 'legend permitted flow')
  const edgesAfter = all('path[data-interactive="edge"]').length
  check('legend toggle hides an edge class', edgesAfter < edgesBefore, `${edgesBefore} → ${edgesAfter}`)
  await click(legendBtn, 'legend permitted flow restore')

  // --- Deploy modal + toast ---
  await click(byText('button', 'Deploy Recommendations'), 'deploy')
  check('deploy modal opens', text().includes('Simulate the recommended work order'))
  await click(byText('button', 'Simulate Deployment'), 'confirm deploy')
  check('deployment toast appears', text().includes('Deployment simulated'))

  // --- Vulnerability search + filter ---
  const vulnNav = all('nav[aria-label="Primary"] button').find((b) =>
    (b.textContent ?? '').trim() === 'Vulnerability Inventory',
  )
  await click(vulnNav, 'nav vulnerabilities')
  const rowsAll = all('tbody tr').length
  const search = document.querySelector('input[type="search"]')
  await entry.flush(() => {
    setNativeValue(search, 'SCADA')
    search.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  const rowsFiltered = all('tbody tr').length
  check('vulnerability search filters rows', rowsFiltered > 0 && rowsFiltered < rowsAll, `${rowsAll} → ${rowsFiltered}`)

  const sevSelect = all('select')[0]
  await entry.flush(() => {
    setNativeValue(sevSelect, 'Critical')
    sevSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
  check('severity filter applies', all('tbody tr').length <= rowsFiltered)

  // --- What-If simulation ---
  const whatIfNav = all('nav[aria-label="Primary"] button').find((b) =>
    (b.textContent ?? '').trim() === 'What-If Analysis',
  )
  await click(whatIfNav, 'nav what-if')
  await new Promise((r) => setTimeout(r, 60))
  await entry.flush(() => {})
  const option = byText('button[aria-pressed]', 'Isolate the contractor laptop')
  await click(option, 'what-if option')
  check('what-if simulation runs', text().includes('Simulation basis'))

  // --- Critical asset drawer ---
  const assetNav = all('nav[aria-label="Primary"] button').find((b) =>
    (b.textContent ?? '').trim() === 'Critical Assets',
  )
  await click(assetNav, 'nav assets')
  const assetRow = all('tbody tr')[0]
  await click(assetRow, 'asset row')
  check('asset row opens drawer', text().includes('Exposure index'))
  await click(byText('button[aria-label="Close panel"]', ''), 'close asset drawer')

  // --- Attack path sorting ---
  const pathsNav = all('nav[aria-label="Primary"] button').find((b) =>
    (b.textContent ?? '').trim() === 'Attack Paths',
  )
  await click(pathsNav, 'nav paths')
  const firstPathBefore = document.querySelector('article p')?.textContent
  const sortSelect = all('select')[0]
  await entry.flush(() => {
    setNativeValue(sortSelect, 'shortest')
    sortSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
  const firstPathAfter = document.querySelector('article p')?.textContent
  check('path sorting reorders the list', firstPathBefore !== firstPathAfter, `${firstPathBefore} → ${firstPathAfter}`)

  await entry.unmount()
} catch (error) {
  check('harness completed without throwing', false, String(error?.stack ?? error))
} finally {
  await server.close()
}

const realProblems = problems.filter(
  (p) => !/not wrapped in act|ReactDOMTestUtils|Warning: The width\(0\)/.test(p),
)
console.log('\n--- console errors ---')
console.log(realProblems.length === 0 ? 'none' : realProblems.join('\n'))

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length === 0 && realProblems.length === 0 ? 0 : 1)
