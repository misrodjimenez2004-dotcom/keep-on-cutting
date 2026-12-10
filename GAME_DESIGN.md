# Keep on Cutting

Keep on Cutting is a finite top-down idle incremental game. An immense, continuous field conceals a treasure marked by an X. The player grows a fleet of autonomous equipment and clears grass until the treasure is uncovered. The target for a completed run is 6–13 hours, subject to balancing after the ending and later equipment are implemented.

## Playable foundation

- The player starts with one pair of scissors. Equipment wanders, cuts independently and seeks surviving grass after exhausting a patch. Players reposition individual tools by dragging them. There is no direct manual cutting or assignment system.
- Each tile pays $1 once when destroyed. Grass stays cleared. The shop sells unlimited quantities of each equipment type with configurable geometric price scaling. The free starter counts toward the owned quantity and the scissors price. Each purchase spawns near the camera center.
- The field is 2,048 × 2,048 tiles. Bounded panning, anchored wheel and pinch zoom, keyboard controls and a recenter button move between individual tool animations and a full-field view.
- Grass has multiple greens with pixel blades and occasional natural highlights. Brown soil shows each tool's trail, with a limited pool of short-lived clipping particles. Equipment uses original placeholder pixel art.
- The interface shows money, equipment and zoom, with settings for particles and a manual save. It displays no treasure progress.
- Local progress records money, equipment counts through the equipment list, positions, facing, grass destruction and the particle setting. Autosaves run periodically and on page exit/backgrounding. Hidden and closed sessions accrue no earnings.

| Equipment | Initial base price | Price multiplier | Movement and cutting |
| --- | ---: | ---: | --- |
| Scissors | $12 | 1.11 | Slow stop-and-go wandering, short snips, animated blades |
| Garden shears | $64 | 1.12 | Longer sweeps, wider snips, visibly larger blades |
| Weed eater | $270 | 1.13 | Tight turning arcs, fast circular trimming, spinning head and clippings |
| Push lawn mower | $950 | 1.14 | Long, straighter runs with a wide rectangular deck and animated wheels |

Prices and production rates are provisional. The final progression may add equipment upgrades. Prototype spending is limited to buying tools.

## Field and performance

Grass starts implicitly intact. Modified 32 × 32 chunks use one destruction bit per tile; fully cleared chunks store a marker. Save version 1 stores only changed chunks and equipment state. The renderer uses Canvas 2D with repeated procedural grass textures, cached soil chunks, camera culling, bounded particles and distance-based detail. Simulation uses a fixed 30 Hz step with staggered cutting intervals. Rendering and simulation share no per-tile DOM nodes or physics objects. The data model defines short, regular, tall and dense grass health values. Regular grass takes one hit in this build; density generation and multi-hit cutting remain future work.

## Equipment roadmap

- Early game adds riding mowers and tractors after the four prototype tools.
- Midgame introduces fire, lightning, chain lightning, tornadoes and other elemental effects.
- Late game introduces tanks, helicopters, large explosions, orbital lasers and other large-scale cutting effects.

Each addition should have a recognizable movement pattern, power footprint and animation. The field should become increasingly chaotic as multiple effects run simultaneously.

## Hidden artwork

Future decorative pixel-art patterns appear beneath grass as it is cut. The patterns have no relationship to the treasure and give no location hints.

## Treasure and definitive ending

A future build will choose a hidden, randomized clearing threshold. Once it is reached, the game will place an X under a randomly selected patch of surviving grass. The player uncovers it through ordinary cutting. Fully uncovering the X triggers a special discovery sequence and ends the game. The interface must never expose the threshold, treasure location, completion percentages, proximity hints or notices that the X has been placed.

There are no prestige systems, advertising, multiplayer, microtransactions, employees or regrowing grass in the design.
