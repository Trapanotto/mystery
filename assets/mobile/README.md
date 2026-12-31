# Mobile assets

These files are derived from the existing local architecture, Poly Haven maps, HDR probe and models. See [architecture](../architecture/CREDITS.md), [models](../models/CREDITS.md) and [materials](../polyhaven/CREDITS.md) for source credits. The originals remain the source of truth.

Run `node tools/mobile-assets.cjs` from the repository with Node 22+ and sharp available to rebuild after source changes. Then run `npm run build` to regenerate the first-frame light probe and bundles, followed by `npm test`. The browser needs no build dependencies.

The .pack files contain gzip-compressed GLB data. Serve them as static binary files, without a Content-Encoding header for the inner gzip layer. A native DecompressionStream expands them in the browser. Unsupported clients load original assets. The geometry in werk.pack and village.pack is split by scene root without changing model coordinates. External images use the selected texture set. The full profile shares the split geometry and loads the original maps.

All profiles load Werk, start-tiles.jpg, alps.jpg and start-light.hdr for a fresh start. The village, dam, scenery and aircraft can stream after the first frame. A lightweight skyline covers pending districts. Checkpoint starts request the saved area's architecture immediately. Choose Details or Ultra and reload to use the full-resolution maps. Switching graphics settings in a running session keeps existing assets in memory.

Scenery meshes use KHR_mesh_quantization for signed byte normals and normalized 16-bit UVs where coordinates are within [0,1]. Positions, repeating UVs and terrain normals recomputed by the ridge shader pipeline remain floats.
