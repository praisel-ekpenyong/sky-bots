# Desktop icons

The shared editable source and export notes are in
[`packages/ui-tokens/assets`](../../../packages/ui-tokens/assets/README.md).

Mac packaging requires Xcode 26 or newer. Electron builder compiles `SkyBots.icon` (in `packages/ui-tokens/assets/`)
into `Assets.car` for Tahoe and generates `icon.icns` for older macOS versions.
`icon-macos.png` is the matching development export with Dock margins.

`icon.png` and `icon.ico` are matching exports of the Sky Bots logo (`sky-bots-logo.svg`) for Linux and Windows.
Refresh them with `pnpm --filter @sky-bots/ui-tokens export:brand`.
