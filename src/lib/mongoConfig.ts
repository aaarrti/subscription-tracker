import { invoke } from "@tauri-apps/api/core";

export async function isMongoUriConfigured() {
  return invokeCommand<boolean>("is_mongo_uri_configured");
}

export async function saveMongoUri(mongoUri: string) {
  await invokeCommand("save_mongo_uri", { mongoUri });
}

async function invokeCommand<T>(command: string, args?: Record<string, unknown>) {
  try {
    return await invoke<T>(command, args);
  } catch (caught) {
    if (isMissingTauriBridgeError(caught)) {
      throw new Error(
        "Tauri IPC is unavailable. Run the app with `npm run tauri dev`; `npm run dev` only starts the browser UI and cannot call the Rust backend.",
      );
    }

    throw caught;
  }
}

function isMissingTauriBridgeError(caught: unknown) {
  return (
    caught instanceof TypeError &&
    caught.message.includes("Cannot read properties of undefined") &&
    caught.message.includes("invoke")
  );
}
