# Mobile assets

These files are derived from the existing local architecture, Poly Haven maps, HDR probe and models. See [architecture](../architecture/CREDITS.md), [models](../models/CREDITS.md) and [materials](../polyhaven/CREDITS.md) for source credits. The originals remain the source of truth.

Run `node tools/mobile-assets.cjs` from the repository with Node 22+ and sharp available to rebuild after source changes. Then run `node mobileAssets.test.mjs`. The browser needs no build dependencies.

The .pack files contain gzip-compressed GLB data. Serve them as static binary files, without a Content-Encoding header for the inner gzip layer. A native DecompressionStream expands them in the browser. Unsupported clients load original assets. The geometry in werk.pack and village.pack is split by scene root without changing model coordinates. External images use the mobile texture set.

A fresh compact start loads Werk first. The village, dam, selected scenery and UFO load after the first frame. Checkpoint starts request the saved area's architecture immediately. Choose Details and reload to use the full-resolution files. Switching graphics settings in a running session keeps existing assets in memory.

Scenery meshes use KHR_mesh_quantization for signed byte normals and normalized 16-bit UVs where coordinates are within [0,1]. Positions, repeating UVs and terrain normals recomputed by the ridge shader pipeline remain floats.
