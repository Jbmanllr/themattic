# Themattic

A local theme editor for shadcn/ui Base Nova, adapted from [tweakcn](https://github.com/jnsahaj/tweakcn). React, Vite and Tailwind CSS v4 power the editor and its live previews.

## Run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL Vite prints. For a portable copy, run `pnpm build` and open `dist/index.html` directly. The HTML embeds the application, example images, font files and license notices.

## Try a theme

- **Studio** puts resizable controls on the left. On a phone, switching between **Controls** and **Preview** keeps the demo’s selections and scroll position.
- **Inspector** puts compact controls on the right, with a shortcut for each preview down the left.
- **Focus** gives the preview the full width. Open Controls to reveal a floating panel. On wide screens, use **Move controls** to switch sides.

In Inspector and Focus, opening the controls moves focus into the panel. Escape closes an open menu first, then closes the panel and returns focus to the button that opened it.

Switch layouts with the bottom picker, number keys 1–3 or the left and right arrows. Press R to remount the layout. The URL remembers the layout and preview, for example `?v=1&p=dashboard`. Switching or remounting layouts resets interactions inside the example and keeps your theme edits.

Start with **Default** for the supplied blue charts or **Neutral** for the grayscale palette. Edit light and dark colors separately. Use **Inspect colors** to pick a token from a preview. The editor also supports typography, radius, spacing, shadows and palette adjustments. Use Cmd/Ctrl+Z to undo and Cmd/Ctrl+Shift+Z to redo.

Search for **Linear** to try its standard light and dark palettes. The [Linear notes](docs/linear.md) cover the measurements, contrast limits and component styles that need additional CSS or JSX.

Find Cards, Dashboard, Application, Marketing and Custom in the preview toolbar. **More previews** adds Components, Mail, Typography and Color Palette. Narrow layouts use a single preview menu. Full screen hides the editor until you press Escape or choose Exit full screen.

In **Cards**, try **Share this document**. Open an avatar to view a profile, change individual access in **People**, or choose permissions and downloads in **Link settings**. Turning off **Public link** restricts the sample link while keeping individual access available. **Copy Link** copies an example URL. All sharing changes are local to the demo.

In **Dashboard**, use **Sidebar style** in the header to compare **Inset** (the default), **Sidebar** and **Floating**. The first frames the main content, the second docks the sidebar against the edge and the third floats the sidebar inside the frame. Below 768 px of dashboard width, all three use a drawer. The monitor menu lets you choose which style appears when you widen the preview. Switching styles keeps your filters and menu state.

## Edit radius

Open **Radius** in theme controls. The Base slider moves in 0.5 px steps. Type a number from 0 to 80 px for finer control, using a decimal point or comma. Enter or blur commits a valid number. Escape cancels it. Values above 32 px extend the slider. Imported values above 80 px stay intact and are flagged. The editor uses a 16 px reference and stores lengths in rem.

Base normally changes both color modes. If an import gives them different radii, **Independent** marks the active mode. Choose **Link modes** to use that mode’s value in both. At Base 8 px, standard buttons and fields have 8 px corners, compact buttons have 6 px corners and XL cards have 12 px corners. XL cards keep 4 px corners at Base zero.

### Buttons and inputs

Choose **Auto**, **Custom** or **Pill** for each family. Tab enters a group on the selected option and the arrow keys change it. The override count shows how many families differ from their defaults in the current mode.

- **Auto** uses each component’s native scale. Buttons include icon actions and buttons that open menus or popovers. Inputs include select controls and the outer frame of single-line input groups.
- **Custom** pins a length, including zero, independently of Base. Its slider starts at 0–24 px and grows to fit larger entries. The first value follows the miniature, capped at half its height. Switching away and back recalls the last Custom value for this family and mode during the editing session.
- **Pill** fully rounds the ends. Try it on Buttons with Base at zero. In **Share this document**, Copy Link becomes a pill, the document field stays square and the card keeps 4 px corners.

### Install the CSS

Use the complete **Code** download or clipboard contents as the Tailwind CSS v4 theme stylesheet in your Base Nova project. Keep the radius aliases and the final `@layer themattic` after Tailwind’s utilities. The rules bind `--radius-button` and `--radius-input` to stock components in both modes. Keep the generated `group/button` class even on composed triggers, the `input`, `input-group` and `select-trigger` slots, and the stock rounding utilities. A single-line group needs a direct input child.

Calendar buttons, button groups, embedded actions, multiline fields and deliberate corner utilities retain their native or local shapes. Set a family variable locally for a different length, for example `className="[--radius-button:13px]"`. Add `data-radius="local"` on a component or wrapper to skip the family rules there. Base still controls the native scale.

## Keep your work

The current draft and named themes live in browser storage for this origin. Use **Save** for a named copy. **Code** copies or downloads both modes as Tailwind CSS. **Import** reads supported custom properties in `:root` and `.dark` blocks. Keep a CSS copy if you change browsers, ports or file locations.

If a draft is unreadable, autosave pauses. Use **Save** or download CSS to keep new edits. Valid themes stay available if another saved theme is damaged. Follow the [storage recovery steps](docs/release-notes.md#storage-and-recovery) before editing browser storage.

## Preview a development site in Custom

A portable HTML file can display an embeddable site in **Preview only** mode. For live editing, run `pnpm dev` and open Themattic over HTTP or HTTPS.

1. Serve your Base Nova site on another origin, such as a different localhost port. [Install the CSS](#install-the-css) once using the complete **Code** export. The final `@layer themattic` connects the variables to stock components, even if you exported a theme with all native choices.
2. Open **Custom**. Copy its setup script into the development page’s `<head>` and allow embedding from the displayed editor origin. The script accepts updates only from that parent origin. Copy it again if you change the editor’s origin.
3. Enter the development page’s URL and choose **Load preview**. **Variables received** means the site acknowledged the variables for the current color mode. Check the rendered result yourself. With Base at 4 px and Buttons at 8 px, a standard button should measure 8 px. With just the script and the native scale, it stays at 4 px. Choose Auto to restore the native radius without reloading.
4. Remove the script and restore the site’s embedding restrictions when finished. Reload the development page to clear the live overrides. To keep the final theme, install a fresh **Code** export.

## Scope and checks

The examples use local sample data. Sign-in, payments, messages and account changes are simulated. No cloud account is required. If a preset uses an unavailable font, the browser uses its next font choice.

The contrast checker compares token pairs. Individual components may layer transparent colors differently. In particular, the supplied light theme produces low-contrast destructive text on the Components button, badge and alert. The preview keeps those original token values so you can evaluate and adjust them.

Run `pnpm typecheck` and `pnpm lint` for static checks. Base Nova components in `src/components/ui` are generated by the pinned shadcn CLI. See [NOTICE](NOTICE) and [LICENSES](LICENSES) for third-party sources and licenses.

To run the radius browser workflow, install the Playwright browsers with `pnpm exec playwright install --only-shell chromium webkit`, then run `pnpm test:radius`. For one scenario and engine, use e.g. `pnpm test:radius aliases chromium`. The workflow starts local Vite servers, uses disposable browser profiles and compiles the downloaded CSS on a separate stock Base Nova page. Chromium also checks the clipboard against the download.
