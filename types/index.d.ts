export type Picks = {
  skills: string[]
  searches: number
  suggested: string[] // plugins to add (name@marketplace) and installed skills to run
  adding: string // the id being installed, or ''
  added: string[]
  planned?: string[] // skills picked for the message being typed, or the last one sent
  noMatch?: boolean // the last message sent was checked and nothing fits it
  checking?: boolean // a small model is looking for skills and plugins that fit it
  makers?: Record<string, string> // plugin id to who made it
  offered?: string[] // the suggested plugins that came from checking the message, not from Claude
  dismissed?: string[] // plugins the person said Not now to
  refreshed?: string // when the shortlist of directory plugins was last chosen, like Dec 26
}

declare module 'claude-code' {
  interface PluginState {
    'plughelp': { strip: Picks }
  }
}
