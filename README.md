# 🚲 Bike Utils

A tiny collection of browser-based utilities for cyclists. No build step, no
dependencies — just static HTML, CSS, and JavaScript served via GitHub Pages.

## Tools

### Gear Ratio Visualizer
Type in the tooth counts for your chainring(s) and cassette and see the spread
of gear ratios your drivetrain produces. Add a second setup to compare two
drivetrains side by side.

- Each dot is one chainring × cog combination, placed by its ratio.
- The bar under each setup shows its full range (lowest → highest gear).
- Stats show lowest/highest gear, the overall range %, and combo count.

## Roadmap
- Tools for understanding climbs (gradient, VAM, gearing for a given slope).

## Development
Everything runs client-side. To preview locally:

```sh
python3 -m http.server
# then open http://localhost:8000
```

## Deployment
Hosted with **GitHub Pages**. In the repository settings, set
**Pages → Build and deployment → Source** to *Deploy from a branch* and pick
the branch's root (`/`). The site is served from `index.html`.
