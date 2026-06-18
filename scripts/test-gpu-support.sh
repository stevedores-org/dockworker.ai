#!/bin/bash

##############################################################################
# GPU Support End-to-End Test Script (v2 - improved error handling)
#
# Quick validation of GPU support implementation
# Run from dockworker.ai root: ./scripts/test-gpu-support.sh
#
# Tests:
#  1. Build dockworker-cli with GPU support
#  2. Test: dockworker init --gpu
#  3. Test: dockworker detect-gpu on PyTorch project
#  4. Test: dockworker validate with GPU config
#  5. Unit tests: cargo test (GPU tests)
#
# Exit code: 0 = all pass, 1 = failures
##############################################################################

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PASS=0
FAIL=0

header() {
  echo -e "${BLUE}==============================================================${NC}"
  echo -e "${BLUE}$1${NC}"
  echo -e "${BLUE}==============================================================${NC}"
}

test_pass() {
  echo -e "${GREEN}✅ $1${NC}"
  ((PASS++))
}

test_fail() {
  echo -e "${RED}❌ $1${NC}"
  ((FAIL++))
}

info() {
  echo -e "   ${YELLOW}→${NC} $1"
}

##############################################################################
# TEST 1: Build
##############################################################################

echo ""
header "TEST 1: Build dockworker-cli with GPU support"

cd rust-backend || exit 1
info "Running: cargo build -p dockworker-cli"

BUILD_LOG=$(mktemp)
trap "rm -f '$BUILD_LOG'" EXIT

if cargo build -p dockworker-cli >"$BUILD_LOG" 2>&1; then
  test_pass "dockworker-cli builds successfully"
else
  test_fail "dockworker-cli build failed"
  echo "Build output:"
  cat "$BUILD_LOG" | sed 's/^/     /'
fi

DOCKWORKER=$(pwd)/target/debug/dockworker
cd - >/dev/null || exit 1

##############################################################################
# TEST 2: Unit tests - GPU config tests
##############################################################################

echo ""
header "TEST 2: Unit tests - GPU configuration"

cd rust-backend || exit 1
info "Running: cargo test -p dockworker-core -- gpu"

TEST_LOG=$(mktemp)
trap "rm -f '$TEST_LOG'" EXIT

output=$(cargo test -p dockworker-core --lib 2>&1 | tee "$TEST_LOG" | grep -E "^test|test result" || true)

if echo "$output" | grep -q "test result: ok"; then
  test_pass "All GPU unit tests passed"
  echo "$output" | grep "^test" | sed 's/^/     /'
else
  test_fail "GPU unit tests failed"
  echo "Test output:"
  cat "$TEST_LOG" | tail -10 | sed 's/^/     /'
fi

cd - >/dev/null || exit 1

##############################################################################
# TEST 3: CLI init --gpu
##############################################################################

echo ""
header "TEST 3: dockworker init --gpu"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  info "Running: dockworker init --name test-gpu --runtime uv --gpu"
  INIT_LOG=$(mktemp)

  if "$DOCKWORKER" init --name test-gpu --runtime uv --gpu >"$INIT_LOG" 2>&1; then
    test_pass "init --gpu succeeded"

    if grep -q "\[oci\.gpu\]" dockworker.toml; then
      test_pass "Generated [oci.gpu] section"
    else
      test_fail "[oci.gpu] section not found"
    fi

    if grep -q "nvcr.io/nvidia/cuda:12.4.1" dockworker.toml; then
      test_pass "CUDA 12.4 base image set correctly"
    else
      test_fail "CUDA base image incorrect"
    fi
  else
    test_fail "init --gpu failed"
    echo "Init output:"
    cat "$INIT_LOG" | sed 's/^/     /'
  fi
)

##############################################################################
# TEST 4: detect-gpu (PyTorch project)
##############################################################################

echo ""
header "TEST 4: dockworker detect-gpu (PyTorch)"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  cat > requirements.txt << 'EOF'
torch>=2.0.0
torchvision>=0.15.0
numpy==1.24.0
EOF

  info "Created test PyTorch project"
  info "Running: dockworker detect-gpu"

  output=$("$DOCKWORKER" detect-gpu 2>/dev/null || echo "")

  if echo "$output" | grep -q "GPU frameworks detected"; then
    test_pass "Detected GPU frameworks in PyTorch project"

    if echo "$output" | grep -q "PyTorch"; then
      test_pass "Correctly identified PyTorch"
    else
      test_fail "PyTorch not identified"
    fi
  else
    test_fail "Failed to detect GPU frameworks"
    info "Output: $(echo "$output" | head -3)"
  fi
)

