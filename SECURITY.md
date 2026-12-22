# Security

Whoever can write to this channel can make Claude act on your computer. This is what stands in the way, and what does not.

## What the server enforces

wasape checks these before anything leaves it, so a modified plugin cannot get around them:

- **Only approved phones are heard.** Messages are matched by the sender's WhatsApp identity, not by the chat. The rest are dropped on the server.
- **Only in its own groups.** An agent's key can read and write only in the groups made for it. It cannot see the number's other chats, contacts or settings.
- **Strangers stop everything.** If someone else enters a group, nothing goes in or out until they leave.
- **Permissions count once.** An answer must come from an approved phone, about one specific request, within an hour. The text of a request cannot be edited after it is sent.
- **Approval on both sides.** A computer is connected by someone signed in to wasape who sees the same code as the terminal. The key is delivered once and stored on the server only as a hash.
- **Cutting it off** in the panel takes effect at once.

## What the plugin does

- Keeps its key in `~/.claude/channels/wasape/config.json`, readable only by you, and sends it only over HTTPS to the server you chose.
- Refuses to send that file over WhatsApp.
- Saves received files under names of its own, and deletes them after a week.
- Does nothing in sessions that were not started with the channel.

## What remains

- **Your WhatsApp is the key.** Someone with your unlocked phone, or who takes over your number, can give Claude orders. Turn on two-step verification in WhatsApp. If that worries you, connect without permissions from WhatsApp: Claude's requests are then approved only on the computer.
- **You trust the server.** The wasape server reads these conversations in order to deliver them, and whoever controls it could write to your agent. With wasape cloud, that is us; if you would rather trust nobody, [run your own](https://wasape.com/guides/).
- **Claude can be misled** by what it reads in files and web pages. Do not combine this channel with `--dangerously-skip-permissions` on a computer that matters.
- Text that Claude Code cannot recognize as a secret may appear in a permission request.

## Reporting a problem

Use [a private advisory](https://github.com/jeronimotech/wasape-claude/security/advisories/new), not a public issue.
