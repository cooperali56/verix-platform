# Visual baselines

The visual project compares four settings screenshots at 1366×768. It covers
zh-CN and en-US in both light and dark themes. Baselines are segregated by
`process.platform`. The required CI platform is Linux.

Run `sh scripts/quality/ci.sh candidates` to capture candidates in
`artifacts/visual/candidates/<platform>/`. A maintainer reviews the four images
and promotes approved files to this directory under the corresponding platform.
Run `make visual` with `VERIX_E2E_URL` pointing to a running gateway to compare
against the approved images. The check fails on missing or changed baselines.
