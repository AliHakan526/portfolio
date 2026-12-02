# Build Log models

The original ZIP downloads are retained locally. Each extracted folder contains
`scene.gltf`, its buffers/textures, and the creator's original `license.txt`.
Keep those accompanying files together when replacing a model.

## Change project backgrounds

Edit the class on a project's `<article>` in `build_log.html`:

- `category-ai`: Neural Network Statue
- `category-robotics`: Robot dog Unitree Go1
- `category-devops`: Server V2 +console
- `category-fullstack`: Voxel Web Development

These classes select scenery only; visible disciplines and tools are independent.
Project explanations, links, and stacks are ordinary HTML in the same article.
The jump links at the top of the page point to each article's ID.

To replace a category's model or adjust its orientation, edit `backgrounds` in
`script/build-log.js`. Regenerate the corresponding `previews/category-*.webp`
static image when replacing its model. Update the visible credits at the bottom
of `build_log.html` as required by the replacement asset's license.

Models use a shared renderer. The active model loads first; the next different
category is prefetched, and loaded models are reused. Motion pauses in hidden
tabs, has a pause button, and respects the reduced-motion system preference.
Static previews appear during loading or when 3D is unavailable. Project content
also remains fully available with JavaScript disabled.

Three.js 0.170.0 and its loader/environment helpers are served locally from
`script/vendor`; its MIT license is included. `GLTFLoader.js` has one relative
import adjusted to the local folder layout. No build step is needed.

## Preview and recovery

Serve the repository using an HTTP server and open `/build_log.html`.
Vercel's existing `cleanUrls` configuration serves the published `/build_log` route.

Original tracked baseline: `fe3edf21f0e7b4a5c91c747bbe78b33f16b00281`.
Implementation branch: `design/model-build-log`. Original model ZIPs were added
by the user after the baseline and should be kept when reverting page changes.
