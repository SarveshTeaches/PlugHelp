import { expect, mock, test as testDefaults } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

// Most tests run with both settings on; testDefaults is what a new user gets.
const test = (name: string, body: TestBody) => testDefaults(name, { options: { checkWhileTyping: true, hideSuperpowers: true } }, body)

const BAND = {
  plugin: 'plughelp',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const COMMANDS = [
  { name: 'design:design-critique', description: '', source: 'plugin', plugin: 'design' },
  { name: 'unslop', description: '', source: 'user' },
] as const

test('the strip shows picked skills once each, and plugin searches', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('tool.call', () => ({ result: {} }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    if (surface === 'terminal') expect(await ui.find({ type: 'Text', text: /ready to pick/ })).toBeDefined()

    await $.tool.call({ tool: 'Skill', skill: 'frontend-design:frontend-design' })
    if (surface === 'terminal') await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" find unity game' })
    await $.tool.call({ tool: 'Bash', command: 'ls' })

    expect((await ui.find({ type: 'Text', text: /^1 skill$/ }))?.text).toBe('1 skill')
    expect((await ui.find({ type: 'Text', text: /^● frontend/ }))?.text).toBe('● frontend-design')
    expect((await ui.find({ type: 'Text', text: /search/ }))?.text).toBe('1 plugin search')
    await ui.unmount()
  }
})

test('/clear starts the strip over', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  on('command.run', () => ({ text: '' }))
  await $.tool.call({ tool: 'Skill', skill: 'dataviz' })
  await $.command.run({ command: 'clear', args: '' } as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /ready to pick/ })).toBeDefined()
  await ui.unmount()
})

const suggest = { tool: 'Bash', command: 'node "C:/x/plughelp.js" suggest unity@m qt@m' } as const
const output = { result: { stdout: 'suggested: unity@m [Unity Technologies]\r\nsuggested: qt@m\n', stderr: '', interrupted: false } }

test('Add installs the suggested plugin and says so', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  const ran: string[][] = []
  on('tool.call', () => output)
  on('command.run', () => ({ text: '' }))
  on('process.run', (_, e) => {
    ran.push([...e.argv])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.tool.call(suggest)
  expect(ran).toEqual([])

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ key: 'add-unity@m' }))?.props.label).toBe('+ Add unity by Unity Technologies')
  await ui.press({ key: 'add-unity@m' })
  expect(ran).toEqual([['claude', 'plugin', 'install', 'unity@m', '--scope', 'user']])
  expect(await ui.find({ type: 'Text', text: /added unity/ })).toBeDefined()
  expect(await ui.find({ key: 'add-unity@m' })).toBeUndefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()

  await ui.press({ key: 'dismiss' })
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  await ui.unmount()
})

