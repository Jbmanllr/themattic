# Release notes

## Unreleased

### Radius

Open **Radius** in the theme controls to edit Base. The slider starts at 0–32 px in half-pixel steps. Type a finer value from 0 to 80 px, including a decimal point or comma. Press Enter or leave the field to commit. Escape cancels the entry. Invalid entries leave the preview and draft unchanged. Undo reverses a whole drag.

The editor uses 16 px per rem. Imported lengths above 80 px keep their original value and show a notice. Different light and dark radii stay independent through edits, saves and CSS transfers, even when both happen to match. **Link modes** copies the current mode’s value to the other mode and resumes shared edits.

Compact buttons now follow Base in the preview. Downloaded Tailwind CSS includes the 2XL, 3XL and 4XL radius scale used by the editor. Unitless zero works in radius calculations, so an XL card keeps its 4 px offset at Base zero.

**Buttons** and **Inputs** can now follow their native scale, use a fixed Custom radius or become pills. **Badges** and **Avatars** have their own controls. Open **More shapes** to edit **Tabs**, **Switches** and **Menus & selects**. The count includes edits in the collapsed section. Each family follows both modes until an import supplies different values. The [installation instructions](../README.md#install-the-css) explain how the exported Tailwind CSS styles stock Base Nova components and how to opt out locally.

### Storage and recovery

Drafts, named themes and the active mode still use `themattic.draft`, `themattic.saved` and `themattic.mode`. Missing radius properties receive native defaults in each palette, including the draft’s preset snapshot. Explicit zero survives. Drafts and presets can include an `independent` list of radius property names to track unlinked values.

Themes without any family keys retain native shapes. The editor fills only missing `radius-button`, `radius-input`, `radius-badge`, `radius-avatar`, `radius-tab`, `radius-switch` and `radius-trigger` entries before validation. A saved value of `initial` means the component’s native choice (Circle for avatars, Pill for switches, Auto elsewhere). Avatars and switches can follow Base with `var(--radius)`. The other families use `9999px` for Pill. Custom lengths use rem. Imported CSS fragments leave omitted properties unchanged. A full export includes all seven choices in both modes so reimporting it clears previous overrides. The new `--themattic-independent-radii` property in `:root` lists the unlinked names (for example `radius radius-button`) or `none`. Import uses this list only when both modes contain Base and all seven families. Different values always remain independent. Keep a copy of the original browser data before opening updated drafts in an older editor that rejects unfamiliar keys.

If a recovery message appears, keep this browser profile and origin until you’ve recovered your work.

1. Save current edits under a new name or download CSS. An unreadable draft stays in place with autosave paused. Valid named themes remain usable. Before replacing a damaged list on Save, the editor preserves its exact text under `themattic.recovery.saved.1` or the next available number. If that copy fails, Save leaves the list untouched.
2. Open browser developer tools and find Local Storage for the editor’s origin. Copy the original affected value and any recovery entries to files before editing anything. Keep the current named list too if you’ve saved more themes.
3. Repair a copy of the JSON. Restore the corrected draft or merge recovered named entries into the current list under its original key. To start fresh after backing up an unreadable draft, remove only `themattic.draft`. Reload and check both modes before discarding any backups.

### Workspace

Cards starts with **Share this document**. Try the permission menus, profile popovers and switches using local sample data. Switching between Controls and Preview on a phone preserves the demo’s state and scroll position. Changing the workspace layout resets the demo while keeping theme edits.

Inspector and Focus now move focus into the controls when opened. Escape dismisses nested menus first and returns focus to the opener when the panel closes. **Move controls** is available in wide Focus. Import notifications appear below the header so actions remain accessible.

### Custom preview

**Code** and **Custom** now explain how to install the Base Nova radius rules. The setup script echoes an optional `updateId` so **Variables received** confirms the latest theme update. Older scripts still work with ordered acknowledgements. If one goes missing, reload the preview or install the current script. Verify the styling on your development site. Live editing requires HTTP or HTTPS and a separate origin. Portable files support viewing only. See [Custom setup and removal](../README.md#preview-a-development-site-in-custom).
