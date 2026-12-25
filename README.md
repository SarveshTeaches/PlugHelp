# PlugHelp

Describe what you want; Claude picks and runs the matching skills from your installed plugins. No `/commands` needed.

> **Privacy:** while you type, your unsent draft is sent to Claude Haiku on your own Claude account whenever you pause for two seconds. It counts toward your usage. Details are under "What that sends" below.

- **Automatic:** at session start it adds a short rule (about 400 tokens) telling Claude to choose skills from your request and your project's code.
- **Token-aware:** Claude loads only skills that improve the result and skips overlapping ones.
- **Live strip:** a row above the message box shows which skills Claude picked this session.
- **Reads as you type:** when you pause, a small model (Haiku) matches your draft to your skills and a shortlist of plugins. The strip shows the skills it **will use** and a **+ Add** button for each plugin that would help. Where the app doesn't let plugins read the box, this happens when you send.
- **For any task:** writing, design, building, code, data, research and daily work each have their own matching rule. General questions get no skill, so they stay quick. Your previous request goes along with the draft (first 500 characters), so "now fine tune this" is understood.
- **Uses the picks:** when you send, Claude is told which installed skills were picked and loads them. Your message isn't held; if it wasn't checked yet, sending waits for the check, a few seconds at most.
- **What that sends:** your unsent draft and your skill list and the shortlist (about 8,000 tokens together with 185 skills and 60 plugins, cached for a few minutes) go to Haiku on your Claude account when you pause for two seconds. Small edits to a draft that was already checked reuse the answer. Drafts under three words and /commands are never sent.
- **Shortlist:** up to three plugins in each of 20 categories, chosen from the plugin directory (about 7,300). A script sorts the copy Claude Code keeps on your computer by the words in each listing, then Haiku picks from the strongest 25 per category (about 18,000 tokens). This runs on first use, then once the list is two weeks old, while a session is open. The directory has no ratings, so the picks rest on descriptions alone. The list is `~/.claude/plugins/plughelp-directory.md`; the strip shows its date.
- **Adding from the shortlist:** **+ Add** installs the plugin straight away, with no message to Claude. A plugin that uses an online account still asks you to sign in afterwards.
- **Fresh marketplace:** the official catalog, which Claude searches when nothing else fits, is updated once it is two days old.
- **Off until needed:** skills that come with a plugin are listed to Claude by name only, without descriptions. When a request needs one, it is picked and loaded. Nothing is uninstalled: typing its /command works as before, and the connectors a plugin brings stay on.
- **Superpowers only for planning and debugging:** its session introduction and its skills are hidden from Claude unless a message mentions planning, debugging or a bug.
- **Next steps:** when a job is done, installed skills that fit what comes next get a **Run** button on the strip.
- **Missing a plugin?** It looks through every marketplace you have added, including Anthropic's official one (about 300 plugins, most made by other companies). Each **+ Add** button names the maker. Anthropic doesn't vouch for plugins it didn't make, a plugin can run code on your computer, and some need an account or a paid service, so check the maker first. Nothing is installed without your click or your yes in chat.

## Install

Requires [Node.js](https://nodejs.org) on your PATH.

At the prompt of a Claude Code terminal session (answer `y` to add the marketplace, then choose a scope):

    /plugin install plughelp --marketplace SarveshTeaches/PlugHelp

From a shell:

    claude plugin install plughelp --marketplace SarveshTeaches/PlugHelp

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `SarveshTeaches/PlugHelp`, then **Add plugin**.

Start a new session afterwards. Remove it with `claude plugin uninstall plughelp@plughelp`.

## Updates

Claude Code doesn't update plugins from personal repositories on its own unless you allow it. To get new versions automatically, do this once in a terminal session: run `/plugin`, open **Marketplaces**, choose `plughelp` and turn on auto-update.

To update by hand, run these and then start a new session:

    claude plugin marketplace update plughelp
    claude plugin update plughelp@plughelp

## Develop

Run the tests with `node plughelp.test.js` and `claude plugin test .`

## License

[MIT](LICENSE)