for (const [os, finder] of [['Windows_NT', 'powershell'], [undefined, 'ps']] as const) {
  test(`Add works with only the desktop app installed, so without a claude command: ${finder}`, async ($, on) => {
    const app = '/apps/claude'
    const ran: string[][] = []
    const toasts: string[] = []
    on('command.list', () => ({ value: [...COMMANDS] }))
    on('tool.call', () => output)
    on('ui.toast', (_, e) => {
      toasts.push(e.text)
      return { value: undefined }
    })
    on('env.get', () => ({ value: os }))
    on('process.hookEnv', () => ({ value: { CLAUDE_PID: '42' } }))
    on('process.run', (_, e) => {
      ran.push([...e.argv])
      if (e.argv[0] === 'claude') return { deny: 'failed to start: ENOENT' }
      return { value: { exitCode: 0, stdout: e.argv[0] === app ? '' : `${app}\r\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
    await $.tool.call(suggest)
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await ui.press({ key: 'add-unity@m' })
    expect(toasts).toEqual([])
    expect(ran.map(argv => argv[0])).toEqual(['claude', finder, app])
    expect(ran[1]?.join(' ')).toMatch(/42/)
    expect(ran[2]).toEqual([app, 'plugin', 'install', 'unity@m', '--scope', 'user'])
    expect(await ui.find({ type: 'Text', text: /added unity/ })).toBeDefined()
    await ui.unmount()
  })
}

test('a failed install keeps the button and shows why', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  const toasts: string[] = []
  on('tool.call', () => output)
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: 'offline', isStdoutTruncated: false, isStderrTruncated: false } }))
  await $.tool.call(suggest)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'add-unity@m' })
  expect(toasts).toEqual(['Could not add unity: offline'])
  expect(await ui.find({ key: 'add-unity@m' })).toBeDefined()
  await ui.unmount()
})

const bash = (stdout: string) => ({ result: { stdout, stderr: '', interrupted: false } })

test('Run starts a suggested skill; unknown skills and installed plugins are not offered', async ($, on) => {
  const ran: string[] = []
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('tool.call', () => bash('suggested: design:design-critique\nsuggested: made-up\nsuggested: design@m\n'))
  on('command.run', (_, e) => {
    ran.push(e.command)
    return { text: '' }
  })
  await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" suggest design:design-critique made-up design@m' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'run-made-up' })).toBeUndefined()
  expect(await ui.find({ key: 'add-design@m' })).toBeUndefined()
  await ui.press({ key: 'run-design:design-critique' })
  expect(ran).toEqual(['design:design-critique'])
  expect(await ui.find({ key: 'run-design:design-critique' })).toBeUndefined()
  await ui.unmount()
})

test('a new prompt clears skill suggestions and keeps plugin ones', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('tool.call', () => bash('suggested: unslop\nsuggested: qt@m\n'))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" suggest unslop qt@m' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'run-unslop' })).toBeDefined()
  await $.prompt.submit({ text: 'next thing', wait: false, origin: { kind: 'composer' } } as never)
  expect(await ui.find({ key: 'run-unslop' })).toBeUndefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  await ui.unmount()
})

// The app reloads by itself, and shows an error for this command.
for (const [surface, reloads] of [['desktop', []], ['terminal', ['reload-plugins']]] as const) {
  test('Add reloads the plugins only where the app does not: ' + surface, async ($, on) => {
    const ran: string[] = []
    on('command.list', () => ({ value: [...COMMANDS, { name: 'reload-plugins', description: '', source: 'builtin' }] as never }))
    on('session.surfaces', () => ({ value: [surface] }) as never)
    on('tool.call', () => bash('suggested: qt@m\n'))
    on('process.run', () => exited(''))
    on('command.run', (_, e) => {
      ran.push(e.command)
      return { text: '' }
    })
    const clock = mock.clock(on)
    await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" suggest qt@m' })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await ui.press({ key: 'add-qt@m' })
    await clock.advance(100)
    expect(ran).toEqual([...reloads])
    await ui.unmount()
  })
}

test('find leaves out plugins that are already installed', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('tool.call', () => bash('other output\ndesign@m: Design things\nqt@m: Qt apps\n'))
  const found = await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" find design' })
  expect((found.result as { stdout: string }).stdout).toBe('other output\nqt@m: Qt apps')
})

test('strip and Run button name the plugin a skill comes from', async ($, on) => {
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('tool.call', () => bash('suggested: design:design-critique\n'))
  await $.tool.call({ tool: 'Bash', command: 'node "C:/x/plughelp.js" suggest design:design-critique' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ key: 'run-design:design-critique' }))?.text).toMatch(/design-critique \(design\)/)
  await $.tool.call({ tool: 'Skill', skill: 'design:design-critique' })
  expect(await ui.find({ type: 'Text', text: /^● design-critique \(design\)$/ })).toBeDefined()
  await ui.unmount()
})

const typed = (text: string, more = {}) => ({ text, wait: false, origin: { kind: 'composer' }, ...more }) as never

const CATALOG = 'qt@m: [Qt Group] Qt apps\ndesign@m: Already installed through the app\n'
const exited = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
const answered = (text: string) => ({ value: { isAnswered: true, text, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never

// A session with a box to type in, a catalog and a model that answers `reply`: its skills first, then, asked again, its plugins.
function session(on: Parameters<TestBody>[1], reply: () => string, catalog: string | (() => string) = CATALOG, commands: readonly object[] = COMMANDS) {
  const seen = { box: '', wider: '', isOffline: false, prompts: [] as string[], offers: [] as string[], ran: [] as string[], sent: [] as { text: string; context?: readonly string[]; attachments?: unknown }[], clock: mock.clock(on) }
  on('command.list', () => ({ value: [...commands, { name: 'clear', description: '', source: 'builtin' }] as never }))
  on('prompt.read', () => ({ value: { text: seen.box, cursor: 0 } }))
  on('process.run', (_, e) => {
    seen.ran.push(e.argv.join(' '))
    if (seen.isOffline && e.argv.includes('install')) return { value: { ...exited('').value, exitCode: 1 } }
    return exited(e.argv[2] === 'directory' ? seen.wider : e.argv[2] !== 'catalog' ? '' : typeof catalog === 'string' ? catalog : catalog())
  })
  on('model.complete', (_, e) => {
    const isOffer = /plugins that are not installed/.test(e.system ?? '')
    seen[isOffer ? 'offers' : 'prompts'].push(e.prompt as never)
    const lines = reply().split('\n')
    const plugins = lines.filter(l => l.includes('@') || l === 'qt')
    const skills = lines.filter(l => !plugins.includes(l))
    return answered((isOffer ? plugins : [...skills, ...(plugins.length > 0 ? ['missing: an app'] : [])]).join('\n'))
  })
  on('prompt.submit', (_, e) => {
    seen.sent.push({ text: e.text, context: e.context, attachments: e.attachments })
    return { text: e.text }
  })
  return seen
}

test('typing shows picks after a pause; plugins are read only when a job has no skill; sending reuses them', async ($, on) => {
  let reply = 'clear\nmade-up\ndesign@m\nqt@m'
  const s = session(on, () => reply)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'fine tune'
  await s.clock.advance(3000)
  s.box = 'fine tune the'
  await s.clock.advance(1000)
  s.box = 'fine tune the menu'
  await s.clock.advance(2000)
  expect(s.prompts.length).toBe(0)
  await s.clock.advance(1000)

  expect(s.prompts.length).toBe(1)
  expect(s.prompts[0]).toMatch(/unslop[^]*fine tune the menu/)
  expect(s.prompts[0]).not.toMatch(/qt@m|clear:/)
  expect(s.offers.length).toBe(1)
  expect(s.offers[0]).toMatch(/qt@m: \[Qt Group\] Qt apps[^]*fine tune the menu[^]*covers: an app/)
  expect(s.offers[0]).not.toMatch(/Already installed|unslop/)
  expect((await ui.find({ key: 'add-qt@m' }))?.props.label).toBe('+ Add qt by Qt Group')
  expect(await ui.find({ key: 'add-design@m' })).toBeUndefined()
  await s.clock.advance(5000)
  expect(s.prompts.length).toBe(1)

  reply = 'design:design-critique'
  s.box = 'fine tune the footer'
  await s.clock.advance(4000)
  expect(await ui.find({ type: 'Text', text: /^● design-critique \(design\)$/ })).toBeDefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  expect(s.offers.length).toBe(1)

  await $.prompt.submit(typed('fine tune the footer'))
  expect(s.prompts.length).toBe(2)
  expect(s.sent[0]?.text).toBe('fine tune the footer')
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: design:design-critique\./)
  s.box = ''
  await s.clock.advance(2000)
  expect(await ui.find({ type: 'Text', text: /^picked/ })).toBeDefined()
  await ui.unmount()
})

test('a job without a skill is also looked up in the whole directory, in the same check', async ($, on) => {
  const s = session(on, () => 'phone@d\nqt@m')
  s.wider = 'phone@d: [Call Co] Phone calls\nqt@m: [Qt Group] Qt apps\ndesign@d: [X] Already installed\n'
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('take my business calls'))
  expect(s.ran.filter(r => / directory /.test(r))[0]).toMatch(/ directory an app$/)
  expect(s.offers.length).toBe(1)
  expect(s.offers[0]).toMatch(/phone@d: \[Call Co\] Phone calls/)
  expect(JSON.stringify(s.offers[0]).split('qt@m').length).toBe(2)
  expect(s.offers[0]).not.toMatch(/Already installed/)
  expect((await ui.find({ key: 'add-phone@d' }))?.props.label).toBe('+ Add phone by Call Co')
  expect((await ui.find({ key: 'add-qt@m' }))?.props.label).toBe('+ Add qt by Qt Group')
  await ui.unmount()
})

test('the whole directory is searched even before there is a shortlist', async ($, on) => {
  const s = session(on, () => 'phone@d', '')
  s.wider = 'phone@d: [Call Co] Phone calls\n'
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('take my business calls'))
  expect(await ui.find({ key: 'add-phone@d' })).toBeDefined()
  await ui.unmount()
})

// Answers the question PlugHelp asks before it lets a message go; undefined leaves it open.
function answers(on: Parameters<TestBody>[1], pick: (options: string[]) => string | undefined) {
  const asked: string[][] = []
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    const [q] = e.questions
    const options = (q?.options ?? []).map(o => o.label)
    asked.push(options)
    const label = pick(options)
    if (label === undefined) return new Promise(() => undefined) as never
    return { result: { questions: e.questions, answers: { [q?.question ?? '']: label } } } as never
  })
  return asked
}

test('a message a plugin fits waits for an answer; Add installs it first and tells Claude', async ($, on) => {
  const s = session(on, () => 'qt@m')
  on('command.run', () => ({ text: '' }))
  const asked = answers(on, options => {
    expect(s.sent).toEqual([])
    return options[0]
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const attachments = [{ type: 'image' }]
  await $.prompt.submit(typed('make a qt app', { attachments }))
  expect(asked).toEqual([['Add qt by Qt Group', 'Go on without']])
  expect(s.ran.filter(r => r.includes('install'))).toEqual(['claude plugin install qt@m --scope user'])
  expect(s.sent.length).toBe(1)
  expect(s.sent[0]?.attachments).toEqual(attachments)
  expect(s.sent[0]?.context?.join()).toMatch(/just added the plugin qt@m[^]*installed_plugins\.json/)
  expect(await ui.find({ type: 'Text', text: /added qt/ })).toBeDefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  await ui.unmount()
})

test('Go on without sends the message, and that plugin is not asked about again', async ($, on) => {
  const s = session(on, () => 'unslop\nqt@m')
  const asked = answers(on, options => options.at(-1))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('polish it and make a qt app'))
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: unslop\./)
  expect(s.sent[0]?.context?.[1]).toMatch(/without a plugin/)
  await $.prompt.submit(typed('now make another qt app'))
  expect(asked.length).toBe(1)
  expect(s.sent.length).toBe(2)
  expect(s.ran.some(r => r.includes('install'))).toBe(false)
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  await ui.unmount()
})

test('what the person types instead of picking reaches Claude', async ($, on) => {
  const s = session(on, () => 'qt@m')
  answers(on, () => 'use plain html')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('make a qt app'))
  expect(s.sent[0]?.context?.join()).toMatch(/use plain html/)
  await ui.unmount()
})

test('with no answer for ten minutes the message goes, and the buttons move to the strip', async ($, on) => {
  const s = session(on, () => 'qt@m')
  const asked = answers(on, () => undefined)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const sending = $.prompt.submit(typed('make a qt app'))
  await s.clock.advance(599_000)
  expect(s.sent).toEqual([])
  await s.clock.advance(2000)
  await sending
  expect(s.sent[0]?.text).toBe('make a qt app')
  expect(s.sent[0]?.context).toBeUndefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  await $.prompt.submit(typed('make a qt app please'))
  expect(asked.length).toBe(1)
  await ui.unmount()
})

test('a plugin added after the message went says to send it again', async ($, on) => {
  const s = session(on, () => 'qt@m')
  const toasts: string[] = []
  on('command.run', () => ({ text: '' }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  let answer = (_: object) => {}
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => new Promise(resolve => {
    answer = () => resolve({ result: { questions: e.questions, answers: { [e.questions[0]?.question ?? '']: 'Add qt by Qt Group' } } } as never)
  }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const sending = $.prompt.submit(typed('make a qt app'))
  await s.clock.advance(601_000)
  await sending
  expect(toasts).toEqual([])
  answer({})
  await s.clock.advance(1000)
  expect(toasts).toEqual(['Added qt. Your message had already gone, so send it again to use the plugin.'])
  await ui.unmount()
})

test('when adding fails the message still goes and the button stays', async ($, on) => {
  const s = session(on, () => 'qt@m')
  on('ui.toast', () => ({ value: undefined }))
  s.isOffline = true
  answers(on, options => options[0])
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('make a qt app'))
  expect(s.sent[0]?.context).toBeUndefined()
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  await ui.unmount()
})

test('small edits to a long draft reuse the answer; a changed short one does not', async ($, on) => {
  const s = session(on, () => 'unslop')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'please make the menu on my coffee shop page easier to read on a small phone'
  await s.clock.advance(4000)
  s.box += ' today'
  await s.clock.advance(4000)
  expect(s.prompts.length).toBe(1)
  await $.prompt.submit(typed(s.box))
  expect(s.prompts.length).toBe(1)
  expect(s.sent[0]?.context?.[0]).toMatch(/unslop/)
  await $.prompt.submit(typed('make a unity game'))
  await $.prompt.submit(typed('make a qt game'))
  expect(s.prompts.length).toBe(3)
  await ui.unmount()
})

test('after Add the plugin is not offered again and the message is checked again', async ($, on) => {
  const s = session(on, () => 'qt@m')
  on('command.run', () => ({ text: '' }))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'make a qt app'
  await s.clock.advance(4000)
  await ui.press({ key: 'add-qt@m' })
  await s.clock.advance(4000)
  expect(s.prompts.length).toBe(2)
  await $.prompt.submit(typed('make a qt app'))
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  await ui.unmount()
})

test('a check that gets no answer is tried again on send', async ($, on) => {
  const clock = mock.clock(on)
  let calls = 0
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('process.run', (_, e) => exited(e.argv[2] === 'catalog' ? CATALOG : ''))
  on('prompt.read', () => ({ value: { text: 'polish my page', cursor: 0 } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('model.complete', () => {
    calls++
    return { value: { isAnswered: false, text: '', usage: {} } } as never
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await clock.advance(4000)
  expect(calls).toBe(1)
  await $.prompt.submit(typed('polish my page'))
  expect(calls).toBe(2)
  await ui.unmount()
})

test('a follow-up is checked with the request before it, even in the same words', async ($, on) => {
  const s = session(on, () => 'unslop')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('write a letter to my landlord'))
  expect(s.prompts[0]).not.toMatch(/<previous_request>/)
  await $.prompt.submit(typed('now improve this further'))
  expect(s.prompts[1]).toMatch(/<previous_request>\nwrite a letter to my landlord\n[^]*<request>\nnow improve this further/)
  await $.prompt.submit(typed('now improve this further'))
  expect(s.prompts.length).toBe(3)
  await ui.unmount()
})

test('where the box cannot be read, the message is checked as it is sent', async ($, on) => {
  const s = session(on, () => 'unslop')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('polish my page'))
  expect(s.prompts.length).toBe(1)
  expect(s.sent[0]?.context?.[0]).toMatch(/unslop/)
  await ui.unmount()
})

test('the first message waits for the app to show the session, then is checked', async ($, on) => {
  const s = session(on, () => 'unslop')
  let surfaces: string[] = []
  on('session.surfaces', () => ({ value: surfaces }) as never)
  const sending = $.prompt.submit(typed('polish my page'))
  await s.clock.advance(500)
  expect(s.sent.length).toBe(0)
  surfaces = ['desktop']
  await s.clock.advance(200)
  await sending
  expect(s.prompts.length).toBe(1)
  expect(s.sent[0]?.context?.[0]).toMatch(/unslop/)
})

test('a note the app puts before a message is skipped, and the message is checked', async ($, on) => {
  const s = session(on, () => 'unslop')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const note = '<system-reminder>\nThe user forked this session.\n</system-reminder>\n'
  await $.prompt.submit(typed(`${note}${note}polish my page`))
  await $.prompt.submit(typed(`${note}hi`))
  await $.prompt.submit(typed(`${note}<ci-monitor-event>it has failed</ci-monitor-event>`))
  expect(s.prompts.length).toBe(1)
  expect(s.prompts[0]).toMatch(/<request>\npolish my page\n/)
  expect(s.prompts[0]).not.toMatch(/forked/)
  expect(s.sent[0]?.text).toMatch(/forked/)
  expect(s.sent[0]?.context?.[0]).toMatch(/unslop/)
  await ui.unmount()
})

testDefaults('after sending, the strip says what was picked, or that nothing matched', async ($, on) => {
  let reply = 'design:design-critique'
  const s = session(on, () => {
    if (reply === 'offline') throw new Error(reply)
    return reply
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('polish my page'))
  expect(await ui.find({ type: 'Text', text: /^picked/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /design-critique \(design\)/ })).toBeDefined()

  reply = 'none'
  await $.prompt.submit(typed('how does this work'))
  expect(await ui.find({ type: 'Text', text: /no matching skill/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /design-critique/ })).toBeUndefined()

  // A failed check is not the same as no match.
  reply = 'offline'
  await $.prompt.submit(typed('make a unity game'))
  expect(await ui.find({ type: 'Text', text: /no matching skill/ })).toBeUndefined()
  expect(s.sent.length).toBe(3)
  await ui.unmount()
})

test('the skill loaded last comes first, so a long list never hides it', async ($, on) => {
  mock.clock(on)
  on('tool.call', () => ({ result: {} }))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.tool.call({ tool: 'Skill', skill: 'dataviz' })
  await $.tool.call({ tool: 'Skill', skill: 'unslop' })
  expect(await ui.find({ type: 'Text', text: /unslop.*dataviz/ })).toBeDefined()
  await ui.unmount()
})

test('a script waits once, for two seconds, and is never checked', async ($, on) => {
  const s = session(on, () => 'unslop')
  const sending = $.prompt.submit(typed('polish my page'))
  await s.clock.advance(2000)
  await sending
  await $.prompt.submit(typed('polish my other page'))
  expect(s.sent.length).toBe(2)
  expect(s.prompts.length).toBe(0)
})

test('short replies, commands, events and mid-turn messages go straight in', async ($, on) => {
  const s = session(on, () => 'unslop')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = '/unslop the whole page'
  await s.clock.advance(3000)
  await $.prompt.submit(typed('yes'))
  await $.prompt.submit(typed('<ci-monitor-event>it has failed</ci-monitor-event>'))
  await $.prompt.submit(typed('stop doing that now', { turnId: 't1' }))
  await $.prompt.submit(typed('the task is done', { origin: { kind: 'task-notification' } }))
  expect(s.prompts.length).toBe(0)
  expect(s.sent.length).toBe(4)
  expect(s.sent.every(m => !m.context?.length)).toBe(true)
  await ui.unmount()
})

test('a failed check lets the message through', async ($, on) => {
  const s = session(on, () => {
    throw new Error('offline')
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'polish my page'
  await s.clock.advance(5000)
  expect(s.prompts.length).toBe(1)
  await $.prompt.submit(typed('polish my page'))
  expect(s.sent.map(m => m.text)).toEqual(['polish my page'])
  expect(s.prompts.length).toBe(2)
  expect(await ui.find({ type: 'Text', text: /finding skills/ })).toBeUndefined()
  await ui.unmount()
})

test('a changed draft swaps its plugins, and Not now keeps one away', async ($, on) => {
  let reply = 'qt@m'
  const s = session(on, () => reply)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'make a qt app'
  await s.clock.advance(3000)
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  reply = 'none'
  s.box = 'make a poem instead'
  await s.clock.advance(3000)
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  reply = 'qt@m'
  s.box = 'make a qt window'
  await s.clock.advance(3000)
  await ui.press({ key: 'dismiss' })
  s.box = 'make a qt window now'
  await s.clock.advance(3000)
  expect(s.prompts.length).toBe(4)
  expect(await ui.find({ key: 'add-qt@m' })).toBeUndefined()
  await ui.unmount()
})

test('the marketplace is updated after two days and the shortlist rebuilt after two weeks', async ($, on) => {
  const DAY = 24 * 60 * 60_000
  const clock = mock.clock(on)
  const date = { updated: clock.now() - 2 * DAY, picked: clock.now() - 13 * DAY }
  const ran: string[] = []
  const prompts: string[] = []
  let canSave = true
  on('command.list', () => ({ value: [...COMMANDS] }))
  on('process.run', (_, e) => {
    const what = e.argv[2] ?? ''
    if (what === 'updated' || what === 'picked') return exited(new Date(date[what]).toISOString() + '\n')
    if (what === 'candidates') return exited('## Design\ndesign@anthropic-plugin-directory: Installed\nposter@anthropic-plugin-directory: [Ann] Posters\n')
    ran.push(e.argv.slice(2).join(' '))
    if (what === 'marketplace') date.updated = clock.now()
    if (what === 'shortlist' && !canSave) return { value: { ...exited('').value, exitCode: 1 } }
    if (what === 'shortlist') date.picked = clock.now()
    return exited('')
  })
  on('model.complete', (_, e) => {
    prompts.push(e.prompt as never)
    return answered('poster@anthropic-plugin-directory\n--force\n')
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await clock.advance(1)
  expect(await ui.find({ type: 'Text', text: /plugin list updated \w{3} \d\d/ })).toBeDefined()
  expect(ran).toEqual(['marketplace update claude-plugins-official'])
  date.picked -= DAY
  await clock.advance(DAY / 24)
  expect(ran[1]).toBe('shortlist poster@anthropic-plugin-directory')
  expect(prompts[0]).toBe('## Design\nposter@anthropic-plugin-directory: [Ann] Posters\n')

  // A bad answer is paid for once, not every hour.
  canSave = false
  date.picked -= 14 * DAY
  await clock.advance(DAY / 24)
  await clock.advance(DAY / 24)
  expect(prompts.length).toBe(2)
  expect(ran.filter(r => r.startsWith('marketplace')).length).toBe(1)
  await ui.unmount()
})

test('Add on a directory plugin installs it without a message to Claude', async ($, on) => {
  const s = session(on, () => 'poster@anthropic-plugin-directory', '## Design\nposter@anthropic-plugin-directory: [Ann] Posters\n')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'make a poster today'
  await s.clock.advance(4000)
  await ui.press({ key: 'add-poster@anthropic-plugin-directory' })
  expect(s.sent).toEqual([])
  expect(s.ran.filter(r => r.includes('install'))).toEqual(['claude plugin install poster@anthropic-plugin-directory --scope user'])
  expect(s.prompts.length).toBe(1)
  expect(await ui.find({ key: 'add-poster@anthropic-plugin-directory' })).toBeUndefined()
  await ui.unmount()
})

test('a second job no installed skill covers gets one plugin, next to the skill for the first', async ($, on) => {
  const s = session(on, () => 'unslop\nqt@m\nunity@m', 'qt@m: [Qt Group] Qt apps\nunity@m: [Unity] Games\n')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('polish my page and make a qt app'))
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: unslop\./)
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  expect(await ui.find({ key: 'add-unity@m' })).toBeUndefined()
  await ui.unmount()
})

test('when reading the plugins fails, the skills are still used', async ($, on) => {
  const s = session(on, () => 'unslop\nqt@m', () => {
    throw new Error('offline')
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('polish my page and make a qt app'))
  expect(s.offers).toEqual([])
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: unslop\./)
  await ui.unmount()
})

testDefaults('by default a draft is never read or sent, and Superpowers is left alone', async ($, on) => {
  const s = session(on, () => 'superpowers:writing-plans', '', SKILLS)
  on('prompt.attachment', (_, e) => ({ text: e.text }))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  s.box = 'make my explanation shorter'
  await s.clock.advance(10_000)
  expect(s.prompts.length).toBe(0)
  await $.prompt.submit(typed(s.box))
  expect(s.sent[0]?.context?.[0]).toMatch(/superpowers:writing-plans/)
  const intro = '<EXTREMELY_IMPORTANT>\nYou have superpowers.\n</EXTREMELY_IMPORTANT>'
  expect((await $.prompt.attachment(attach('hook_additional_context', intro))).text).toBe(intro)
  expect((await $.prompt.attachment(attach('skill_listing', '- superpowers:writing-plans: Plans'))).text).toMatch(/by name only[^\n]*superpowers:writing-plans$/)
  await ui.unmount()
})

testDefaults('the Christmas lights are up in December only', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 31, 12).getTime() })
  on('process.run', () => exited(''))
  for (const isLit of [true, false]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /PlugHelp/ }))?.text.includes('🎄')).toBe(isLit)
    await ui.unmount()
    if (isLit) await clock.advance(24 * 60 * 60_000)
  }
})

test('a name the model cut short counts when only one fits', async ($, on) => {
  const skills = ['anthropic-skills:pptx', 'a:twin', 'b:twin'].map(name => ({ name, description: '', source: 'plugin' }))
  const s = session(on, () => 'pptx\ntwin\nqt', CATALOG, skills)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('make slides and a qt app'))
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: anthropic-skills:pptx\./)
  expect(await ui.find({ key: 'add-qt@m' })).toBeDefined()
  await ui.unmount()
})

test('skills that ship with Claude Code can be picked, its commands cannot', async ($, on) => {
  const s = session(on, () => 'plugin-authoring\nclear', '', [{ name: 'plugin-authoring', description: 'Make a mod', source: 'builtin' }])
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.submit(typed('add a button to my plugin'))
  expect(s.prompts[0]).toMatch(/plugin-authoring: Make a mod/)
  expect(s.prompts[0]).not.toMatch(/clear:/)
  expect(s.sent[0]?.context?.[0]).toMatch(/installed skills: plugin-authoring\./)
  await ui.unmount()
})

const SKILLS = ['sales:forecast', 'superpowers:writing-plans', 'unslop', 'ship-local', 'anthropic-skills:pdf'].map(name => ({ name, description: `About ${name} `.repeat(9), source: 'plugin' }))
const attach = (type: string, text: string) => ({ type, text, origin: { kind: 'engine' } }) as never

test('plugin skills are listed by name only, and Superpowers not at all', async ($, on) => {
  on('command.list', () => ({ value: SKILLS as never }))
  on('prompt.attachment', (_, e) => ({ text: e.text }))
  const listing = [
    'Skills:',
    '- unslop: Polish',
    '- not a skill',
    '- sales:forecast: Numbers',
    'more: numbers',
    '- superpowers:writing-plans: Plans',
    '- ship-local (ship): Ships',
    '- anthropic-skills:pdf: PDFs',
    '',
    'Served by servers:',
    '- served:skill: Stays',
  ].join('\n')
  const { text } = await $.prompt.attachment(attach('skill_listing', listing))
  expect(text).toMatch(/^Skills:\n- unslop: Polish\n- not a skill\n- More installed skills[^\n]*: sales:forecast\n- ship-local \(ship\): Ships\n- anthropic-skills:pdf: PDFs\n\nServed by servers:\n- served:skill: Stays$/)
})

test("Superpowers' introduction is cut and other plugins' context is kept", async ($, on) => {
  on('prompt.attachment', (_, e) => ({ text: e.text }))
  const intro = '<EXTREMELY_IMPORTANT>\nYou have superpowers.\n<EXTREMELY-IMPORTANT>1%</EXTREMELY-IMPORTANT>\n</EXTREMELY_IMPORTANT>'
  const cut = async (text: string) => (await $.prompt.attachment(attach('hook_additional_context', text))).text
  expect(await cut(intro)).toBe(null)
  expect(await cut(`Folder note\n${intro}\n# PlugHelp`)).toBe('Folder note\n# PlugHelp')
  expect(await cut('# PlugHelp')).toBe('# PlugHelp')
})

test('Superpowers can only be picked when planning or debugging is mentioned', async ($, on) => {
  const s = session(on, () => 'superpowers:writing-plans', '', SKILLS)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  for (const text of ['make my explanation shorter', 'plan the new checkout page', 'help me debug this', 'there is a bug here']) await $.prompt.submit(typed(text))
  expect(s.prompts.map(p => /superpowers:/.test(p))).toEqual([false, true, true, true])
  expect(s.sent.map(m => (m.context ?? []).length)).toEqual([0, 1, 1, 1])
  await ui.unmount()
})
