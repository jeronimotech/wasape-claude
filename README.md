# Claude Code on WhatsApp

Talk to [Claude Code](https://code.claude.com) from WhatsApp while it works on your computer. An unofficial, open-source plugin that uses [wasape](https://wasape.com).

- **A group for each project.** Open Claude Code in three folders and you get three WhatsApp groups. Each one talks to its own agent.
- **Permissions from your phone.** Claude asks, and you answer with 👍 or 👎.
- **Photos and files**, both ways.
- **Messages to other people**, if you turn it on: Claude writes, and nothing goes out until you approve that exact text with 👍.
- **It obeys only you.** The server decides who is heard, so what others write never reaches your computer.

> wasape and this plugin are not affiliated with WhatsApp, Meta or Anthropic. WhatsApp can ban numbers that use unofficial clients: use a number for Claude that you can afford to lose.

## Set it up

You need Claude Code 2.1.234 or newer, [Node](https://nodejs.org) 20 or newer, and a WhatsApp number for Claude, connected to [wasape cloud](https://wasape.com/pricing/) or to [your own wasape](https://wasape.com/guides/). A number that is not your own works best, because your phone then notifies you when Claude writes.

**1. Install the plugin**, in Claude Code:

```
/plugin marketplace add jeronimotech/wasape-claude
/plugin install wasape@wasape
```

**2. Connect this computer.** Restart Claude Code and type:

```
/wasape:login
```

With your own server, `/wasape:login https://wasape.example.com`. Open the link it gives you, check the code, and choose the number Claude will use and your own phone.

**3. Start Claude Code with WhatsApp**, in the folder of your project:

```sh
claude --dangerously-load-development-channels plugin:wasape@wasape
```

Claude Code asks you to confirm, because channels are in preview and this one is not on Anthropic's list. A group called *Claude · your-folder* appears on your phone. Write there.

To type less, add this to your shell's settings: `alias claudew='claude --dangerously-load-development-channels plugin:wasape@wasape'`.

## Commands

| In Claude Code | What it does |
|---|---|
| `/wasape:login` | Connects this computer |
| `/wasape:status` | Says whether it works, and what is wrong if it does not |
| `/wasape:logout` | Forgets the key on this computer. Removing the computer in the wasape panel is what cuts it off for good |

## Writing to other people

"Tell Ana the meeting moved to 4": Claude drafts the message with `message_contact`, and you get it in the group with its recipient. 👍 sends it as it is, 👎 discards it. It is off until you choose, in the wasape panel, which number these messages go out from, and it is not part of the free Dev plan. One person at a time, text only, up to 20 a day. Claude does not see the replies.

## Good to know

- The session has to be open on your computer. If it is not, wasape answers in the group that nobody is listening.
- The same folder always uses the same group. Opening it twice at once makes a second one.
- Voice notes arrive as files; Claude Code cannot listen to them.
- On Team and Enterprise plans, an administrator has to [enable channels](https://code.claude.com/docs/en/channels#enterprise-controls), and can approve this plugin for everyone with `allowedChannelPlugins`.

Security: [SECURITY.md](SECURITY.md). Guide: [English](https://wasape.com/guides/claude-code/), [español](https://wasape.com/es/guias/claude-code/).

## Development

```sh
npm install
npm run check && npm run build && npm test
```

The built file is committed, so that installing the plugin runs no package manager. CI checks that it matches the source.

License: [Apache-2.0](LICENSE).
