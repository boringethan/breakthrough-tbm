# Breakthrough

A tunnel boring machine operator simulator that runs in the browser.

**Play it: https://boringethan.github.io/breakthrough-tbm/**

Each level is one twelve-hour shift, about three minutes of play. Pick the ground, pick a machine, then hold the face, steer to line and build rings until you break through into the shaft.

| Ground | Main danger | Best machine |
| --- | --- | --- |
| Stiff clay | Clogging | EPB shield |
| River sands | Blowout | Slurry or variable density |
| Massive granite | Cutter wear | Gripper or double shield |
| Boulder till | Boulders | Slurry or dual-mode |
| Fault zone | Lost grip | Double shield |
| Squeezing rock | Trapped shield | Single shield |
| Mixed face | Vibration | Dual-mode |
| Karst limestone | Cavities | Variable density |

Any machine can be used on any ground. Some choices end in a sinkhole.

The contracts run from 1 to 8, each adding a new problem, and all of them are open from the start. Progress saves in your browser.

## Controls

| Keys | What they do |
| --- | --- |
| `Q` `A` | Thrust up and down |
| `W` `S` | Cutterhead speed up and down |
| `E` `D` | Screw, air cushion, grippers or pea gravel, depending on the machine |
| `R` `F` | Foam, slurry flow, slurry density, water spray or shield lube |
| Arrows | Steer |
| `Space` | Start, stop, or lock a ring segment in place |
| `X` | Reverse the cutterhead |
| `M` | Change mode, on machines that have two |
| `C` `P` | Call for new cutters, probe ahead |
| `1` `2` `3` | Choose rock support on the gripper machine |
| `Esc` | Pause |

Mouse and touch work too: drag the levers, and press the guidance target to steer.

## Found something wrong?

If you run these machines and something is off, press **Send feedback** in the game. You need a free GitHub account. Your note becomes a ticket here, an agent drafts a fix, and a person reviews it before the game changes. [How that works](.github/feedback/README.md).

## Running it locally

Open `index.html` in a browser. There is nothing to install or build.

To check a change, run `node tests/drive.mjs` (simulated operators play every contract) and `node tests/page.mjs` (the real page in Chrome). Both need Node 22 or later and nothing else.

## How real is it?

Face pressures, torque, cutter loads and advance rates sit in realistic ranges, and the levers interact the way they do on a real machine. Time runs at 3.5 shift minutes per second, and steering drift is exaggerated so you can see it. It is a game, not an engineering tool.

Sources for the project notes shown after each shift: [Gotthard](https://www.herrenknecht.com/en/newsroom/pressreleasedetail/gotthard-base-tunnel-mechanized-tunnelling-completed-on-the-north-side/), [Elbe tunnel](https://www.tunnelsandtunnelling.com/analysis/driving-the-elbe-tunnel/), [Kuala Lumpur](https://enr.com/articles/9538-variable-density-slurry-tbms-debut-in-kuala-lumpur), [Guadarrama](https://tunneltalk.com/Spain-Nov2005-hard-rock-TBM-marathon.php), [Singapore granite](https://mdpi.com/2076-3417/10/9/3231), [Seattle and Vancouver](https://www.robbinstbm.com/wp-content/uploads/2018/06/Mosavat_NAT2018-1305.pdf), [squeezing ground](https://research-collection.ethz.ch/bitstream/20.500.11850/30014/2/603_2010_Article_103.pdf), [Crossrail names](https://railway-news.com/crossed-out-the-naming-of-the-crossrail-tbms/).

## Pullback

The same idea, one size down. [Pullback](pullback/README.md) is a horizontal directional drilling simulator in the same style: eight crossings, six rigs, and a pilot bore, a reamer and a pipe to pull home on each.

**Play it: https://boringethan.github.io/breakthrough-tbm/pullback/**
