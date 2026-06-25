# Subscription Tracker

A Tauri app for tracking recurring subscriptions across desktop and Android. The UI is built with React and MUI. React talks to Rust over Tauri IPC, and Rust owns all MongoDB operations.

## Prerequisites

- Node.js and npm
- Rust and Cargo
- A MongoDB deployment, such as MongoDB Atlas or a local MongoDB server
- Tauri desktop prerequisites for your OS

On Windows, make sure the Microsoft WebView2 runtime and Visual Studio Build Tools are installed. See the Tauri prerequisites guide if the desktop build cannot find native build tools.

## Configure MongoDB

For local development, you can create a `.env` file:

```sh
MONGODB_URI=mongodb+srv://user:password@cluster.example.mongodb.net/?retryWrites=true&w=majority
```

If `MONGODB_URI` is not configured, the desktop app prompts for the MongoDB URI on first launch and saves it in the app's local user config.

The app always uses the `subscription_tracker` database and the `subscriptions` collection.

Do not commit `.env`. Do not bundle real MongoDB credentials into the app binary; use the first-launch prompt for personal desktop builds or a backend API before wider release.

## Install

```sh
npm install
```

## Install From Source

Clone the repository and install dependencies:

```sh
git clone <repository-url>
cd subscription-tracker
npm install
```

Optionally create `.env` from the example and set your MongoDB URI:

```sh
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Then edit `.env` and set `MONGODB_URI`. If you skip this step, the app will ask for the MongoDB URI on first launch.

Run the desktop app from source:

```sh
npm run tauri dev
```

Package a desktop installer/app bundle from source:

```sh
npm run package:desktop
```

On Windows, explicitly build installer bundles:

```sh
npm run package:windows
```

Build artifacts are written under `src-tauri/target/release/bundle`. The exact installer format depends on the host OS and installed Tauri prerequisites.

## Run Locally

Start the full desktop app:

```sh
npm run tauri dev
```

This starts Vite on `http://localhost:1420` and launches the Tauri desktop window. Subscription data is read and written through Rust IPC commands backed by MongoDB.

Run only the React frontend in a browser:

```sh
npm run dev
```

Browser-only mode is useful for layout work, but subscription data requires the Tauri runtime because database access lives in Rust IPC commands.

## Build

Build the frontend:

```sh
npm run build
```

Check the Rust/Tauri project:

```sh
cd src-tauri
cargo check
```

Create a desktop bundle:

```sh
npm run package:desktop
```

Create Windows installer bundles:

```sh
npm run package:windows
```

## Android

Initialize Android support:

```sh
npm run tauri android init
```

Run on an Android emulator or device:

```sh
npm run tauri android dev
```

The current app still needs mobile layout work before it is ready to ship on Android.
