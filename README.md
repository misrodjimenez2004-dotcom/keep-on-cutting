# Keep on Cutting

Keep on Cutting is a top-down idle game about clearing a huge field with autonomous cutting tools. The first playable build includes scissors, garden shears, a weed eater and a push lawn mower.

## Run locally

Install Node.js 20 or newer, then run:

```sh
npm start
```

Open http://localhost:3000. No dependencies or build step are required. Serve the files over HTTP so the browser can load the JavaScript modules.

After the studio introduction, choose **Play** to start or resume. Hold phones in landscape. Drag empty ground to pan. Pinch on touch screens or scroll with a mouse to zoom. The zoom buttons work on both, and the crosshair returns to the starter scissors. Drag equipment to reposition it. With the field focused, arrow keys pan and + or − zoom. Each cut pays automatically. Buy tools in the equipment panel.

Progress saves to local storage for the current browser and site. The simulation runs during visible landscape gameplay.

## Test

Run `npm test` for field, simulation, camera and serialization checks. For a browser smoke test:

1. Open the game and check that the studio text fades into an animated meadow. Choose **Play** and confirm that the starter scissors expose textured soil and earn money.
2. Buy another pair of scissors and confirm that the price rises and the second tool starts cutting.
3. Pan and zoom with the mouse and then on a touch screen. Zoom out until the entire field fits, then return to the starter tool with the crosshair.
4. Drag a tool to fresh grass and release it. Reload and verify that the tool starts near its saved position and its earlier trail is still visible.
5. Open settings, turn grass particles off and confirm the preference survives a reload.
6. In a phone landscape viewport, scroll the vertical shop and verify that the wallet remains visible. Rotate to portrait and confirm the rotation prompt, then rotate back and verify the same session resumes.

## Deploy to Cloudflare Pages

Connect this GitHub repository in **Workers & Pages → Create → Pages → Connect to Git**. Choose the production branch, select **None** as the framework preset, leave the build command empty and set the build output directory to `public`. No environment variables, functions or database are required. For Direct Upload, upload the contents of `public` as the site root.

See [GAME_DESIGN.md](GAME_DESIGN.md) for the current design and roadmap.
