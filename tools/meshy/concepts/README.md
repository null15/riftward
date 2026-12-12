# Concept views drawn outside Meshy

Each folder holds the views a `views` brief in `../briefs.json` sends to
Multi-Image to 3D (front first), the sheet they were cut from, and the
prompt that drew it. Sheets are drawn with GPT Image 2.6 (`gpt-image-2.6-sunburst`,
16:9, 2K, quality high, opaque) through the ElevenLabs creative tools, four
variations per prompt; the chosen one is `sheet.webp`. The views are cut from
it on the plain background, centred on a square with a 5% margin.

Original characters only, adult, fully dressed. Never feed third-party art to
a generator.

Exception, granted by the owner on 2026-12-12: a model the owner uploads
under a licence that allows it (Elowen, an elf ranger by atori, CC0) may be
rendered and the render used as a generator's reference, so her 2D portrait
matches her model. The reference is our own render of that model
(`assets-src/elowen/reference.png`, not committed), never the creator's
art. The portrait prompt is in `elowen/prompt.md`.
