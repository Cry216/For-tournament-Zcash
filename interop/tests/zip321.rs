//! Independent check of public examples using the Zcash Rust implementation.
//! This test processes only repository fixtures. No payment inputs or wallet access.

use serde_json::{Value, json};
use std::{fs, path::Path};
use zip321::{TransactionRequest, memo_to_base64};

fn parse_fixture(name: &str) -> TransactionRequest {
    let file = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../public/examples")
        .join(format!("{name}.txt"));
    TransactionRequest::from_uri(&fs::read_to_string(file).unwrap()).unwrap()
}

#[test]
fn uppercase_amount_is_an_extension_in_rust() {
    let uri = include_str!("../../public/examples/invoice.txt").replace("amount=", "AMOUNT=");
    let parsed = TransactionRequest::from_uri(&uri).unwrap();
    let first = &parsed.payments()[&0];
    assert!(first.amount().is_none());
    assert_eq!(first.other_params(), &[("AMOUNT".into(), "0.05".into())]);
}

#[test]
fn real_demo_has_equal_totals_and_distinct_recipients() {
    let invoice = parse_fixture("invoice");
    let split = parse_fixture("split");
    let amount = parse_fixture("amount");
    assert_eq!(parse_fixture("match"), invoice);
    assert_eq!(invoice.payments().len(), 1);
    assert_eq!(split.payments().len(), 2);
    let first = &split.payments()[&0];
    let second = &split.payments()[&1];
    assert_eq!(
        invoice.payments()[&0].recipient_address(),
        first.recipient_address()
    );
    assert_ne!(first.recipient_address(), second.recipient_address());
    assert_eq!(invoice.payments()[&0].memo(), first.memo());
    assert_eq!(invoice.total().unwrap().unwrap().into_u64(), 5_000_000);
    assert_eq!(invoice.total().unwrap(), split.total().unwrap());
    assert_eq!(first.amount().unwrap().into_u64(), 4_000_000);
    assert_eq!(second.amount().unwrap().into_u64(), 1_000_000);
    assert_eq!(amount.total().unwrap().unwrap().into_u64(), 50_000_000);
}

fn vectors(group: &str) -> Vec<Value> {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../tests/vectors")
        .join(group);
    let mut entries = Vec::new();
    for file in fs::read_dir(dir).unwrap() {
        let path = file.unwrap().path();
        if path.extension().is_some_and(|ext| ext == "json") {
            let data = fs::read_to_string(path).unwrap();
            entries.extend(serde_json::from_str::<Vec<Value>>(&data).unwrap());
        }
    }
    entries
}

#[test]
fn valid_corpus_preserves_payment_fields() {
    let valid = vectors("valid");
    assert_eq!(valid.len(), 22);
    for v in valid {
        let name = &v["name"];
        let request = TransactionRequest::from_uri(v["uri"].as_str().unwrap())
            .unwrap_or_else(|_| panic!("could not parse {name}"));
        let actual: Vec<_> = request
            .payments()
            .iter()
            .map(|(index, p)| {
                json!({
                    "index": index,
                    "address": p.recipient_address().to_string(),
                    "amountZat": p.amount().map(|a| a.into_u64()),
                    "memoBase64": p.memo().map(memo_to_base64),
                    "label": p.label(),
                    "message": p.message(),
                    "other": p.other_params()
                })
            })
            .collect();
        assert_eq!(json!(actual), v["payments"], "{name}");
    }
}

#[test]
fn invalid_corpus_separates_parser_and_application_policies() {
    let invalid = vectors("invalid");
    assert_eq!(invalid.len(), 29);
    for v in invalid {
        let name = v["name"].as_str().unwrap();
        let parsed = TransactionRequest::from_uri(v["uri"].as_str().unwrap());
        // A URI has no field for the application's selected network. A valid
        // testnet recipient still parses when the test harness expects mainnet.
        if name == "invalid_address_sapling_wrong_network" {
            assert!(parsed.is_ok(), "{name}");
        } else if name == "invalid_address_sprout_mainnet" {
            assert!(matches!(
                parsed,
                Err(zip321::Zip321Error::SproutRecipient(0))
            ));
        } else {
            assert!(parsed.is_err(), "{name}");
        }
    }
}
