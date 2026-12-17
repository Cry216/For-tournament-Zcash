use serde_json::Value;
use std::{env, fs, path::Path};
use zcash_protocol::{memo::MemoBytes, value::Zatoshis};
use zip321::{Payment, TransactionRequest};

fn main() {
    let args: Vec<_> = env::args_os().collect();
    assert_eq!(args.len(), 3, "Usage: producer <brief.json> <output-dir>");
    let value: Value =
        serde_json::from_slice(&fs::read(&args[1]).expect("read fixture")).expect("read JSON");
    assert_eq!(value["schema"], "librustzcash-producer-brief/v1");
    assert_eq!(value["network"], "testnet");
    let output = Path::new(&args[2]);
    fs::create_dir_all(output).expect("create output directory");
    let orders = value["orders"].as_array().expect("fixture orders");
    assert_eq!(orders.len(), 2, "these two staging cases only");
    for order in orders {
        let id = order["id"].as_str().expect("order ID");
        assert!(matches!(id, "QA-204" | "QA-205"), "staging orders only");
        let rows = order["payments"].as_array().expect("payments");
        assert_eq!(rows.len(), 2, "this fixture uses two recipients");
        let payments = rows
            .iter()
            .map(|p| {
                let receiver = p["address"].as_str().expect("public testnet receiver");
                assert!(receiver.starts_with("ztestsapling1") || receiver.starts_with("tm"));
                let memo = p["memoUtf8"]
                    .as_str()
                    .map(|t| MemoBytes::from_bytes(t.as_bytes()).expect("memo bytes"));
                let amount = Zatoshis::from_u64(p["amountZat"].as_u64().expect("integer amount"))
                    .expect("amount range");
                Payment::new(
                    receiver.parse().expect("Zcash address"),
                    Some(amount),
                    memo,
                    None,
                    None,
                    vec![],
                )
                .expect("valid payment")
            })
            .collect();
        // The reference Rust library constructs and serializes the actual request.
        let uri = TransactionRequest::new(payments).expect("valid request").to_uri();
        fs::write(output.join(format!("{id}.uri.txt")), format!("{uri}\n")).expect("write request");
        println!("{id}: generated testnet request");
    }
}
