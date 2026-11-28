# Samsung Smart TV Remote (web)

A responsive web remote for Samsung Tizen TVs (built with Next.js, Tailwind and shadcn/ui).
It is the web version of the original CLI: everything fits on one page and works on desktop, MacBook, iPad and iPhone.

The browser never talks to the TV directly. The Next.js server (running on a computer in the same network)
keeps one WebSocket open to the TV and exposes `/api/tv/*` routes to the page.

## Run

```bash
bun install
bun run dev        # or: bun run build && bun run start
```

Open `http://localhost:3000` on the computer, or `http://<computer-ip>:3000` on a phone / tablet on the same Wi-Fi.

## Configuration

Defaults come from `.env.local` (see `.env.example`). Everything can also be changed in the app via **Settings**, which saves to `.data/tv-config.json` (git-ignored).

| Variable | Meaning |
| --- | --- |
| `TV_IP` | TV address |
| `TV_MAC`, `TV_BROADCAST` | Used for Wake-on-LAN |
| `TV_TOKEN` | Pairing token |
| `TV_APP_NAME` | Name shown on the TV's Allow popup. A token only works with the name it was created for. |

### Token / Allow popup

If the saved token is rejected the server automatically reconnects without it, the TV shows its **Allow** popup, and the page opens a dialog telling you to press Allow. The new token is saved automatically.
You can also trigger this by hand: Settings → **Pair new token**, or clear the token field and save.

## Features

- Remote: D-pad (hold to repeat), back/home/menu/exit, volume, channel, mute, media keys, colour keys
- Apps: YouTube / Apple Music (direct key or Home macro), YouTube search, HDMI inputs
- Type text on the TV, number pad, raw `KEY_*` sender, volume steps
- Editable macros (`KEY_HOME, wait:500, text:hello`), run on the server and stoppable from any device
- Wake-on-LAN, power off, connection status and activity log
- Desktop keyboard shortcuts: arrows, Enter, Backspace, H, M, +/-, PgUp/PgDn

## Security

There is no login. Anyone who can open the page can control the TV, so only run it on a network you trust.
The server only accepts private LAN addresses for the TV, and the API requires `Content-Type: application/json`
(this blocks cross-site requests from other web pages).
