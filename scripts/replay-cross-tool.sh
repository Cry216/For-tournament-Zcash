#!/usr/bin/env bash
# Linux x86_64 replay. Any download is confined to "prepare".
set -euo pipefail
umask 077

if [[ "$#" != 2 || ( "$1" != prepare && "$1" != verify ) ]]; then
  printf 'Usage: bash scripts/replay-cross-tool.sh {prepare|verify} /path/to/separate-workdir\n' >&2
  exit 2
fi
mode="$1"
root="$(cd -- "$(dirname -- "$0")/.." && pwd -P)"
stage="preflight"
error_prefix="NOT RUN"
fail() { printf 'NOT RUN [%s]: %s\n' "$stage" "$*" >&2; exit 2; }
trap 'rc=$?; printf "%s [%s]: command exited %s\n" "$error_prefix" "$stage" "$rc" >&2; exit "$rc"' ERR

[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]] || fail 'This helper supports Linux x86_64 only.'
for name in python3 sha256sum tar xz cc diff grep tee mktemp cp cut find; do
  command -v "$name" >/dev/null || fail "Missing prerequisite: $name"
done
work="$(python3 - "$2" <<'PY_PATH'
from pathlib import Path
import sys
print(Path(sys.argv[1]).expanduser().resolve())
PY_PATH
)"
[[ "$work" != / && "$work" != "$root" ]] || fail 'Use a separate work directory.'
case "$work/" in "$root/"*) fail 'Work must be outside this source checkout.' ;; esac
case "$root/" in "$work/"*) fail 'Work cannot be an ancestor of the source checkout.' ;; esac
if [[ "$mode" == prepare ]]; then
  command -v curl >/dev/null || fail 'Missing prerequisite: curl'
  mkdir -p -- "$work"
fi
[[ -d "$work" ]] || fail 'Work directory does not exist. Prepare it first.'

if ! python3 - "$work" "$mode" <<'PY'
import os
import shutil
import sys

path, mode = sys.argv[1:]
if sys.version_info < (3, 11):
    print("Python 3.11 or newer is required to read TOML.", file=sys.stderr)
    raise SystemExit(1)
capacity = shutil.disk_usage(path).free
limit = (2 * 1024**3) if mode == "prepare" else (1024**3)
if not os.access(path, os.W_OK | os.X_OK) or capacity < limit:
    print(f"Need a writable work directory with {limit // 1024**3} GiB currently free.", file=sys.stderr)
    raise SystemExit(1)
print(f"Work directory preflight: {capacity // 1024**2} MiB free")
PY
then
  fail 'Choose a writable directory on a disk with sufficient space (not a full /tmp).'
fi

rust_base="https://static.rust-lang.org/dist"
rust_date="2025-11-10"
target="x86_64-unknown-linux-gnu"
rust_version="1.91.1"
segno_url="https://files.pythonhosted.org/packages/d6/02/12c73fd423eb9577b97fc1924966b929eff7074ae6b2e15dd3d30cb9e4ae/segno-1.6.6-py3-none-any.whl"
segno_file="segno-1.6.6-py3-none-any.whl"
segno_sha="28c7d081ed0cf935e0411293a465efd4d500704072cdb039778a2ab8736190c7"
manifest_sha="483bb8b271168ee654e3be4f111beefa23b9d0c8b7f4a563a8278978dbe982e5"
downloads="$work/downloads"

check_sha() {
  local expected="$1" file="$2" actual
  [[ -f "$file" ]] || fail "Missing pinned file: $(basename -- "$file")"
  actual="$(sha256sum -- "$file" | cut -d ' ' -f 1)"
  [[ "$actual" == "$expected" ]] || fail "Unverified bytes: $(basename -- "$file")"
}

get_pinned() {
  local url="$1" sha="$2" file="$3"
  curl --silent --show-error --fail --location --proto '=https' --proto-redir '=https' \
    --connect-timeout 20 --max-time 150 --max-filesize 160000000 --retry 1 --output "$file" "$url"
  check_sha "$sha" "$file"
}

components() {
  # Component digests are from the checked official 1.91.1 channel manifest.
  printf '%s\n' \
    'cargo 8d17d5a4734e684228adee4ea4a75da94eb7f71993804adf29f344709e65fe09' \
    'rustc 4b4c596fc5268435c310a79c2e231a5a3567572c930ac0740ef9e147e83baf4e' \
    'rust-std 2023ed689529516d7bd5533738ca6d205b2561f8d51947dabeeb39dd51a024c9'
}

unpack_toolchain() {
  local dest="$1" component hash stem member
  mkdir -p -- "$dest"
  while read -r component hash; do
    stem="$component-$rust_version-$target"
    member="$component"
    if [[ "$component" == rust-std ]]; then member="rust-std-$target"; fi
    check_sha "$hash" "$downloads/$stem.tar.xz"
    tar -xJf "$downloads/$stem.tar.xz" -C "$dest" --strip-components=2 -- "$stem/$member"
  done < <(components)
}

