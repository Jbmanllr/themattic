# Blockprint and Velocity

The same workspace, two ways to lead the eye. Blockprint makes a card read as a separate sheet. Velocity puts a rule above each result and a shorter one below the selected interval. Both keep the page grid, reading order and control behavior intact.

## Blockprint

[MoMA’s screenprint entry](https://www.moma.org/collection/terms/screenprint) identifies a flat, crisp edge as a characteristic of the process. [The Met’s demonstration](https://www.metmuseum.org/perspectives/materials-and-techniques-printmaking-screenprint) shows the separate stencils and registration involved in multicolor printing. The diagonal offset here deliberately exposes a second layer. Only the edge moves. Small letters and icons stay aligned.

[Pentagram’s Public Theater campaign](https://www.pentagram.com/news/the-public-theater-2014-2015-campaign) uses alternating bands of type and flat grounds to carry an identity across sizes. The lab keeps one strong band for the card footer. [Florian Karsten’s Space Grotesk](https://floriankarsten.github.io/space-grotesk/) retains details from Space Mono in a proportional face designed to work at text sizes. A single family can carry both the tightly set workspace title and the editable field.

## Velocity

In the [New York City Marathon runner guide](https://webassets.nyrr.org/nyrrwebsiteassets/TCSNYCM25_RunnerGuide_Mobile_M.pdf), a bib’s background identifies the start location, a number identifies the wave and a letter identifies the corral. That division of labor suggested keeping the interval legible and giving the selected one a physical underline. [COLLINS’ Nike Run Club case study](https://wearecollins.com/case-studies/nike-run-club/) assigns expressive type to speed sessions and numerals to distance plans. Here, width and weight separate the headline from its supporting text. [Jeremy Tribby’s Barlow notes](https://github.com/jpt/barlow/blob/main/DESCRIPTION.en_us.html) trace the family to California transport lettering. The condensed cut fits short titles while the regular width gives names and form labels room.

## Seven choices on the same screen

| Choice     | Blockprint                                                                                                           | Velocity                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Color      | Lemon paper, pink controls and ultramarine actions. At night, yellow becomes the action and pink carries the offset. | Icy whites and navy with a bright orange rule. A deeper orange carries white text in daylight. At night, a lighter orange takes navy text. |
| Typography | Space Grotesk 700 with tight title spacing. Mixed case keeps long names recognizable.                                | Barlow Condensed 800 for the page heading, 700 for card titles. Full-width Barlow for controls.                                            |
| Framing    | A 2 px outline encloses each sheet. The footer has its own divider and ink.                                          | A 3 px top rule starts each result. A lower stroke distinguishes the chosen interval after hover ends.                                     |
| Spacing    | Five grid units inside cards and ten for standard control height.                                                    | Four and a half units inside cards, eight for menu rows and twelve for large actions.                                                      |
| Shape      | Square cards, controls, slider grips and switch tracks.                                                              | Nearly square panels, curved buttons and narrow vertical grips.                                                                            |
| Depth      | Menus, cards and dialogs step out by 4, 5 and 7 px, respectively. All edges stay sharp.                              | Flat cards. Only floating menus and dialogs get a diffuse shadow. The top rule uses a zero-blur shadow layer.                              |
| Motion     | A two-step 90 ms transition and a 2 px diagonal press follow the ink offset.                                         | A 120 ms transition decelerates sharply. A 1 px vertical press keeps the button aligned.                                                   |

## What should survive a swap

[Systheme’s design foundations](https://github.com/Jbmanllr/systheme/blob/1278137f4bf1c59146c6a55f4e77803ef2a5ec7b/docs/research/design-foundations.md) proposes testing framing independently from depth. Turn off the card shadow. Blockprint retains its outline. Velocity loses its orange rule because Core Lab currently paints it in the shadow stack. Its lighter card fill and spacing still separate adjacent sections. This is a useful limit to test when exchanging depth alone.

[Systheme’s composition study](https://github.com/Jbmanllr/systheme/blob/cd5b6dd6a6adfa23e5f6c8ea69fd3f5e9ef8f8f5/docs/research/composing-themes.md) distinguishes a shared reference from a copied value. Try changing the horizontal padding step, then increasing the type scale. Field and action insets follow the first edit. The second keeps their ratios while the typography grows. The presets make no promise of linked variation inheritance.
