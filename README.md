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

### Component shapes

Tab enters each radio group on the selected option. Use the arrow keys to change it. The override count shows how many families differ from their defaults in the current mode. **More shapes** reveals the last three rows and shows how many of them you edited.

**Auto** keeps each component’s native styling. **Base** follows the exact Base length. **Pill** and **Circle** round the ends fully. **Custom** pins a length, including zero, independently of Base. It starts at the miniature’s radius, capped at half its height. Switching away and back recalls the last Custom value for this family and mode during the editing session. Each slider grows to fit larger entries.

| Family | CSS variable | Default | Initial slider | Behavior |
| --- | --- | --- | --- | --- |
| Buttons | `--radius-button` | Auto | 0–24 px | Includes compact and icon actions. A tooltip keeps the host’s shape. |
| Inputs | `--radius-input` | Auto | 0–24 px | Covers single-line fields and the outer frame of single-line input groups. |
| Badges | `--radius-badge` | Auto | 0–10 px | Uses 4XL in Auto, or 2.6 × Base before visual clamping. |
| Avatars | `--radius-avatar` | Circle | 0–24 px | Base or Custom shapes the photo, initials, outline and group count. Presence dots stay round. |
| Tabs | `--radius-tab` | Auto | 0–16 px | On standard strips, overrides subtract 3 px for the inner tabs, down to zero. Line tabs keep their own style. |
| Switches | `--radius-switch` | Pill | 0–10 px | Base or Custom sets the track. Both thumb sizes subtract 2 px, down to zero. |
| Menus & selects | `--radius-trigger` | Auto | 0–24 px | Menu and popover buttons (M) follow Buttons. Selects (S) follow Inputs. Custom starts from M and then applies to both. Clickable avatars keep their own shape. |

Try Base at 4 px with Buttons and Badges on Pill, Inputs on Auto and Avatars at 6 px. In **Share this document**, compare the menu in **Link settings** with a select in **People**. Setting **Menus & selects** to 6 px aligns them while Copy Link stays a pill and the document field keeps its 4 px corners.

### Install the CSS

Use the complete **Code** download or clipboard contents as the Tailwind CSS v4 theme stylesheet in your Base Nova project. Keep the radius aliases and the final `@layer themattic` after Tailwind’s utilities. The rules rely on the stock rounding utilities, `data-slot` attributes, tab list variant, and `group/button`, `group/avatar` and `group/badge` classes. Keep the trigger slot when composing a dropdown menu or popover with a Button. A single-line group needs a direct input child.

Calendar buttons, button groups, embedded actions, multiline fields and deliberate corner utilities retain their native or local shapes. Responsive rounding such as `md:rounded-none`, dark-mode rounding and common interactive variants (hover, focus, focus-visible, active and disabled) leave the entire component’s corners to Tailwind across states. For other custom variants, use the local opt-out. Set a family variable locally for a different length, for example `className="[--radius-button:13px]"`. Add `data-radius="local"` on a component or wrapper to skip the family rules there. Base still controls the native scale.

## Keep your work

The current draft and named themes live in browser storage for this origin. Use **Save** for a named copy. **Code** copies or downloads both modes as Tailwind CSS. **Import** reads supported custom properties in `:root` and `.dark` blocks. Keep a full CSS copy if you change browsers, ports or file locations. It restores the link choices for both modes even when the radii match. Fragments keep omitted settings.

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