##############################################################################
# TEST 5: detect-gpu (Rust project)
##############################################################################

echo ""
header "TEST 5: dockworker detect-gpu (Rust)"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  cat > Cargo.toml << 'EOF'
[package]
name = "gpu-model"
version = "0.1.0"

[dependencies]
cudarc = "0.9"
EOF

  info "Created test Rust project with cudarc"
  info "Running: dockworker detect-gpu"

  output=$("$DOCKWORKER" detect-gpu 2>/dev/null || echo "")

  if echo "$output" | grep -q "GPU frameworks detected"; then
    test_pass "Detected GPU frameworks in Rust project"

    if echo "$output" | grep -q "CUDA Runtime for Rust"; then
      test_pass "Correctly identified cudarc"
    else
      test_fail "cudarc not identified"
    fi
  else
    test_fail "Failed to detect Rust GPU frameworks"
  fi
)

##############################################################################
# TEST 6: detect-gpu (no GPU project)
##############################################################################

echo ""
header "TEST 6: dockworker detect-gpu (no GPU frameworks)"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  cat > requirements.txt << 'EOF'
numpy==1.24.0
pandas==1.5.0
EOF

  info "Created test project without GPU frameworks"
  info "Running: dockworker detect-gpu"

  output=$("$DOCKWORKER" detect-gpu 2>/dev/null || echo "")

  if echo "$output" | grep -q "No GPU frameworks detected"; then
    test_pass "Correctly identified no GPU frameworks"
  else
    test_fail "Should report no GPU frameworks"
  fi
)

##############################################################################
# TEST 7: validate with GPU config
##############################################################################

echo ""
header "TEST 7: dockworker validate (GPU config)"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  cat > dockworker.toml << 'EOF'
[package]
name = "gpu-test"
version = "0.1.0"
runtime = "uv"

[oci]
spec = "1.0"
builder = "nix"
base = "nvcr.io/nvidia/cuda:12.4.1-runtime-ubuntu22.04"

[oci.config]
entrypoint = ["/app/test"]

[oci.gpu]
required = true
vendor = "nvidia"
cuda_version = "12.4"
runtime = "runtime"
count = 1

[deploy]
targets = ["kubernetes"]
EOF

  info "Created GPU-enabled config"
  info "Running: dockworker validate"

  output=$("$DOCKWORKER" validate 2>/dev/null || echo "")

  if echo "$output" | grep -q "GPU: ENABLED"; then
    test_pass "GPU configuration recognized as ENABLED"
  else
    test_fail "GPU configuration not recognized"
  fi
)

##############################################################################
# TEST 8: validate base image mismatch
##############################################################################

echo ""
header "TEST 8: dockworker validate (base image mismatch warning)"

(
  TMPDIR=$(mktemp -d)
  trap 'rm -rf "$TMPDIR"' EXIT
  cd "$TMPDIR" || exit 1

  cat > dockworker.toml << 'EOF'
[package]
name = "gpu-test"
runtime = "uv"

[oci]
base = "cgr.dev/chainguard/static:latest"

[oci.config]
entrypoint = ["/app/test"]

[oci.gpu]
required = true
EOF

  info "Created GPU config with non-CUDA base"
  info "Running: dockworker validate"

  output=$("$DOCKWORKER" validate 2>/dev/null || echo "")

  if echo "$output" | grep -q "CUDA image"; then
    test_pass "Warned about base image mismatch"
  else
    test_fail "Should warn about non-CUDA base image"
  fi
)

##############################################################################
# Summary
##############################################################################

echo ""
header "Test Summary"

TOTAL=$((PASS + FAIL))
echo -e "Total Tests: ${BLUE}$TOTAL${NC}"
echo -e "Passed:      ${GREEN}$PASS${NC}"
echo -e "Failed:      ${RED}$FAIL${NC}"

echo ""
if [ $FAIL -eq 0 ]; then
  echo -e "${GREEN}✅ ALL TESTS PASSED!${NC}"
  echo ""
  echo "GPU support is ready for integration testing:"
  echo "  • Test against real projects in stevedores-org/stevedores-org"
  echo "  • Trigger GitHub Actions GPU workflow"
  echo "  • Deploy to Kubernetes cluster with GPU nodes"
  exit 0
else
  echo -e "${RED}❌ $FAIL TEST(S) FAILED${NC}"
  echo ""
  echo "Please review the failures above."
  exit 1
fi
