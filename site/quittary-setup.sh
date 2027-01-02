#!/bin/sh
# Quittary installer and recovery vector - versionless by design.
#
# Whatever is installed, whatever version you are stranded on, this file
# installs the LATEST published quittary into the canonical layout and
# repairs the launchpad: one constant launcher that always opens the
# newest install. Safe to run again - every step is idempotent.
# No sudo, no global install.
set -eu

QDIR="$HOME/.quittary"
WS="$QDIR/workspace"

stop() {
  echo "  $1" >&2
  echo "  Setup stopped. Help: support@quittary.dev" >&2
  exit 1
}

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d " " -f 1
  elif command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | cut -d " " -f 1
  else return 1
  fi
}

# Download an official Node archive and check it before unpacking.
portable() {
  name="node-$1-$os-$arch"
  if [ ! -x "$QDIR/$name/bin/node" ] || [ ! -x "$QDIR/$name/bin/npm" ]; then
    tmp="$(mktemp -d)" || return 1
    ok=1
    if curl -fsSL --proto "=https" -o "$tmp/SHASUMS256.txt" "https://nodejs.org/dist/$1/SHASUMS256.txt" &&
      curl -fsSL --proto "=https" -o "$tmp/$name.tar.gz" "https://nodejs.org/dist/$1/$name.tar.gz"; then
      want="$(awk -v f="$name.tar.gz" "\$2 == f { print \$1 }" "$tmp/SHASUMS256.txt")"
      if [ -n "$want" ] && [ "$(sha256_of "$tmp/$name.tar.gz")" = "$want" ] &&
        mkdir -p "$QDIR" && tar -xzf "$tmp/$name.tar.gz" -C "$QDIR"; then ok=0; fi
    fi
    rm -rf "$tmp"
    [ "$ok" = 0 ] || return 1
  fi
  PATH="$QDIR/$name/bin:$PATH"
  export PATH
}

echo
echo "  Quittary setup - installing into $QDIR"
echo

if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 &&
  node -e "process.exit(Number(process.versions.node.split(\".\")[0])>=22?0:1)"; then
  echo "[1/4] using the Node already installed"
else
  case "$(uname -s)" in
    Darwin) os=darwin ;;
    Linux) os=linux ;;
    *) stop "This installer supports macOS and Linux." ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) arch=x64 ;;
    arm64 | aarch64) arch=arm64 ;;
    *) stop "This installer supports x64 and arm64." ;;
  esac
  echo "[1/4] using portable Node (downloaded from nodejs.org if needed)"
  portable v24.24.0 || portable v22.14.0 ||
    stop "Node could not be downloaded or did not match its published checksum."
fi

# Resolve the latest published version. Never hardcoded: a copy of this
# file from any era must un-strand its user onto what is current TODAY.
echo "[2/4] finding the latest release"
QMETA="$(mktemp)"
if curl -fsSL --proto "=https" -o "$QMETA" "https://registry.npmjs.org/quittary/latest" 2>/dev/null; then
  QVER="$(node -p "try{JSON.parse(require(\"fs\").readFileSync(process.argv[1],\"utf8\")).version||\"\"}catch{\"\"}" "$QMETA")"
else
  QVER=""
fi
rm -f "$QMETA"
[ -n "$QVER" ] || stop "The latest release could not be determined - check your connection."
echo "  latest release is $QVER"

APP="$QDIR/installations/$QVER-setup"
PKG="$APP/node_modules/quittary"

installed() {
  [ -f "$PKG/qtr.mjs" ] && [ -f "$PKG/src/qtr-continuity.mjs" ] &&
    node -e "process.exit(require(process.argv[1]).version===process.argv[2]?0:1)" "$PKG/package.json" "$QVER"
}

if installed; then
  echo "[3/4] quittary $QVER is already installed"
else
  echo "[3/4] installing quittary@$QVER"
  mkdir -p "$APP"
  npm install --prefix "$APP" --ignore-scripts --no-fund --no-audit --no-save "quittary@$QVER" ||
    stop "the latest quittary could not be installed. Nothing older will be used."
  installed ||
    stop "the latest quittary could not be installed. Nothing older will be used."
fi

if [ -e "$WS/state" ] && { [ ! -f "$WS/state/tree.json" ] || [ ! -f "$WS/state/registry.json" ]; }; then
  stop "Incomplete workspace. Restore your backup before starting."
fi
mkdir -p "$WS"

# Launchpad: the resolver travels inside the package; the constant launcher
# points at it forever. The copy here is the recovery-vector half of the
# self-healing machinery - the dashboard itself re-ensures it at every serve,
# and this file is the external repair path.
echo "[4/4] repairing the launcher"
cp "$PKG/src/assets/quittary-launch.mjs" "$QDIR/quittary-launch.mjs" 2>/dev/null ||
  stop "The launcher could not be written - the package layout is unexpected."

# Leave a way back: a small launcher that reopens the dashboard any time.
# It resolves the newest install at launch time, so it never pins you backwards.
cat > "$QDIR/quittary-dashboard.sh" <<'LAUNCHER'
#!/bin/sh
# Reopens the Quittary dashboard. Safe to run any time.
# Resolves the newest valid install at launch time - versionless by design.
QDIR="$HOME/.quittary"
for d in "$QDIR"/node-v*/bin; do [ -x "$d/node" ] && PATH="$d:$PATH"; done
export PATH
cd "$QDIR/workspace" || { echo "No workspace - run the Quittary installer first."; exit 1; }
echo "Starting the Quittary dashboard - Ctrl+C stops it."
QTR_ROOT="$QDIR/workspace" exec node "$QDIR/quittary-launch.mjs" --open
LAUNCHER
chmod +x "$QDIR/quittary-dashboard.sh" 2>/dev/null || true
echo "  To come back later, run: $QDIR/quittary-dashboard.sh"

cd "$WS"
QTR_ROOT="$WS"
export QTR_ROOT
[ -f "$WS/state/tree.json" ] || node "$PKG/qtr.mjs" init
[ -f "$WS/state/tree.json" ] || stop "Setup is not complete. Run this script again and answer the prompts."

echo
echo "  starting the dashboard - keep this window open, Ctrl+C stops it"
exec node "$QDIR/quittary-launch.mjs" --open
