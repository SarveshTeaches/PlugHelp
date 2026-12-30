<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" alt="PlugHelp" width="480">
  </picture>
</h1>

**Describe what you want. Claude picks the right skills from your plugins and uses them, so you don't have to type `/commands`.**

Works in [Claude Code](https://code.claude.com), in the terminal and the desktop app. [MIT license](LICENSE).

> [!CAUTION]
> # ⚠️ THIS PLUGIN USES YOUR TOKENS
>
> **PlugHelp sends your messages to Claude Haiku, a small AI model, on your own Claude account. This counts toward your usage limits or your bill.**
>
> | When | Estimated Haiku tokens |
> |---|---|
> | **Every message you send**, except short replies and `/commands` | **about 4,700** |
> | When none of your skills fit part of a message | about 3,200 more |
> | **The first time you use it**, then every two weeks | **about 18,000** |
> | With "Check while typing" on (off by default) | another check each time you pause |
>
> It also adds about 700 tokens to Claude's own context at the start of each session. These numbers are for about 175 installed skills: fewer skills cost less, more cost more.
>
> **What Haiku sees:** your message, the start of the one before it, and the names and descriptions of your skills. If you turn on "Check while typing", it also sees **drafts you haven't sent**.

[Install](#install) · [How it works](#how-it-works) · [Settings](#settings) · [Problems](#problems) · [Updates](#update-or-remove)

## What it does

You type a normal message:

```text
polish my page and make a small game in Unity
```

You have no skill for the game, so before Claude starts you're asked:

```text
None of your skills cover part of this. Add a plugin before Claude starts?
  Add unity by unity-technologies
  Go on without
```

Then Claude gets to work, and a strip above the message box shows what was picked:

```text
PlugHelp   1 skill   ● frontend-design
```

(An example: your picks depend on the skills you have.)

- **Picks skills for you** for writing, design, code, data, research and daily work. Questions get no skill, so they stay quick.
- **Suggests a plugin** only when nothing you have fits. Nothing is installed without your click or your yes.
- **Shortens Claude's skill list.** Skills from plugins are listed by name only until one is needed.

## Install

You need:

- **Claude Code**, up to date. It needs at least 2.1.287, and is built and tested on 2.1.358
- **[Git](https://git-scm.com)**, which Claude Code uses to download PlugHelp
- **[Node.js](https://nodejs.org)**, which PlugHelp runs on

To check the last two, run `git --version` and `node --version` in a terminal. If you had to install either one, quit Claude and open it again before you go on.

### In the desktop app

1. In the **Code** tab, click **+** next to the message box, then **Plugins**.
2. Choose **Add marketplace** and enter `SarveshTeaches/PlugHelp`.
3. Choose **Add plugin** next to PlugHelp.
4. Start a new session.

### In the terminal

1. Start Claude Code by running `claude`, then type:

   ```text
   /plugin install plughelp --marketplace SarveshTeaches/PlugHelp
   ```

2. Answer `y` to add the marketplace, then choose who it's for. **User** makes it work in all your projects.
3. Choose your [settings](#settings), or leave both off.
4. Start a new session.

### Check that it works

Look for **PlugHelp** above the message box. Then send something like `help me write a cover letter`. If you have a skill that fits, its name appears on the strip once Claude loads it.

## Settings

Both are **off** unless you turn them on.

| Setting | What it does when on |
|---|---|
| `checkWhileTyping` | Shows the picks before you send. **Your unsent draft goes to Haiku each time you pause for two seconds, which uses more tokens.** |
| `hideSuperpowers` | Hides the Superpowers plugin from Claude unless your message mentions planning, debugging or a bug. This saves tokens if you have Superpowers installed. |

You're asked about them when you install from a Claude Code terminal session. You can also set them from a normal terminal once PlugHelp is installed:

```bash
claude plugin install plughelp@plughelp --config checkWhileTyping=true --config hideSuperpowers=true
```

## How it works

1. **You send a message.** Haiku compares it with your skills. This can hold your message for a few seconds.
2. **Claude is told what was picked**, and loads those skills before it starts. The strip shows the picks, or says that no skill matched.
3. **If a job has no skill**, a second check reads a shortlist of plugins, plus the best matches from the whole plugin directory. If something fits, Claude Code asks whether to add it **before your message goes to Claude**, so the plugin can help with that same message. You choose from up to three plugins, or go on without. With no answer for 10 minutes, your message is sent and the choices move to **+ Add** buttons on the strip.
4. **When the work is done**, skills that fit the next step can get a **Run** button.

If a check fails, your message is still sent as normal.

<details>
<summary><b>What is sent to Haiku, in full</b></summary>

- **First check:** your message (up to 4,000 characters), the first 500 characters of your previous message, and the names and short descriptions of your skills.
- **Second check:** the same messages, the plugin shortlist and up to eight plugins that match the job.
- **Every two weeks:** names and descriptions of public plugins, to rebuild the shortlist. Nothing of yours is in it.
- **Never sent for a check:** messages under three words, and `/commands`.

PlugHelp has no server of its own. Checks run through Claude Code on your account.

</details>

<details>
<summary><b>Where the plugin suggestions come from</b></summary>

The shortlist holds up to three plugins in each of 20 categories, out of about 7,500 in the plugin directory. A script on your computer sorts them by the words in their descriptions, then Haiku chooses from the strongest 25 in each category. The directory has no ratings, so the choices rest on descriptions alone. You can read the list in `~/.claude/plugins/plughelp-directory.md`.

When a job has no skill, the script also searches the whole directory for words that describe the job, and puts plugins marked as reviewed higher. This runs on your computer. Haiku then chooses from both lists, so a suggestion can be a plugin nobody has reviewed.

If nothing there fits, Claude can also search the marketplaces you have added. PlugHelp updates Anthropic's official one when it is two days old.

</details>

> [!IMPORTANT]
> **Check who made a plugin before you add it.** Most are made by other people and companies, and Anthropic doesn't vouch for them. A plugin can run code on your computer, and some need an account or a paid service. Each choice names the maker.

A plugin you add is used right away through its instructions. If it connects to another app or service, that part may need a new session.

## Problems

| Problem | Try this |
|---|---|
| It won't install, or says `Command 'git' not found` | Install [Git](https://git-scm.com), quit Claude, open it again and retry. Enter the marketplace exactly as `SarveshTeaches/PlugHelp`. |
| No strip above the message box | Update Claude, quit it, open it again and start a new session in the **Code** tab. Versions before 2.1.287 can't show the strip. |
| It never suggests a plugin, or shows a `node: command not found` error | Install [Node.js](https://nodejs.org), quit Claude and open it again. |
| **Add** says `claude failed to start` | Update PlugHelp to 0.16.1 or newer. |
| The strip is missing in one session | Quit Claude and open it again, above all after an update. Picking still works without the strip. |
| It picked the wrong skill | Tell Claude not to use it, or type the `/command` you want. What you say always wins. |
| It uses too many tokens | Turn off `checkWhileTyping`, or turn off plugins you don't use. Each skill adds to every check. |
| The plugin suggestions are poor | Delete `~/.claude/plugins/plughelp-directory.md`. The list is rebuilt in your next session, using about 18,000 tokens. |

**Known limits:** PlugHelp is new, and has only been tested on Windows. Haiku sometimes picks wrong. Found a problem? [Open an issue](https://github.com/SarveshTeaches/PlugHelp/issues) with your message and what it picked.

## Update or remove

To update, run these and start a new session:

```bash
claude plugin marketplace update plughelp
claude plugin update plughelp@plughelp
```

To update automatically, type `/plugin` in a Claude Code terminal session, open **Marketplaces**, choose `plughelp` and turn on auto-update.

To remove it:

```bash
claude plugin uninstall plughelp@plughelp
```

## For developers

```bash
node plughelp.test.js
claude plugin test .
```

`hooks/band.tsx` holds the strip and the checks. `plughelp.js` holds the startup rule and the plugin search.
