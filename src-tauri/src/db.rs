use mongodb::{Client, Collection};
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};
use tokio::sync::{OnceCell, RwLock};

use crate::models::SubscriptionDocument;

const DATABASE: &str = "subscription_tracker";
const COLLECTION: &str = "subscriptions";
const CONFIG_FILE: &str = "mongo-config.json";

#[derive(Debug)]
pub(crate) struct MongoState {
    client: OnceCell<Client>,
    uri: RwLock<Option<String>>,
    config_path: Option<PathBuf>,
}

impl MongoState {
    pub(crate) fn from_app(app: &AppHandle) -> Self {
        dotenvy::dotenv().ok();
        let config_path = mongo_config_path(app);
        let uri = std::env::var("MONGODB_URI")
            .ok()
            .or_else(|| read_saved_mongo_uri(config_path.as_ref()));

        Self {
            client: OnceCell::new(),
            uri: RwLock::new(uri),
            config_path,
        }
    }

    pub(crate) async fn has_uri(&self) -> bool {
        self.uri
            .read()
            .await
            .as_deref()
            .map(str::trim)
            .is_some_and(|uri| !uri.is_empty())
    }

    pub(crate) async fn save_uri(&self, uri: String) -> Result<(), String> {
        let uri = uri.trim();
        if uri.is_empty() {
            return Err("MongoDB URI cannot be empty.".to_string());
        }

        Client::with_uri_str(uri)
            .await
            .map_err(|error| format!("Invalid MongoDB URI: {error}"))?;

        if let Some(config_path) = &self.config_path {
            if let Some(parent) = config_path.parent() {
                fs::create_dir_all(parent)
                    .map_err(|error| format!("Could not create app config directory: {error}"))?;
            }

            let config = MongoConfig {
                mongo_uri: uri.to_string(),
            };
            let serialized = serde_json::to_string_pretty(&config)
                .map_err(|error| format!("Could not serialize MongoDB config: {error}"))?;
            fs::write(config_path, serialized)
                .map_err(|error| format!("Could not save MongoDB config: {error}"))?;
        }

        *self.uri.write().await = Some(uri.to_string());
        Ok(())
    }

    pub(crate) async fn collection(&self) -> Result<Collection<SubscriptionDocument>, String> {
        let uri = self.uri.read().await.clone().ok_or_else(|| {
            "MONGODB_URI is not set. Configure a MongoDB connection string before using subscriptions."
                .to_string()
        })?;

        let client = self
            .client
            .get_or_try_init(|| async {
                Client::with_uri_str(&uri)
                    .await
                    .map_err(|error| format!("Could not connect to MongoDB: {error}"))
            })
            .await?;

        Ok(client
            .database(DATABASE)
            .collection::<SubscriptionDocument>(COLLECTION))
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct MongoConfig {
    mongo_uri: String,
}

fn mongo_config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|path| path.join(CONFIG_FILE))
}

fn read_saved_mongo_uri(config_path: Option<&PathBuf>) -> Option<String> {
    let config_path = config_path?;
    let config = fs::read_to_string(config_path).ok()?;
    serde_json::from_str::<MongoConfig>(&config)
        .ok()
        .map(|config| config.mongo_uri)
}