verify_registry_archives() {
  local cache="$1"
  python3 - "$root" "$cache" <<'PY'
import hashlib
import pathlib
import sys
import tomllib

root, cache = map(pathlib.Path, sys.argv[1:])
archives = {p.name: p for p in cache.glob("registry/cache/*/*.crate")}
checked = set()
for name in ("interop/Cargo.lock", "interop/producer/Cargo.lock"):
    for entry in tomllib.loads((root / name).read_text("utf-8"))["package"]:
        if "source" not in entry:
            continue
        assert entry["source"] == "registry+https://github.com/rust-lang/crates.io-index"
        crate = entry["name"] + "-" + entry["version"] + ".crate"
        if crate not in archives:
            raise SystemExit(f"Locked registry archive missing: {crate}")
        actual = hashlib.sha256(archives[crate].read_bytes()).hexdigest()
        if actual != entry["checksum"]:
            raise SystemExit(f"Locked registry archive checksum mismatch: {crate}")
        checked.add(crate)
print(f"Verified {len(checked)} official locked crate archives")
PY
}

unset RUSTC RUSTC_WRAPPER RUSTC_WORKSPACE_WRAPPER RUSTFLAGS CARGO_ENCODED_RUSTFLAGS
unset CARGO_REGISTRIES_CRATES_IO_INDEX CARGO_REGISTRY_TOKEN CARGO_REGISTRIES_CRATES_IO_TOKEN
export CARGO_REGISTRIES_CRATES_IO_PROTOCOL=sparse
cd -- "$root"

if [[ "$mode" == prepare ]]; then
  [[ -z "$(find "$work" -mindepth 1 -maxdepth 1 -print -quit)" ]] || fail 'Prepare requires a new empty work directory.'
  stage="official downloads"
  mkdir -p -- "$downloads" "$work/tmp"
  get_pinned "$rust_base/channel-rust-1.91.1.toml" "$manifest_sha" "$downloads/rust-channel.toml"
  get_pinned "$segno_url" "$segno_sha" "$downloads/$segno_file"
  while read -r component hash; do
    stem="$component-$rust_version-$target"
    get_pinned "$rust_base/$rust_date/$stem.tar.xz" "$hash" "$downloads/$stem.tar.xz"
  done < <(components)
  stage="locked registry fetch"
  unpack_toolchain "$work/fetch-toolchain"
  export PATH="$work/fetch-toolchain/bin:$PATH" TMPDIR="$work/tmp"
  export CARGO_HOME="$work/prepared-cargo" CARGO_TARGET_DIR="$work/fetch-target" CARGO_NET_OFFLINE=false
  cargo fetch --locked --manifest-path interop/Cargo.toml
  cargo fetch --locked --manifest-path interop/producer/Cargo.toml
  verify_registry_archives "$CARGO_HOME"
  printf '%s\n' 'Prepared pinned Rust components, Segno and both lockfiles.' > "$work/prepare-complete"
  printf '%s\n' 'PREPARE OK: network used. Now run verify for an offline result; no test has run yet.'
  exit 0
fi

[[ -f "$work/prepare-complete" ]] || fail 'No completed prepare. Run prepare in a fresh work directory first.'
stage="offline input verification"
check_sha "$manifest_sha" "$downloads/rust-channel.toml"
check_sha "$segno_sha" "$downloads/$segno_file"
verify_registry_archives "$work/prepared-cargo"
run="$(mktemp -d "$work/offline-run-XXXXXXXX")"
mkdir -p -- "$run/tmp" "$run/cargo-home/registry"
unpack_toolchain "$run/toolchain"
# Copy checked archives/index only, keeping modes and symlinks, not owner/group.
cp -RP --preserve=mode -- \
  "$work/prepared-cargo/registry/cache" "$work/prepared-cargo/registry/index" "$run/cargo-home/registry/"
export PATH="$run/toolchain/bin:$PATH" TMPDIR="$run/tmp"
export CARGO_HOME="$run/cargo-home" CARGO_TARGET_DIR="$run/target" CARGO_NET_OFFLINE=true
"$run/toolchain/bin/rustc" --version
"$run/toolchain/bin/cargo" --version
error_prefix="FAIL"
stage="offline exact tests"
printf 'Verify performs no downloads: fresh verified toolchain, pinned archives, Cargo --locked --offline.\n'
for exact in valid_corpus_preserves_payment_fields real_demo_has_equal_totals_and_distinct_recipients; do
  cargo test --locked --offline --manifest-path interop/Cargo.toml --test zip321 "$exact" -- --exact \
    | tee "$run/$exact.log"
  grep -Fxq 'running 1 test' "$run/$exact.log"
  grep -Fxq "test $exact ... ok" "$run/$exact.log"
  grep -Eq '^test result: ok\. 1 passed; 0 failed;' "$run/$exact.log"
done
stage="offline QR reproduction"
cargo run --locked --offline --quiet --manifest-path interop/producer/Cargo.toml \
  -- examples/cross-tool/producer-orders.json "$run/generated"
python3 scripts/cross-tool-render-qr.py "$downloads/$segno_file" "$run/generated"
diff -qr examples/cross-tool/generated "$run/generated"
sha256sum -c docs/evidence/cross-tool-artifacts.sha256
printf 'VERIFY PASS: 1/1 + 1/1 Rust tests; two URI/PNG pairs byte-identical. No wallet or funds used.\n'
