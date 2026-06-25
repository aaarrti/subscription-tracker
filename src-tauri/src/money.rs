use mongodb::bson::Decimal128;
use rust_decimal::Decimal;
use std::str::FromStr;

pub(crate) fn parse_price(value: &str) -> Result<Decimal, String> {
    let price = Decimal::from_str(value.trim())
        .map_err(|error| format!("Invalid price {value}: {error}"))?;

    if price <= Decimal::ZERO {
        return Err("Price must be greater than zero.".to_string());
    }

    Ok(price)
}

pub(crate) fn decimal_to_decimal128(value: Decimal) -> Result<Decimal128, String> {
    Decimal128::from_str(&format_decimal(value))
        .map_err(|error| format!("Could not encode decimal price: {error}"))
}

pub(crate) fn decimal128_to_decimal(value: Decimal128) -> Result<Decimal, String> {
    Decimal::from_str(&value.to_string())
        .map_err(|error| format!("Could not read decimal price: {error}"))
}

pub(crate) fn decimal128_to_string(value: Decimal128) -> String {
    decimal128_to_decimal(value)
        .map(format_decimal)
        .unwrap_or_else(|_| value.to_string())
}

pub(crate) fn format_decimal(value: Decimal) -> String {
    value.normalize().to_string()
}
