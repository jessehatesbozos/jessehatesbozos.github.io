# Asset and code licences

## Dental Practice and Surgery scene — CC0 1.0 Universal

Source: 3DAssets.dev, https://3dassets.dev/packs/dental-practice-and-surgery ; starter scene https://cdn.3dassets.dev/assets/34423/v1/model.glb .

The source page identifies the 54-model pack and starter scene as CC0 1.0 Universal, states commercial use and modification are permitted without attribution, and says the geometry/text contain no manufacturer, brand or product names. Keep this source record for provenance. The illustrative set must not be described as Diamond Dental Care's actual premises.

## Poly Haven Studio HDRI — CC0

Author: Greg Zaal. Source: https://polyhaven.com/a/poly_haven_studio . The source page identifies the asset as CC0. No attribution is required. The original 2K HDRI remains at `public/media/env/poly-haven-studio-2k.hdr`; the room renderer uses a 1024 × 512 derivative at `public/media/env/poly-haven-studio-1k.hdr`, produced by `production/blender/prepare_room_environment.py`. This environment image depicts a bright office interior; it is used only for lighting and reflections, not as practice photography. The derivative retains CC0 source terms.

## OrganUI Teeth — split licences

Source repository: https://github.com/organui/teeth-3d (commit `f2cfe96f19dba7ec3982f2b06e6a34a1f6670450`).

- Original application code is MIT. The MIT text is retained at `production/assets/organui-teeth-3d/LICENSE`; preserve its copyright and permission notice if code is copied or distributed.
- The anatomy model, derived model images and screenshots retain **CC BY-SA 2.1 Japan**, independently from the code licence. Required credit: **“BodyParts3D / Anatomography, © The Database Center for Life Science (DBCLS). CC BY-SA 2.1 Japan. Adapted by OrganUI.”** Link to https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en and retain the model adaptation notice. If this model is modified, distribute that adapted model under the same licence.
- Upstream attribution and provenance detail: `production/assets/organui-teeth-3d/public/models/ATTRIBUTION.md`, `production/assets/organui-teeth-3d/public/models/manifest.json` and `production/assets/organui-teeth-3d/docs/MODEL_PROVENANCE.md`.
- Upstream explicitly says expert anatomical review has not been completed and lists known omissions/overlaps. This concept is educational and illustrative only; it is not diagnostic or clinical decision support. Do not imply DBCLS or OrganUI endorses the Diamond concept.

## Generated cinematic media

The hero still at `public/media/posters/diamond-hero-generated.webp` was generated for this independent concept on 2026-12-03 with OpenAI ImageGen. The 48 scroll frames under `public/media/sequence/` are derivatives produced from that still by `production/scripts/render_photo_push.sh`. These depict an illustrative studio environment, not Diamond Dental Care's premises. No third-party stock photograph was incorporated. Provenance and checksums are recorded in `docs/ASSET_MANIFEST.md`.

## Fonts, libraries and panoramic derivatives

- **Pannellum (`pannellum@2.5.7`)** — MIT License (Matthew Petroff, https://github.com/mpetroff/pannellum). Used as the interactive equirectangular 360° viewer in `src/components/TreatmentRoom.tsx`.
- **360° architectural panoramas (`public/media/panoramas/surgery-suite.webp` and `consultation-reception.webp`)** — Rendered locally with Blender 5.4.0 Alpha Cycles (Metal GPU) from the CC0 `dental-practice-starter.glb` clinic pack and CC0 Poly Haven Studio HDRI using `production/blender/render_panoramas.py`. Depicts an illustrative architectural suite, not Diamond Dental Care's actual premises.
- No external third-party font, patient image or practice photograph has been added. Record any additional asset here before it is shipped.

## DentalVista evaluation — not integrated

DentalVista revision `8402f6963dd2e7211e7b1487041df231286f5f1f`, https://github.com/FreedomIntelligence/DentalVista, was inspected in `/tmp/diamond-dentalvista-donor` and its isolated proof. Its software licence is MIT, but the licence separately describes anatomical content as for teaching purposes only and excludes diagnosis/treatment. Permission for this commercial demonstrator remains unclear; neither its anatomy generator nor data has been copied into this project. The local viewer instead uses the OrganUI model and existing Diamond rendering code described above; transparency is a visual effect, not new anatomical geometry.

### 6K panorama refinements (2026-12-03)

`public/media/panoramas/surgery-suite-6k.webp` and `consultation-reception-6k.webp` are new 6144 × 3072 renders from the same `production/blender/diamond-panoramas.blend`, CC0 3DAssets.dev starter model and CC0 Poly Haven Studio 2K HDRI described above. They use the original scene cameras and materials, with exposure -1.35 and WebP quality 90. Reproducible local scripts and render logs are in `production/quality-tests/completion/`. The original 3K files remain available as a WebGL texture-limit fallback. No new external asset was incorporated.
