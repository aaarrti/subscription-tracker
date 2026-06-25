use rust_decimal::Decimal;
use std::collections::BTreeMap;
use std::str::FromStr;
use time::{macros::format_description, util, Date, Duration, Month};

use crate::dates::{date_from_bson, format_plain_date};
use crate::models::{
    BillingCycle, Payment, SubscriptionDocument, TimeUnit, TimeWindow, UsagePoint,
};
use crate::money::{decimal128_to_string, format_decimal};

pub(crate) fn payments_between(
    subscriptions: &[SubscriptionDocument],
    from: Date,
    through: Date,
) -> Vec<Payment> {
    let mut payments: Vec<Payment> = subscriptions
        .iter()
        .filter(|subscription| !subscription.excluded_from_analysis)
        .flat_map(|subscription| payments_for_subscription(subscription, from, through))
        .collect();
    payments.sort_by(|a, b| a.date.cmp(&b.date));
    payments
}

fn payments_for_subscription(
    subscription: &SubscriptionDocument,
    from: Date,
    through: Date,
) -> Vec<Payment> {
    let start = match date_from_bson(subscription.start_date) {
        Ok(start) => start,
        Err(_) => return Vec::new(),
    };
    let window_start = from;
    let mut window_end = through;

    if let Some(end_date) = subscription
        .end_date
        .and_then(|date| date_from_bson(date).ok())
    {
        window_end = window_end.min(end_date);
    }

    if window_end < window_start || window_end < start {
        return Vec::new();
    }

    let mut cursor = start;
    while cursor < window_start {
        cursor = add_billing_cycle(cursor, &subscription.billing_cycle);
    }

    let mut payments = Vec::new();
    while cursor <= window_end {
        payments.push(Payment {
            subscription_id: subscription.id.to_hex(),
            name: subscription.name.clone(),
            amount: decimal128_to_string(subscription.price),
            currency: subscription.currency.clone(),
            date: format_plain_date(cursor),
            tags: subscription.tags.clone(),
        });
        cursor = add_billing_cycle(cursor, &subscription.billing_cycle);
    }

    payments
}

pub(crate) fn build_usage_series(
    subscriptions: &[SubscriptionDocument],
    today: Date,
    window: TimeWindow,
) -> Vec<UsagePoint> {
    let bucket_count = window.value.max(1) as usize;
    let first_bucket = start_of_time_unit(
        subtract_window(
            today,
            TimeWindow {
                value: bucket_count.saturating_sub(1) as u32,
                unit: window.unit,
            },
        ),
        window.unit,
    );

    (0..bucket_count)
        .map(|index| {
            let bucket_start = add_window(
                first_bucket,
                TimeWindow {
                    value: index as u32,
                    unit: window.unit,
                },
            );
            let bucket_end = end_of_time_unit(bucket_start, window.unit);
            let payments = payments_between(subscriptions, bucket_start, bucket_end);
            let tag_totals = sum_payments_by_tag(&payments);
            let total = tag_totals.values().copied().sum();

            UsagePoint {
                label: format_series_label(bucket_start, window.unit),
                total: format_decimal(total),
                tag_totals: tag_totals
                    .into_iter()
                    .map(|(tag, total)| (tag, format_decimal(total)))
                    .collect(),
            }
        })
        .collect()
}

pub(crate) fn sum_payments(payments: &[Payment]) -> Decimal {
    payments
        .iter()
        .filter_map(|payment| Decimal::from_str(&payment.amount).ok())
        .sum()
}

fn sum_payments_by_tag(payments: &[Payment]) -> BTreeMap<String, Decimal> {
    let mut tag_totals = BTreeMap::new();

    for payment in payments {
        let Some(amount) = Decimal::from_str(&payment.amount).ok() else {
            continue;
        };
        let tag = payment
            .tags
            .first()
            .filter(|tag| !tag.trim().is_empty())
            .cloned()
            .unwrap_or_else(|| "Untagged".to_string());

        *tag_totals.entry(tag).or_insert(Decimal::ZERO) += amount;
    }

    tag_totals
}

fn add_billing_cycle(date: Date, cycle: &BillingCycle) -> Date {
    match cycle {
        BillingCycle::Weekly => date.saturating_add(Duration::weeks(1)),
        BillingCycle::Monthly => add_months(date, 1),
        BillingCycle::Quarterly => add_months(date, 3),
        BillingCycle::Semiannual => add_months(date, 6),
        BillingCycle::Yearly => add_years(date, 1),
    }
}

pub(crate) fn add_window(date: Date, window: TimeWindow) -> Date {
    match window.unit {
        TimeUnit::Days => date.saturating_add(Duration::days(window.value as i64)),
        TimeUnit::Weeks => date.saturating_add(Duration::weeks(window.value as i64)),
        TimeUnit::Months => add_months(date, window.value as i32),
        TimeUnit::Years => add_years(date, window.value as i32),
    }
}

pub(crate) fn subtract_window(date: Date, window: TimeWindow) -> Date {
    match window.unit {
        TimeUnit::Days => date.saturating_sub(Duration::days(window.value as i64)),
        TimeUnit::Weeks => date.saturating_sub(Duration::weeks(window.value as i64)),
        TimeUnit::Months => add_months(date, -(window.value as i32)),
        TimeUnit::Years => add_years(date, -(window.value as i32)),
    }
}

pub(crate) fn add_years(date: Date, years: i32) -> Date {
    add_months(date, years * 12)
}

fn add_months(date: Date, months: impl Into<i32>) -> Date {
    let months = months.into();
    let total_months = date.year() * 12 + date.month() as i32 - 1 + months;
    let year = total_months.div_euclid(12);
    let month_index = total_months.rem_euclid(12) + 1;
    let month = Month::try_from(month_index as u8).unwrap_or(Month::January);
    let day = date.day().min(util::days_in_month(month, year));

    Date::from_calendar_date(year, month, day).unwrap_or(date)
}

fn start_of_time_unit(date: Date, unit: TimeUnit) -> Date {
    match unit {
        TimeUnit::Days => date,
        TimeUnit::Weeks => date.saturating_sub(Duration::days(
            date.weekday().number_days_from_monday() as i64,
        )),
        TimeUnit::Months => Date::from_calendar_date(date.year(), date.month(), 1).unwrap_or(date),
        TimeUnit::Years => Date::from_calendar_date(date.year(), Month::January, 1).unwrap_or(date),
    }
}

fn end_of_time_unit(date: Date, unit: TimeUnit) -> Date {
    match unit {
        TimeUnit::Days => date,
        TimeUnit::Weeks => start_of_time_unit(date, unit).saturating_add(Duration::days(6)),
        TimeUnit::Months => Date::from_calendar_date(
            date.year(),
            date.month(),
            util::days_in_month(date.month(), date.year()),
        )
        .unwrap_or(date),
        TimeUnit::Years => {
            Date::from_calendar_date(date.year(), Month::December, 31).unwrap_or(date)
        }
    }
}

fn format_series_label(date: Date, unit: TimeUnit) -> String {
    match unit {
        TimeUnit::Days => date
            .format(format_description!("[month repr:short] [day]"))
            .unwrap_or_default(),
        TimeUnit::Weeks => format_calendar_week_label(date),
        TimeUnit::Months => date
            .format(format_description!("[month repr:short] [year]"))
            .unwrap_or_default(),
        TimeUnit::Years => date
            .format(format_description!("[year]"))
            .unwrap_or_default(),
    }
}

fn format_calendar_week_label(date: Date) -> String {
    let (year, week, _) = date.to_iso_week_date();
    format!("{year}-W{week:02}")
}
