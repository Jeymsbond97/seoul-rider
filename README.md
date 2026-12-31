# Seoul Ride

A 3D bicycle ride through Seoul in the browser. A boy rides 8.7 km at true scale: from Sillim Station along the Dorimcheon and Anyangcheon streams, under Line 2, and through the streets to Yangpyeong Station.

![Riding under the Line 2 viaduct](docs/viaduct.jpg)

| | |
|---|---|
| ![Start menu](docs/menu.jpg) | ![Evening by the Anyangcheon](docs/evening.jpg) |

## Run it

Node.js and an internet connection are needed; three.js and the fonts load from a CDN.

```sh
npm install
npm start
```

Open http://localhost:5173.

## Play

Four modes: free ride, reach work before 9:00, carry four iced coffees without spilling, and arrive dry in the rain. Uzbek, English and Korean.

| Key | Action |
|---|---|
| `W` `S` / `A` `D` | pedal, brake / steer |
| `Shift` / `Space` | sprint / hop |
| `B` / `V` | bell / camera |
| `F` / `R` | ride by itself / back to the path |
| `Esc` | menu |

## Code

| File | Holds |
|---|---|
| `site/js/geo.js`, `bike.js` | map, layered surfaces and bicycle physics, without drawing |
| `site/js/world.js` | city, streams, streets, Line 2, sky |
| `site/js/rider.js`, `life.js` | the boy; people, traffic, trains, coins |
| `site/js/main.js`, `words.js`, `audio.js`, `kit.js` | rules, texts, sound, mesh helpers |
| `site/data/corridor.json` | prepared map data |
| `tools/robot.mjs` | a robot that rides the whole route: `npm run robot` |
| `tools/shot.mjs` | screenshots: `npm run shot -- '[{"name":"a","s":2230,"n":60}]'`; set `CHROME` to the browser's path if it is not found |
| `tools/prep.py` | builds the map data; needs numpy, scipy, shapely, matplotlib and a clone of seoul-3d-atlas: `python3 tools/prep.py seoul-3d-atlas/dist/data` |

## What is real

Main streets, streams and terrain follow open map data. About 19 % of the buildings are real; the rest are generated, because the open map is thin here. The exact line of the path beside the stream, ramps, stations, trees and signs are invented, and the building at the goal is placed approximately. Small side streets are not included yet.

## Data and licences

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, through OpenFreeMap and [seoul-3d-atlas](https://github.com/synabreu/seoul-3d-atlas). `site/data/corridor.json` is derived from it and is available under the ODbL 1.0.
- Elevation: Mapzen, AWS Terrain Tiles
- [three.js](https://threejs.org), MIT
