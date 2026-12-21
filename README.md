# Ruska's electron microscope

A working virtual copy of the magnetic electron microscope Ernst Ruska finished in Berlin in November 1933, the first to show finer detail than a light microscope. Set the coil currents, focus a charred cotton fibre at up to 12,000 times and photograph the screen. The 1931 two-coil apparatus of Knoll and Ruska is included for comparison.

**Open it:** https://kyledent.github.io/ruska-electron-microscope/

## What you can do

- Turn the 3D column and cut it open from cathode to cassette.
- Set the beam voltage, tube current, and the condenser, objective and projector currents.
- Focus on the two fluorescent screens, and watch the image turn as the currents change.
- Measure the magnification stage by stage from a 0.1 mm stop, as Ruska did.
- Watch a fresh cotton fibre char in the beam, and foils break up.
- Photograph the final screen through the side window, and measure the plate.
- Remove the supply ripple, or compare with a light microscope at the same enlargement.
- Switch to the 1931 apparatus and lay two mesh images on top of each other.

## What is original and what is inferred

Most of the hardware comes from Ruska's own description, [Z. Physik 87, 580–602 (1934)](https://iubemcenter.indiana.edu/doc/ruska/ruska-on-progress-in-the-construction-and-performance-of-electron-microscopes.pdf), and from the section drawing of 1976 in his [Nobel lecture](https://www.nobelprize.org/prizes/physics/1986/ruska/lecture/).

- **From the 1934 paper:** the order of the parts, 1.20 m from cathode shield to cassette floor, the 22 cm discharge tube, the eight-place specimen wheel, the 0.1 mm specimen stop, the 6 mm objective focal length and 0.5 mm objective stop, the 10 cm zinc sulphide screens, the plate camera at ⅞ size, 75 kV, about 1 mA and 30 000 cm of smoothing capacitance.
- **From the drawing:** the heights of coils, tubes and screens. They are read off a small reproduction, so expect errors of several millimetres.
- **Inferred:** pole-piece gaps and bores, which the paper leaves to Ruska's dissertation. They are chosen so the model gives his 85 times at the first screen and 12,200 times in all. With them the objective focal length comes out at 5.4 mm, not his 6 mm.
- **Assumed:** 3000 turns on each coil, a 0.2 mm cathode crater, a tenth of the tube current passing the anode, a 0.8 mm hole in the first screen, and every colour.
- **The 1931 apparatus:** only its three magnifications are published (13, 4.8 and 17.4 times). One set of distances reproduces them as 13.0, 4.8 and 17.7. The overall size and the mesh spacings are assumed.

## Physics

Each coil has a bell-shaped field along the axis. Focus, magnification and image rotation come from tracing two rays through the summed fields with a relativistic voltage. Blur combines defocus, the spread of electron energies from supply ripple, spherical aberration and diffraction. Contrast comes from electrons scattered beyond the objective stop. Specimen temperature balances the energy the beam leaves behind against conduction to the stop and radiation.

Screen brightness is tied to one remark of Ruska's: with 2 mA and the cathode imaged on an open stop, the picture could still just be seen at 50,000 times.

With the stated 30 000 cm capacitor and 1 mA, the supply ripple is about 300 V. At an illumination bright enough to photograph, that alone gives an edge about 35 nm wide. Ruska measured about 25 nm and suspected the lenses were not the only cause.

Scattering uses a formula meant for thicker layers, and foil damage is a rate, not a mechanism. Trust positions, magnifications and trends more than exact darkness.

## Files

| File | Contents |
|---|---|
| `physics.js` | Lens fields, ray trace, aberrations, supply ripple, scattering, stopping power and heating |
| `instrument.js` | The 3D models of both instruments |
| `app.js` | Specimens, screens, plate camera and controls |
| `style.css`, `index.html` | The page |
| `tests/` | Physics checks |

There is no build step. Serve the folder with any static server:

```
python -m http.server 8000
```

Run the checks by opening `/tests/`, or with `node tests/check.js`. They compare the ray trace with Busch's weak-lens formula and Glaser's exact results for the bell field, the chromatic constant with a retrace at a higher voltage, and the model with the magnifications Ruska published for both instruments.

## Credits

- E. Ruska, "Über Fortschritte im Bau und in der Leistung des magnetischen Elektronenmikroskops", Z. Physik 87, 580–602 (1934).
- E. Ruska, "The development of the electron microscope and of electron microscopy", Nobel lecture, 1986.
- M. Knoll and E. Ruska, "Das Elektronenmikroskop", [Z. Physik 78, 318–339 (1932)](https://doi.org/10.1007/BF01342199).
- Drawn with [three.js](https://threejs.org).

None of the figures from these papers are included.

Built with [Claude Code](https://claude.com/claude-code).

## Licence

Copyright 2026 Kyle Dent. Licensed under the [Apache License 2.0](LICENSE).
