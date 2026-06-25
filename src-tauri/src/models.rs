use mongodb::bson::{oid::ObjectId, DateTime, Decimal128};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

use crate::dates::{format_date, parse_date};
use crate::money::{decimal128_to_string, decimal_to_decimal128, parse_price};

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SubscriptionDocument {
    #[serde(rename = "_id")]
    pub(crate) id: ObjectId,
    pub(crate) name: String,
    pub(crate) price: Decimal128,
    pub(crate) currency: String,
    pub(crate) start_date: DateTime,
    pub(crate) end_date: Option<DateTime>,
    pub(crate) billing_cycle: BillingCycle,
    pub(crate) tags: Vec<String>,
    #[serde(default)]
    pub(crate) excluded_from_analysis: bool,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Subscription {
    id: String,
    name: String,
    price: String,
    currency: String,
    start_date: String,
    end_date: Option<String>,
    billing_cycle: BillingCycle,
    tags: Vec<String>,
    excluded_from_analysis: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SubscriptionInput {
    name: String,
    price: String,
    start_date: String,
    end_date: Option<String>,
    billing_cycle: BillingCycle,
    tags: Vec<String>,
    #[serde(default)]
    excluded_from_analysis: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum BillingCycle {
    Weekly,
    Monthly,
    Quarterly,
    Semiannual,
    Yearly,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum TimeUnit {
    Days,
    Weeks,
    Months,
    Years,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TimeWindow {
    pub(crate) value: u32,
    pub(crate) unit: TimeUnit,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SubscriptionListFilter {
    pub(crate) name: Option<String>,
    pub(crate) tag: Option<String>,
    pub(crate) excluded_from_analysis: Option<bool>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DashboardArgs {
    pub(crate) spent_window: TimeWindow,
    pub(crate) due_window: TimeWindow,
    pub(crate) usage_window: TimeWindow,
    pub(crate) subscription_list_filter: SubscriptionListFilter,
    pub(crate) reference_date: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Payment {
    pub(crate) subscription_id: String,
    pub(crate) name: String,
    pub(crate) amount: String,
    pub(crate) currency: String,
    pub(crate) date: String,
    pub(crate) tags: Vec<String>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct UsagePoint {
    pub(crate) label: String,
    pub(crate) total: String,
    pub(crate) tag_totals: BTreeMap<String, String>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Dashboard {
    pub(crate) subscriptions: Vec<Subscription>,
    pub(crate) next_payment: Option<Payment>,
    pub(crate) spent_total: String,
    pub(crate) due_total: String,
    pub(crate) usage_series: Vec<UsagePoint>,
    pub(crate) upcoming_payments: Vec<Payment>,
}

impl From<SubscriptionDocument> for Subscription {
    fn from(document: SubscriptionDocument) -> Self {
        Self {
            id: document.id.to_hex(),
            name: document.name,
            price: decimal128_to_string(document.price),
            currency: document.currency,
            start_date: format_date(document.start_date),
            end_date: document.end_date.map(format_date),
            billing_cycle: document.billing_cycle,
            tags: document.tags,
            excluded_from_analysis: document.excluded_from_analysis,
        }
    }
}

impl From<&SubscriptionDocument> for Subscription {
    fn from(document: &SubscriptionDocument) -> Self {
        Self {
            id: document.id.to_hex(),
            name: document.name.clone(),
            price: decimal128_to_string(document.price),
            currency: document.currency.clone(),
            start_date: format_date(document.start_date),
            end_date: document.end_date.map(format_date),
            billing_cycle: document.billing_cycle.clone(),
            tags: document.tags.clone(),
            excluded_from_analysis: document.excluded_from_analysis,
        }
    }
}

impl SubscriptionDocument {
    pub(crate) fn try_from_input(input: SubscriptionInput) -> Result<Self, String> {
        let start_date = parse_date(&input.start_date)?;
        let price = parse_price(&input.price)?;
        let end_date = match input.end_date.as_deref() {
            Some(date) if !date.trim().is_empty() => Some(parse_date(date)?),
            _ => None,
        };

        if let Some(end_date) = end_date {
            if end_date < start_date {
                return Err("End date must be on or after the start date.".to_string());
            }
        }

        Ok(Self {
            id: ObjectId::new(),
            name: input.name.trim().to_string(),
            price: decimal_to_decimal128(price)?,
            currency: "EUR".to_string(),
            start_date,
            end_date,
            billing_cycle: input.billing_cycle,
            tags: input.tags,
            excluded_from_analysis: input.excluded_from_analysis,
        })
    }
}
