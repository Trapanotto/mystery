# Altgrund architecture

Open [altgrund.gltf](altgrund.gltf) with its adjacent binary and textures in place. The scene uses metres, Y up and the same origin as js/layout.js. Haus0 through Haus14 correspond to house IDs. Kirche and Werk contain the church and the control station.

## Source models

The following Mint models are supplied under CC0. The local adaptations retain the upper parts of the houses and the church belfry. They were cut at the cornice, resized, simplified and given smaller base colour, metallic-roughness and normal maps.

- [Mountain Chalet](https://mint.gg/free-3d-models/mountain-chalet)
- [German Half Timbered House](https://mint.gg/free-3d-models/german-half-timbered-house)
- [Old Farmhouse](https://mint.gg/free-3d-models/old-farmhouse)
- [Abandoned House](https://mint.gg/free-3d-models/abandoned-house)
- [Old Stone Church](https://mint.gg/free-3d-models/old-stone-church)

The lower storeys, window openings, shutters, doors, stairs, nave, clock and control station were built offline for the existing playable layout, reusing parts of the original procedural designs. They use [Poly Haven materials](../polyhaven/CREDITS.md) and the project's interior artwork.

## Editing

House children carry a part identifier in glTF extras. Edit outside and roof for close views, far and ridge for distance, and inside for the interior and stairs. In a generic viewer both levels of detail may be visible. Hide far and ridge when inspecting the detailed models. Keep the material names amber, red and tube for the game lights and boards for floor shading.

Run `node architecture.test.mjs` after changes to check origins, passages, floors and stair clearances against the actual mesh data. Run `node map.test.mjs` to check the independent movement and collision map.

## Western dam

[sperre.gltf](sperre.gltf) adapts [Concrete Dam by Mint](https://mint.gg/free-3d-models/concrete-dam), CC0. The original mesh was reshaped to the valley, including the spillway bays, crest towers and lower works. The asset includes the crest railing, beacon masts and control room lights. Beacon halo coordinates are stored in node extras. The reduced base-colour atlas uses the original UVs. The second UV set tiles the [Poly Haven cracked concrete](../polyhaven/CREDITS.md) normal and roughness maps. The game adds runoff and dirt in js/dam.js.
