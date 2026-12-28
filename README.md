<div align="center">

# DIVYA · The Five Divine Trials

## [▶ Play DIVYA in your browser](https://divya-five-trials-8oqz.onrender.com/?webgl)

**[Automatic graphics](https://divya-five-trials-8oqz.onrender.com/) · [Test report](docs/QA.md)**  
On the free host, let the Render wake-up page finish. Choose **Begin Journey** once the temple appears.

![Saved journeys and victories](https://divya-five-trials-8oqz.onrender.com/api/trials.svg)

**A third-person puzzle adventure through the mountain temples of Devagiri**

![Last change](https://img.shields.io/github/last-commit/vinaykumar-star/divya?style=flat-square&color=bd843b)
![Repository size](https://img.shields.io/github/repo-size/vinaykumar-star/divya?style=flat-square&color=296862)
![Open issues](https://img.shields.io/github/issues/vinaykumar-star/divya?style=flat-square&color=bd843b)

[![DIVYA menu over the mountain temple](docs/title.jpg)](https://divya-five-trials-8oqz.onrender.com/?webgl)

</div>

The flame on Devagiri has faded. Arjun must find five blessings, carry water from a hidden spring and read the inscriptions left along the ascent. Save a copy of your progress in Settings before changing devices.

| Temple | Trial | What to watch |
| --- | --- | --- |
| Ganesha | Wisdom | Count the offerings and follow the lamp inscription. |
| Hanuman | Strength | Balance moments about a pivot. Release on the upswing. |
| Shiva | Transformation | Connect downhill channels and measure four litres. |
| Vishnu | Balance | Time rotating sectors and trace the reflected light. |
| Durga | Courage | Revisit your journal, arrange eight symbols and outrun the falling path. |

## First steps

Select **Begin Journey** and head toward the lamps. Use **E** near a court. **H** offers a clue and **J** reopens the inscriptions. Story mode provides timed guidance. Pilgrim mode strengthens the gusts and shortens the final countdown.

| Input | Action |
| --- | --- |
| WASD · Mouse | Move · Look |
| Shift · Space · Ctrl | Sprint · Jump or climb · Slide |
| F · Space | Hold to catch a rope while airborne · Release on the forward swing |
| E · Left click | Interact in a court |
| Right click · Q | Focus · Inspect |
| H · J · R | Hint · Journal · Reset mechanism or checkpoint |
| Esc · F11 | Pause · Browser fullscreen |

<details>
<summary>Open the gallery</summary>

![Forest gateway](docs/journey.jpg)

![The seven diyas](docs/lamps.jpg)

![Mirror routing](docs/mirrors.jpg)

</details>

## Run from source

Use Node 22.14 or later with npm. A desktop browser with WebGL 2 is recommended. The game attempts WebGPU first. Append `?webgl` to force WebGL 2.

```sh
npm ci
npm run dev
```

The Vite development server uses browser saves. For a production build and the same-origin save API, run the following commands.

```sh
npm test
npm run build
npm start
```

Open [localhost on port 3000](http://localhost:3000). Supply `DATABASE_URL` through the server environment for Postgres. The server creates [its table](schema.sql) on startup. A static host can serve `dist/` with local saves only. Serve WASM as `application/wasm`.

## Player data

A first-party HttpOnly cookie links the browser to a single save. The database stores a digest of that identifier, the latest checkpoint, puzzle state, difficulty, elapsed time, counts of falls, hints and moves, best completion time and timestamps. No email, name or sign-in is needed. The public badge uses totals only. These client-reported times are unsuitable for competitive rankings.

- **Export save** downloads a JSON backup. **Import save** restores it in a new browser.
- **Delete save** removes the local checkpoint and requests removal of the connected server record. Check the confirmation if the server is unavailable.
- Render's [free database](https://render.com/docs/free) expires after 30 days. Local saves remain in the browser. A sleeping free service can take time to wake up.

## Deployment

[render.yaml](render.yaml) provisions a free Node web service and a private free Postgres database in Singapore. Connect a Render Blueprint to the main branch and review both plans before applying. It injects the internal database URL into the server only. The health route is `/healthz`. There is no database credential in the browser build.

## Inside the project

| Location | Purpose |
| --- | --- |
| [Traversal](src/physics/traverse.ts) | 60 Hz movement, timed surfaces, wind and pendulum motion |
| [Puzzles](src/puzzles/rules.ts) | Hydraulic connectivity, mirror ray paths, torque, water volumes and mandala validation |
| [Rendering](src/rendering/world.ts) | Chapter scenes, lighting, imported art, camera and Havok integration |
| [Blender](blender) | Editable assets and the generation script. Regeneration overwrites the supplied Blender files and GLBs. |
| [Tests](tests) | Logic, route pilot and Chrome journey checks |
| [Credits and licenses](ASSET_LICENSES.md) | Artwork, music and dependency notices |

`npm run qa` uses an installed Chrome browser through Playwright. It clicks the puzzle controls and feeds the traversal simulation a scripted input sequence. It also regenerates the gallery images. The development-only simulation handle is stripped from production.

This is a stylized desktop-browser edition. Its character is procedurally animated. The temple artwork uses reliefs and illustrations. The puzzle panels represent mechanical actions, and the sound layers reuse the original DIVYA score. The story and ceremonies are fictional.
