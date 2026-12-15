# Amazing Gear

Amazing Gear is a physics-based arcade game for the web, Android, and iOS. The goal is to guide a spinning gear through as many gaps as possible and beat your personal best. Tap or click on either side of the screen to steer your jumps. Each gap earns one point, and the course gets harder as your score rises.

The app saves scores and preferences locally. It uses React and TypeScript for the interface, Canvas for rendering, Planck for physics, and Capacitor for the mobile apps.

## Run locally

With Node.js and npm installed, run these commands from the project root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Test and build

- `npm test` runs the automated tests.
- `npm run build` checks TypeScript and builds the web app in `dist/`.
- `npm run cap:sync` builds the web app and syncs it with the Android and iOS projects.
