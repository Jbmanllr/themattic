# Folio and Raster

In **Overview**, select **14d** and move the pointer away. Folio marks the interval with the same thick left edge that starts each card. Raster encloses it in a double-weight blue outline. The two controls shared a pale fill with their neighbors in the first preview. These small changes keep the chosen interval visible at rest.

## Folio

[Coralie Bickford-Smith’s account of the Penguin English Library](https://www.penguin.co.uk/discover/articles/coralie-bickford-smith-penguin-english-library) describes the spine as a defining constraint across 100 designs. On [Clothbound Classics](https://www.penguin.co.uk/discover/articles/clothbound-classics-little-history-making-of), the difficulty of covering cloth evenly with foil led her to open up the negative space. Folio gives one edge the color of the binding and leaves a generous paper margin before the first letter. The large navigation rail and the tiny interval selector share that relationship.

[Pentagram’s Penguin Press redesign](https://www.pentagram.com/work/penguin-press) identifies a hazard in shrinking fine rules and delicate lettering to screen size. Folio keeps [Production Type’s optically sized Newsreader](https://productiontype.com/font/newsreader/newsreader-display) for titles and the activity total. Small controls use Source Sans 3 at 610. [Paul Hunt’s account of its semibold master](https://blog.adobe.com/en/publish/2020/11/30/whats-new-in-source-sans-3) explains how he strengthened thin crossbars and diagonals at intermediate weights.

## Raster

[Poster House’s Swiss Grid exhibition](https://swissgrid.posterhouse.org/) shows two kinds of emphasis. In Müller-Brockmann’s _Medea_, one enlarged letter anchors the composition. In Lohse’s _Ausstellung Musikinstrumente_, the exhibition hours align on the right. Raster gives the existing activity total the largest type on the page and keeps repeated field and action insets equal. The sans is a contemporary choice. [Omnibus-Type](https://www.omnibus-type.com/fonts/archivo/) traces Archivo to American grotesques and originally designed it for headlines and highlights.

[IBM’s Carbon grid guidance](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/guidelines) distinguishes alignment of container edges from alignment of text inside them. Raster repeats a 16 px interval on either side of the card frame on desktop. The surrounding grid and reading order stay with the application.

## Seven choices on the same screen

| Choice     | Folio                                                                                              | Raster                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Color      | Mulberry ink on ivory, pale rose on plum in dark mode. Teal signals focus.                         | Black and white exchange roles. Cobalt actions lighten to cornflower blue at night.                        |
| Typography | Newsreader at 36 px for the heading and 22 px for card titles. Source Sans 3 at 15 px for actions. | Archivo at 32 px and weight 790 for the heading, 20 px and 740 for card titles, 14 px and 650 for actions. |
| Framing    | A 3 px spine runs past the footer. A fine rule divides its contents.                               | A single outline encloses each card. A shaded footer shares the frame.                                     |
| Spacing    | 24 px card padding, 4 px between title and description, 38 px default controls.                    | 16 px card padding, 12 px control insets and 32 px default controls follow a 4 px step.                    |
| Shape      | Slightly softened page corners, round switch ends and a circular slider grip.                      | Square corners, rectangular switches and a narrow 8 × 20 px slider grip.                                   |
| Depth      | Menus and dialogs cast soft violet shadows. The spine is a zero-blur shadow layer.                 | Flat surfaces. A 2 px outline separates a floating menu or dialog from the page.                           |
| Motion     | Controls ease out over 175 ms.                                                                     | Controls change in 80 ms with linear easing and stay in place on press.                                    |

## What to compare

Keep Folio’s typography and try Raster’s spacing. The smaller inset can give the title more width while the field text retains its size. This follows the distinction between [the relationships a theme carries](https://github.com/Jbmanllr/systheme/blob/1278137f4bf1c59146c6a55f4e77803ef2a5ec7b/docs/research/design-foundations.md) and [what a saved variation inherits](https://github.com/Jbmanllr/systheme/blob/cd5b6dd6a6adfa23e5f6c8ea69fd3f5e9ef8f8f5/docs/research/composing-themes.md). The [definitions](../tools/editorial.mjs) use the seven axes from Systheme ADR 0003 as a design checklist. They supply two independent presets. Clearing Folio’s card shadow also removes the spine because the lab currently draws both through the same token.
