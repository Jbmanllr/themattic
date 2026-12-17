# Relay and Mochi

Open **Overview**, select **14d**, then move the pointer away. Both themes reverse the foreground and fill on the chosen key. During the first preview, the outline and secondary buttons shared the same fill. A slight change of border was easy to miss at 320 px. Reversing the pair makes the selection visible even with the shadows off.

## Relay

The [OP-1 manual](https://teenage.engineering/guides/op-1/original/layout) pairs each encoder with a matching color on the display. Relay applies that relationship to the activity meter, primary actions and enabled switch. Amber marks secondary controls and the focus outline. The readout changes from dark teal on aluminum to bright mint on graphite.

[IBM’s specification](https://www.ibm.com/design/language/typography/typeface/) gives every Plex Mono glyph the same 600-unit width. That keeps the commas and figures aligned as the activity total changes. [Microsoft’s original border guidance](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/bb226804%28v%3Dvs.85%29) reverses highlight and shadow to suggest a depression. In Relay the upper-left edge catches the light on raised controls, while the lower-right edge catches it on fields and selected keys.

## Mochi

[Pentagram and Itaú](https://www.pentagram.com/work/banco-itau) developed a distinctive silhouette by rounding the sides as well as the corners of a familiar square. [Duolingo’s art team](https://blog.duolingo.com/shape-language-duolingos-art-style/) describes how a few recognizable shapes led to a new treatment for buttons. Mochi repeats a capsule in the chart, controls and slider. Editable fields have straighter sides so they remain recognizable beside those buttons.

[Nunito’s rounded terminals](https://github.com/google/fonts/blob/main/ofl/nunito/DESCRIPTION.en_us.html) carry that contour into the letters. [Adobe Spectrum’s nested corner guidance](https://spectrum.adobe.com/foundations/styles/object-styles/rounding) suggests a practical way to repeat it inside a menu. The default 20 px corner encloses a 14 px item and 6 px of padding. Increasing the horizontal padding reduces the inner radius automatically.

## Seven choices on the same screen

| Choice     | Relay                                                                   | Mochi                                                                   |
| ---------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Color      | Teal actions, amber keys and red errors on cool metal.                  | Raspberry actions, mint controls and custard badges on cream or plum.   |
| Typography | IBM Plex Mono at 13 px for controls and 15 px bold for card titles.     | Nunito at 15 px for controls and 19 px with weight 900 for card titles. |
| Framing    | A rule and a darker strip separate the settings footer.                 | The footer shares its card surface and follows the field alignment.     |
| Spacing    | 14 px inside a standard card and 30 px high controls.                   | 22 px inside a standard card and 40 px high controls.                   |
| Shape      | Square meter bars, narrow rectangular slider grip and 3 px key corners. | Rounded bars, a circular slider grip and a 28 px card radius.           |
| Depth      | Crisp opposing edges, then a short offset under menus.                  | A solid 3 px edge under the primary key and a softer shadow below.      |
| Motion     | An 85 ms response with a 1 px press.                                    | A 190 ms response with a slight overshoot and a 2 px press.             |

These are default measurements. The [theme definitions](../tools/tactile.mjs) use relative type sizes and independent scales for control height, gaps and padding.

## What survives an edit

[Systheme’s design study](https://github.com/Jbmanllr/systheme/blob/1278137f4bf1c59146c6a55f4e77803ef2a5ec7b/docs/research/design-foundations.md) proposes nine possible exchanges. Systheme’s local ADR 0003, _Compose design axes on a stable application structure_, settles on seven core axes and keeps finish separate. Try removing Relay’s card shadow. The footer rule still groups the switch with its action. Removing the field shadow also removes the bevel because the Lab currently paints both through the same token.

The [composition study](https://github.com/Jbmanllr/systheme/blob/cd5b6dd6a6adfa23e5f6c8ea69fd3f5e9ef8f8f5/docs/research/composing-themes.md) asks which choices a variation inherits. In Mochi, the menu item follows both the menu radius and the padding step. A fixed item radius would lose that relationship. This example demonstrates a live formula within one preset. The two presets remain independent.
