# Pullback

A horizontal directional drilling operator simulator that runs in the browser. It is a companion to [Breakthrough](https://boringethan.github.io/breakthrough-tbm/), the tunnel boring machine game.

**Play it: https://boringethan.github.io/breakthrough-tbm/pullback/**

Each job is one crossing, about three minutes of play. Pick the crossing, pick a rig, then drill the pilot bore along the pink line, pull a reamer back through it, and pull the pipe home behind that.

| Crossing | Main danger | Best rig |
| --- | --- | --- |
| High street | Other people's pipes | Ferret, a compact rig with a jetting head |
| River crossing | Frac-out | Otter, a maxi rig steered by gyro |
| Granite spur | Bit wear | Marmot, an air hammer |
| Cobble outwash | Boulders | Gopher, a dual rod rig |
| Rail yard | Interference | Otter |
| Swelling marl | Stuck pipe | Wombat, a mud motor |
| Rockhead | Glancing off the rock | Aardvark, a maxi rig with a mud motor on a wireline |
| Karst landfall | Lost returns | Aardvark |

Any rig can be sent to any crossing. Some choices end up in the river.

## Controls

| Keys | What they do |
| --- | --- |
| `Q` `A` | Thrust going out, pullback coming home |
| `W` `S` | Rotation, or bit speed on the dual rod rig |
| `E` `D` | Mud flow, or air on the hammer |
| `R` `F` | Mud viscosity, foam on the hammer, or water ballast when pulling a big pipe |
| Arrows | Steer: she stops turning, points the tool face that way and pushes |
| `Space` | Start, stop and go |
| `X` | Back up a rod and drill it again |
| `C` | Wiper trip, to clean the hole |
| `B` | Trip out for a new bit |
| `P` | Pothole ahead, where there are services |
| `1` `2` `3` | Choose the reamer |
| `Esc` | Pause |

Mouse and touch work too: drag the levers, and press a side of the guidance target to steer that way.

## Running it locally

Open `index.html` in a browser. There is nothing to install or build.

To check a change, run `node tests/drive.mjs` from this folder. Scripted drillers play every crossing with every rig, straight from `index.html`, and the run fails if a rig no longer matches its rating on the menu. It needs Node 22 or later and nothing else.

## How real is it?

The six rigs have the thrust, torque, pump and rod length of real compact, midi and maxi rigs. Pitch reads in percent and the tool face as a clock position, the way a locator shows them, and you steer by stopping rotation and pushing. Mud pressure against what the ground will hold, hole cleaning, lost returns, bit wear, rod bending and the pull on the pipe all push on each other the way they do on a job.

Some of it is simplified. One reaming pass opens the hole, however big the pipe. One lever, in Marsh funnel seconds, stands for the whole mud recipe. The section shows depth only, and left and right appear on the guidance screen. The clock runs fast, from two job minutes a second under the high street to more than twenty under the sea, and steering drift is exaggerated so you can see it. It is a game, not an engineering tool.

Sources for the notes shown after each job: [locator display](https://manualmachine.com/dci/digitrakmarkiii/21607525-operators-manual), [Lake Sakakawea](https://www.mottmac.com/en-us/projects/bakken-missouri-river-crossing/), [hard rock accuracy](https://utilitymagazine.com.au/how-accurate-is-a-typical-hdd-pipe-installation/), [mud additives](https://protips.vermeer.com/underground/2019/05/16/making-sense-of-hdd-drilling-fluids-part-3), [reactive clay](https://protips.vermeer.com/underground/2018/04/23/how-to-plan-and-mix-your-best-hdd-drilling-fluid/), [steering tools](https://trenchlesspedia.com/a-quick-guide-to-underground-hdd-steering-and-tools/2/4552), [rock interface](https://www.geoengineers.com/wp-content/uploads/2018/02/6H-The-HDD-Evaluation-and-Design-Process-Notes-1.pdf), [Hong Kong record](https://threerunwaysystem.hongkongairport.com/en/three-runway-system/project-updates/new-aviation-fuel-pipelines-set-world-record/), [the egrets](https://ascelibrary.com/doi/10.1061/9780784482490.075).
