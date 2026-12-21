# Environment Variables

Build-time `VITE_*` environment variables read by **Studio** (`vite.config.ts` and `src/lib/media.ts`).

**Core** reads no environment variables.

## `VITE_SITE_URL`

```bash
VITE_SITE_URL=https://themattic.example.com pnpm build
```

Canonical public origin substituted into Open Graph and Twitter metadata placeholders in `index.html` by `ogMetadataPlugin` in `vite.config.ts`.

- Default: `""` (empty string)
- Read at: Vite config load time via `loadEnv(mode, import.meta.dirname, "VITE_")`.

Trims surrounding whitespace and trailing slashes from the value:

- When set to an origin (for example `https://themattic.example.com`), replaces `__THEMATTIC_OG_URL__` with `https://themattic.example.com/` and `__THEMATTIC_OG_IMAGE__` with `https://themattic.example.com/og-image.png`.
- When empty or unset, replaces `__THEMATTIC_OG_URL__` with `/` and `__THEMATTIC_OG_IMAGE__` with `/og-image.png`.

Concept: [Studio](../learn/01-why-themattic.md#studio).

## `VITE_MEDIA_BASE`

```ts
import { mediaUrl } from "@/lib/media"

export const sampleVideoUrl: string = mediaUrl("/screens/video/demo.mp4")
```

Optional origin prefix prepended to `/screens/*` demo media paths by `mediaUrl` in `src/lib/media.ts`.

- Default: `""` (empty string; paths resolve relative to the **Studio** origin as `/screens/...`).
- Read at: client bundle build time via `import.meta.env.VITE_MEDIA_BASE`.

Strips trailing slashes before concatenating with the `/screens/...` path. Set this variable when offloading **Studio** demo media to an external static host or Cloudflare R2 custom domain (for example, `VITE_MEDIA_BASE=https://media.themattic.example.com pnpm build`). Include that origin in the `img-src` and `media-src` CSP directives in `public/_headers`.

Concept: [Studio](../learn/01-why-themattic.md#studio).
