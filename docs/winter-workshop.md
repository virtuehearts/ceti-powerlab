# Winter Workshop — PowerLab 1.4 candidate

A visual and renderer-only pass on the existing v1.3 campaign. The gameplay economy, battery protection, skill queue, story/ending rules, local AI, signed ledger and sound engine are not changed.

## What's different

- A more atmospheric apartment workshop with a layered procedural Toronto skyline, time-of-day lighting, actual weather-driven snow, window framing, radiator, walnut workbench, keyboard, ventilation and cable conduits.
- A 10-bay rack that represents each installed worker. Disabled, enabled/idle and assigned workers have different lights; hot active workers turn amber. V100-class bays have twin animated fans. Uninstalled slots stay empty.
- UPS state and protected reserve marker are read from the simulation. Solar and utility particles follow measured simulation power routes, not scripted activity. The Mya node and portrait sit at the workstation.
- Lab / Rack / Power / Mya camera presets, pointer orbit, plus/minus zoom, keyboard arrows and Home. In-scene buttons inspect the corresponding hardware through the existing controls.
- Live HUD for protected runtime, assigned workers, stage and credits; monitor reports calculated rate, research power, rack temperature and loss when available. Grid outages dim the lab but the critical node stays lit while online.
- Graphics quality Auto / Eco / High, persisted locally. Auto adjusts resolution against CPU render submission time; Eco simplifies nonessential effects and reduces redraw frequency. The game throttles during local AI load/generation and honors reduced motion. A failed/lost WebGL context immediately switches to the original 2D renderer; reload to retry WebGL.
- Static room geometry is batched into cached material buffers. The texture assets are generated in the browser or reuse shipped CETI gallery artwork; no new dependencies or remote assets.

## Local proof

Run:

```sh
node tests/renderer_smoke.cjs
python3 run_local.py
```

The Node test executes the actual renderer against fake Canvas and WebGL interfaces and asserts state, camera controls, geometry submission, throttling, full rack, offline mode and fallback. It is **not a GPU shader or screenshot test**.

The existing Chromium campaign playtest also has new camera/quality checks and saves rack/power close-up screenshots. Run `python3 tests/playtest.py` in an environment with Playwright and a working Chromium binary. Review the desktop and 390px screenshots and repeat on a real mobile device before releasing. Full Chromium and mobile performance were not verified in the development environment used for this candidate.

No real model training, electric meter readings, credits or financial transactions are represented. The simulation and real ledger distinction stays unchanged.
