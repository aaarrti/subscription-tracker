use mongodb::bson::DateTime;
use time::{macros::format_description, Date};

pub(crate) fn parse_date(value: &str) -> Result<DateTime, String> {
    DateTime::parse_rfc3339_str(format!("{}T00:00:00Z", value.trim()))
        .map_err(|error| format!("Invalid date {value}: {error}"))
}

pub(crate) fn format_date(value: DateTime) -> String {
    value
        .try_to_rfc3339_string()
        .map(|date| date.chars().take(10).collect())
        .unwrap_or_default()
}

pub(crate) fn parse_plain_date(value: &str) -> Result<Date, String> {
    Date::parse(value, format_description!("[year]-[month]-[day]"))
        .map_err(|error| format!("Invalid date {value}: {error}"))
}

pub(crate) fn date_from_bson(value: DateTime) -> Result<Date, String> {
    let formatted = format_date(value);
    parse_plain_date(&formatted)
}

pub(crate) fn format_plain_date(date: Date) -> String {
    date.format(format_description!("[year]-[month]-[day]"))
        .unwrap_or_default()
}
