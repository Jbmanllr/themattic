# Themattic

A local theme editor for shadcn/ui Base Nova, adapted from [tweakcn](https://github.com/jnsahaj/tweakcn). React, Vite and Tailwind CSS v4 power the editor and its live previews.

## Run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL Vite prints. For a portable copy, run `pnpm build` and open `dist/index.html` directly. The HTML embeds the application, example images, font files and license notices.

## Core Lab

[Core Lab](prototypes/core-lab/README.md) is a standalone prototype for component tokens, themes and responsive application demos. Run its install and build commands from that folder. The site uses its own theme engine.

## Try a theme

- **Studio** puts resizable controls on the left. On a phone, switching between **Controls** and **Preview** keeps the demo’s selections and scroll position.
- **Inspector** puts compact controls on the right, with a shortcut for each preview down the left.
- **Focus** gives the preview the full width. Open Controls to reveal a floating panel. On wide screens, use **Move controls** to switch sides.

In Inspector and Focus, opening the controls moves focus into the panel. Escape closes an open menu first, then closes the panel and returns focus to the button that opened it.

Switch layouts with the bottom picker, number keys 1–3 or the left and right arrows. Press R to remount the layout. The URL remembers the layout and preview, for example `?v=1&p=dashboard`. Switching or remounting layouts resets interactions inside the example and keeps your theme edits.

Start with **Default** for the supplied blue charts or **Neutral** for the grayscale palette. Edit light and dark colors separately. Use **Inspect colors** to pick a token from a preview. The editor also supports typography, radius, spacing, shadows and palette adjustments. Use Cmd/Ctrl+Z to undo and Cmd/Ctrl+Shift+Z to redo.

Color fields use a monospaced font and show up to four decimal places. Focus a field to select its full value. Saved themes and CSS exports keep their original precision.

Open **Interface settings** next to the light and dark mode button. Turn on **Follow selected theme** to apply the current colors, font, shadows and corner radii to Themattic as you edit. Turn it off to restore the default interface while keeping the preview and your edits. This preference starts off and is saved separately in this browser.

The editor uses compact controls on desktop with a mouse or trackpad. Color fields are 28 px tall with a 4 px gap. Small screens and touch devices keep 32 px fields with an 8 px gap. The preview always uses the theme’s spacing.

Search for **Linear** and open **Cards** to try pill buttons, single-line inputs and tabs alongside 8 px select triggers in both modes. The [Linear notes](docs/linear.md) cover the measurements, contrast limits and component styles that need additional CSS or JSX.

Find Cards, Dashboard, Application, Marketing and Custom in the preview toolbar. **More previews** adds Components, Mail, Typography and Color Palette. Narrow layouts use a single preview menu. Full screen hides the editor until you press Escape or choose Exit full screen.

In **Cards**, try **Share this document**. Open an avatar to view a profile, change individual access in **People**, or choose permissions and downloads in **Link settings**. Turning off **Public link** restricts the sample link while keeping individual access available. **Copy Link** copies an example URL. All sharing changes are local to the demo.

In **Dashboard**, use **Sidebar style** in the header to compare **Inset** (the default), **Sidebar** and **Floating**. The first frames the main content, the second docks the sidebar against the edge and the third floats the sidebar inside the frame. Below 768 px of dashboard width, all three use a drawer. The monitor menu lets you choose which style appears when you widen the preview. Switching styles keeps your filters and menu state.

## Scale and spacing

Open **Other → Scale & spacing**. Both settings apply to the light and dark modes together. The editor keeps its own dimensions even with **Follow selected theme** enabled.

| Setting | Default | Effect |
| --- | --- | --- |
| **Scale** | 100% | Changes text and rem-based dimensions together. Use the slider in 0.5% steps or enter a percentage from 80 to 125 with a decimal point or comma. |
| **Spacing** | 0.25 rem | Sets the step for Tailwind spacing and control dimensions. Text keeps its current size. Presets can set a different step. |

Both sliders stay visible. The chain beside **Spacing** starts linked on existing themes with a single spacing value. Click it to edit X and Y separately. Linking them again preserves both values. Move either slider to shift both by the same amount. For example, with X at 0.30 rem and Y at 0.20 rem, raising Y to 0.22 rem raises X to 0.32 rem. Arrow keys move in 0.01 rem steps from the current value, preserving fractional presets such as Linear’s 0.21875 rem. The axes stop together when either reaches 0.15 or 0.35 rem. Unlink them to change the difference. **Undo** restores both values in one step.

- **Spacing X** controls horizontal padding, margins and gaps between columns or items in a row.
- **Spacing Y** controls vertical padding, margins, row gaps and control height. Both dimensions of a square icon follow Y.

Try **Cards → Copy Link** with the Default preset and a 16 px browser font. At 125% the button grows from 32 to 40 px and its text from 14 to 17.5 px. With the chain linked, set Y to 0.2 rem to bring the height back to 32 px at the larger text size. Unlink and set X to 0.3 rem. The horizontal padding grows from 10 to 15 px per side and the button stays 32 px tall. Check readability, touch targets and narrow layouts when combining small values.

### Spacing overrides

**Other → Spacing overrides** lets you change one part of the layout while keeping global Spacing. Each value starts at **Global** and follows its axis until you edit it. Each pair has its own chain. Unlink it to change just X or Y. Linking alone keeps the current values. Moving a linked pair overrides both axes and preserves their difference. **Reset** returns the whole row to global spacing in both modes. The chain keeps its state.

| Override | Inherits | Affects |
| --- | --- | --- |
| **Control size** | Spacing Y | Height of Base Nova buttons, inputs, input groups, selects, toggles and horizontal tab lists. Icon buttons stay square. Text buttons fit their content and horizontal padding. |
| **Padding X / Y** | Matching global axis | Horizontal and vertical space inside elements. A stock select limits its vertical padding to fit its height. |
| **Gap X / Y** | Matching global axis | Column and row gaps, including Tailwind’s `space-x` and `space-y` utilities. |

The controls set a step in rem. On **Default**, try **Control size** at `0.21875` with global Spacing at `0.25`. At 100% and a 16 px browser font, a standard button and input become 28 px tall while a small button becomes 24.5 px. Text size, margins, SVG dimensions and card insets stay the same. Keep using the usual shadcn size props in JSX. Very small steps can crowd text and shrink touch targets.

### Spacing in CSS

The export keeps `--spacing` for Y and standard Tailwind dimensions. `--themattic-spacing-x: initial` follows that step locally. The five optional steps are `--themattic-control-size`, `--themattic-padding-x`, `--themattic-padding-y`, `--themattic-gap-x` and `--themattic-gap-y`. Use `initial` to inherit or a length such as `0.3rem` to override. Drafts, named themes and CSS exports remember each chain separately. The editor reads `--themattic-spacing-linked`, `--themattic-padding-linked` and `--themattic-gap-linked` in `:root` on import.

Install the full **Code** export once to update an existing **Custom** site. The included Tailwind v4 utilities handle numeric steps, including negative margins and fractional steps. Explicit lengths such as `px-[9px]` keep their own value. Browsers that support dividing two CSS lengths can scale Base Nova’s variable card insets and gaps separately. Other browsers keep the card’s native step for those utilities.

The export sets `--themattic-scale` once in `:root` and uses it for the `html` font size in the base layer. Install the full CSS even at 100% for live **Custom** updates. Check for an overriding `html` font size in your app. Lengths in rem follow the browser’s base size, including radii stored as rem. The Radius panel shows values at a 16 px reference. Fixed pixel sizes and viewport media query thresholds stay independent. Base Nova switches with fixed pixel tracks keep matching thumb sizes.

Built-in demos share a document with the editor. They apply the scale locally to Tailwind sizes, theme lengths and demo popups. Use **Custom** to check your own CSS, arbitrary lengths and container breakpoints in their actual document.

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

To run the editor browser workflow, install the Playwright browsers with `pnpm exec playwright install --only-shell chromium webkit`, then run `pnpm test:radius`. For one scenario and engine, use e.g. `pnpm test:radius spacing chromium`. The scale and spacing checks cover the editor and saved settings (`scale`, `scaleTheme`, `spacing`, `overrides`), CSS installation (`scaleCss`, `spacingCss`, `overridesCss`), older themes (`recovery`) and live updates (`custom`). The workflow starts local Vite servers, uses disposable browser profiles and compiles the downloaded CSS on a separate stock Base Nova page. Chromium also checks the clipboard against the download.
