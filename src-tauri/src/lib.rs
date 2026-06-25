mod calculations;
mod commands;
mod dates;
mod db;
mod models;
mod money;

use commands::{
    create_subscription, delete_subscription, get_dashboard, is_mongo_uri_configured,
    list_subscriptions, save_mongo_uri, set_subscription_excluded_from_analysis,
    update_subscription,
};
use db::MongoState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            app.manage(MongoState::from_app(app.app_handle()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            is_mongo_uri_configured,
            save_mongo_uri,
            get_dashboard,
            list_subscriptions,
            create_subscription,
            update_subscription,
            set_subscription_excluded_from_analysis,
            delete_subscription
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
