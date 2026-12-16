# Creation of the Imagination

3D stuff :)

A mobile-first creative studio prototype built with Expo and React Native for iOS and Android.

## Try it on your phone

After the first successful GitHub Pages deployment, open:

https://ockertvheerden-collab.github.io/creation-of-the-imagination/

No computer or Expo Go app is needed to use the hosted web demo. Open the link in your phone browser. The Pages site is deployed automatically whenever changes are pushed to `main`.

## What is in this first version

- Draw closed outlines directly on a touch-friendly 2D canvas; undo, redo, and clear edits.
- Describe a common shape (star, heart, moon, tree, rocket, mountain, vase, mug, robot, flower, car, fish, or house) to create a local 3D draft.
- Extrude the actual outlines into a shaded, textured solid preview. Adjust thickness, material, and view angle.
- Render the finished model and export a Wavefront OBJ file for use in a 3D editor.

The current text-to-3D flow uses on-device shape presets, not generative AI. No AI provider is connected. Sketch extrusion, preview, final render, and OBJ export work locally without an account or API key. Open/self-intersecting outlines may not export as solids.

## Run locally

Install dependencies and start Expo:

```sh
npm install
npm run start
```

Use the Expo Go app to open the project on an iOS or Android device. You can also use `npm run ios` on macOS or `npm run android` with the Android toolchain installed.

## Future direction

This repository starts with the shared iOS/Android experience. A desktop executable is intentionally out of scope for this version.
