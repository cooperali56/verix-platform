#!/bin/sh
set -eu

destination=${1:?Provide a tool directory}
mkdir -p "$destination"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

fetch() {
    tool=$1 repo=$2 version=$3 asset=$4 checksum=$5
    if [ -x "$destination/$tool" ] && [ "$(cat "$destination/$tool.archive-sha256" 2>/dev/null)" = "$checksum" ]; then
        return
    fi
    curl -fsSL --retry 3 --max-time 180 "https://github.com/$repo/releases/download/v$version/$asset" -o "$scratch/$asset"
    printf '%s  %s\n' "$checksum" "$scratch/$asset" | shasum -a 256 -c
    tar -xzf "$scratch/$asset" -C "$scratch" "$tool"
    install -m 755 "$scratch/$tool" "$destination/$tool"
    printf '%s\n' "$checksum" > "$destination/$tool.archive-sha256"
}

case "$(uname -sm)" in
    'Linux x86_64')
        fetch gitleaks gitleaks/gitleaks 8.30.1 gitleaks_8.30.1_linux_x64.tar.gz 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
        fetch actionlint rhysd/actionlint 1.7.12 actionlint_1.7.12_linux_amd64.tar.gz 8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
        fetch trivy aquasecurity/trivy 0.76.2 trivy_0.76.2_Linux-64bit.tar.gz bc0fc726e017b8927a62b2d3531d7a84ee01769daf5c99ed866dced54089fdbf
        ;;
    'Darwin arm64')
        fetch gitleaks gitleaks/gitleaks 8.30.1 gitleaks_8.30.1_darwin_arm64.tar.gz b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5
        fetch actionlint rhysd/actionlint 1.7.12 actionlint_1.7.12_darwin_arm64.tar.gz aba9ced2dee8d27fecca3dc7feb1a7f9a52caefa1eb46f3271ea66b6e0e6953f
        fetch trivy aquasecurity/trivy 0.76.2 trivy_0.76.2_macOS-ARM64.tar.gz ae7ea358326960406b703c77b2ac490190797d80b306b5b50c2a27221da0a5b8
        ;;
    *) echo 'Unsupported host for the locked quality tools.' >&2; exit 2 ;;
esac
