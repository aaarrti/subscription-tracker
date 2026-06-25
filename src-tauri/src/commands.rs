use futures_util::TryStreamExt;
use mongodb::bson::{doc, oid::ObjectId, Document};

use crate::calculations::{
    add_window, add_years, build_usage_series, payments_between, subtract_window, sum_payments,
};
use crate::dates::parse_plain_date;
use crate::db::MongoState;
use crate::models::{
    Dashboard, DashboardArgs, Subscription, SubscriptionDocument, SubscriptionInput,
    SubscriptionListFilter,
};
use crate::money::format_decimal;

#[tauri::command]
pub(crate) async fn list_subscriptions(
    filter: Option<SubscriptionListFilter>,
    state: tauri::State<'_, MongoState>,
) -> Result<Vec<Subscription>, String> {
    let collection = state.collection().await?;
    let filter_query = build_subscription_filter_query(filter.as_ref());
    let cursor = collection
        .find(filter_query)
        .sort(doc! { "name": 1 })
        .await
        .map_err(|error| format!("Could not load subscriptions: {error}"))?;
    let documents: Vec<SubscriptionDocument> = cursor
        .try_collect()
        .await
        .map_err(|error| format!("Could not read subscriptions: {error}"))?;

    Ok(documents.into_iter().map(Subscription::from).collect())
}

#[tauri::command]
pub(crate) async fn is_mongo_uri_configured(
    state: tauri::State<'_, MongoState>,
) -> Result<bool, String> {
    Ok(state.has_uri().await)
}

#[tauri::command]
pub(crate) async fn save_mongo_uri(
    mongo_uri: String,
    state: tauri::State<'_, MongoState>,
) -> Result<(), String> {
    state.save_uri(mongo_uri).await
}

#[tauri::command]
pub(crate) async fn get_dashboard(
    args: DashboardArgs,
    state: tauri::State<'_, MongoState>,
) -> Result<Dashboard, String> {
    let collection = state.collection().await?;
    let cursor = collection
        .find(doc! {})
        .sort(doc! { "name": 1 })
        .await
        .map_err(|error| format!("Could not load dashboard subscriptions: {error}"))?;
    let documents: Vec<SubscriptionDocument> = cursor
        .try_collect()
        .await
        .map_err(|error| format!("Could not read dashboard subscriptions: {error}"))?;
    let filter_query = build_subscription_filter_query(Some(&args.subscription_list_filter));
    let filtered_cursor = collection
        .find(filter_query)
        .sort(doc! { "name": 1 })
        .await
        .map_err(|error| format!("Could not load filtered subscriptions: {error}"))?;
    let filtered_documents: Vec<SubscriptionDocument> = filtered_cursor
        .try_collect()
        .await
        .map_err(|error| format!("Could not read filtered subscriptions: {error}"))?;
    let today = parse_plain_date(&args.reference_date)?;
    let subscriptions = filtered_documents.iter().map(Subscription::from).collect();

    let mut next_payments = payments_between(&documents, today, add_years(today, 5));
    next_payments.sort_by(|a, b| a.date.cmp(&b.date));
    let next_payment = next_payments.first().cloned();

    let spent_total = sum_payments(&payments_between(
        &documents,
        subtract_window(today, args.spent_window),
        today,
    ));
    let due_total = sum_payments(&payments_between(
        &documents,
        today,
        add_window(today, args.due_window),
    ));
    let usage_series = build_usage_series(&documents, today, args.usage_window);
    let upcoming_payments = next_payments.into_iter().take(6).collect();

    Ok(Dashboard {
        subscriptions,
        next_payment,
        spent_total: format_decimal(spent_total),
        due_total: format_decimal(due_total),
        usage_series,
        upcoming_payments,
    })
}

#[tauri::command]
pub(crate) async fn create_subscription(
    input: SubscriptionInput,
    state: tauri::State<'_, MongoState>,
) -> Result<(), String> {
    let collection = state.collection().await?;
    collection
        .insert_one(SubscriptionDocument::try_from_input(input)?)
        .await
        .map_err(|error| format!("Could not create subscription: {error}"))?;

    Ok(())
}

fn build_subscription_filter_query(filter: Option<&SubscriptionListFilter>) -> Document {
    let Some(filter) = filter else {
        return doc! {};
    };

    let mut query = Document::new();

    if let Some(name) = trimmed_filter_value(filter.name.as_deref()) {
        query.insert(
            "name",
            doc! {
                "$regex": name,
                "$options": "i",
            },
        );
    }

    if let Some(tag) = trimmed_filter_value(filter.tag.as_deref()) {
        query.insert(
            "tags",
            doc! {
                "$regex": tag,
                "$options": "i",
            },
        );
    }

    if let Some(excluded_from_analysis) = filter.excluded_from_analysis {
        if excluded_from_analysis {
            query.insert("excludedFromAnalysis", true);
        } else {
            query.insert(
                "$or",
                vec![
                    doc! { "excludedFromAnalysis": false },
                    doc! { "excludedFromAnalysis": { "$exists": false } },
                ],
            );
        }
    }

    query
}

fn trimmed_filter_value(value: Option<&str>) -> Option<&str> {
    value.map(str::trim).filter(|value| !value.is_empty())
}

#[tauri::command]
pub(crate) async fn update_subscription(
    id: String,
    input: SubscriptionInput,
    state: tauri::State<'_, MongoState>,
) -> Result<(), String> {
    let object_id = ObjectId::parse_str(&id).map_err(|_| "Invalid subscription id.".to_string())?;
    let collection = state.collection().await?;
    let mut document = SubscriptionDocument::try_from_input(input)?;
    document.id = object_id;

    collection
        .replace_one(doc! { "_id": object_id }, document)
        .await
        .map_err(|error| format!("Could not update subscription: {error}"))?;

    Ok(())
}

#[tauri::command]
pub(crate) async fn set_subscription_excluded_from_analysis(
    id: String,
    excluded_from_analysis: bool,
    state: tauri::State<'_, MongoState>,
) -> Result<(), String> {
    let object_id = ObjectId::parse_str(&id).map_err(|_| "Invalid subscription id.".to_string())?;
    let collection = state.collection().await?;

    collection
        .update_one(
            doc! { "_id": object_id },
            doc! { "$set": { "excludedFromAnalysis": excluded_from_analysis } },
        )
        .await
        .map_err(|error| format!("Could not update analysis exclusion: {error}"))?;

    Ok(())
}

#[tauri::command]
pub(crate) async fn delete_subscription(
    id: String,
    state: tauri::State<'_, MongoState>,
) -> Result<(), String> {
    let object_id = ObjectId::parse_str(&id).map_err(|_| "Invalid subscription id.".to_string())?;
    let collection = state.collection().await?;
    collection
        .delete_one(doc! { "_id": object_id })
        .await
        .map_err(|error| format!("Could not delete subscription: {error}"))?;

    Ok(())
}
