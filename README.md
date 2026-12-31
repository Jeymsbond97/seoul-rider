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

The city reacts. Trees, lamps and walls stop the bicycle, and a hard hit throws the rider off. Cars keep to their lanes on the right, stop at red, queue, leave junctions clear, brake, honk, or hit him if he appears too suddenly. People keep to the pavement and wait at the kerb before they cross. Those who are knocked over get up, and then run away or fight back. He can get off, walk, box, and take and drive cars. There is no blood; whoever goes down gets up again.

| Key | Action |
|---|---|
| `W` `S` / `A` `D` | pedal or walk, brake or back / steer |
| `Shift` / `Space` | sprint / hop or jump; handbrake in a car |
| Mouse / wheel | look around in all directions / zoom; click once to catch the pointer |
| `E` | get off, get on, take a car, get out |
| Click or `J` | punch, on foot |
| `B` / `V` | bell or horn / camera |
| `F` / `R` | ride by itself / back to the path with the bicycle |
| `Esc` | menu |

## Code

| File | Holds |
|---|---|
| `site/js/geo.js`, `bike.js` | map, layered surfaces and bicycle physics, without drawing |
| `site/js/world.js` | city, streams, streets, Line 2, sky |
| `site/js/rider.js`, `human.js`, `player.js` | the boy on the bicycle; people with joints and poses; the boy on foot |
| `site/js/crowd.js`, `cars.js`, `life.js` | people and how they react; traffic and driving; trains, signals, coins |
| `site/js/net.js` | the road network: lanes, junctions, signals |
| `site/js/action.js`, `camera.js` | falls, fights and taking cars; the turning camera |
| `site/js/main.js`, `words.js`, `audio.js`, `kit.js` | rules, texts, sound, mesh helpers |
| `site/data/corridor.json` | prepared map data |
| `tools/robot.mjs` | a robot that rides the whole route: `npm run robot` |
| `tools/traffic.mjs` | watches the traffic for contacts, spins, leaps and red lights: `node tools/traffic.mjs 8` |
| `tools/shot.mjs` | screenshots: `npm run shot -- '[{"name":"a","s":2230,"n":60}]'`; set `CHROME` to the browser's path if it is not found |
| `tools/prep.py` | builds the map data; needs numpy, scipy, shapely, matplotlib and a clone of seoul-3d-atlas: `python3 tools/prep.py seoul-3d-atlas/dist/data` |

## What is real

Main streets, streams and terrain follow open map data. About 19 % of the buildings are real; the rest are generated, because the open map is thin here. The exact line of the path beside the stream, ramps, stations, trees and signs are invented, and the building at the goal is placed approximately. Small side streets are not included yet. Lanes, one-way directions and signal timing are worked out from the shape of the streets, not from official data.

## Data and licences

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, through OpenFreeMap and [seoul-3d-atlas](https://github.com/synabreu/seoul-3d-atlas). `site/data/corridor.json` is derived from it and is available under the ODbL 1.0.
- Elevation: Mapzen, AWS Terrain Tiles
- [three.js](https://threejs.org), MIT
