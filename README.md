# still-to-reel

Convert a still PNG into an Instagram Reel MP4 with a Ken Burns slow-zoom effect. One command, no config.

```
still-to-reel photo.png
# → reel.mp4  (5s, 1080×1920, H.264, ready to upload)
```

## What it does

- **Blurred background** — scales + blurs your image to fill the 9:16 portrait frame
- **Sharp foreground** — centres your original image over the background
- **Ken Burns zoom** — slow, smooth zoom-in over the full duration
- **Instagram-ready output** — 1080×1920, H.264, yuv420p, faststart

## Requirements

- **Node.js** ≥ 16
- **FFmpeg** in your PATH (with libx264)

Install FFmpeg: https://ffmpeg.org/download.html

## Installation

```bash
npm install -g still-to-reel
```

Or run without installing:

```bash
npx still-to-reel photo.png
```

## Usage

```
still-to-reel <input.png> [options]

Options:
  -o, --output    Output MP4 path         [default: "reel.mp4"]
  -d, --duration  Duration in seconds     [default: 5]
  -z, --zoom      Max zoom level          [default: 1.3]
      --fps       Frames per second       [default: 30]
  -h, --help      Show help
```

### Examples

```bash
# Basic — outputs reel.mp4 in current directory
still-to-reel athlete-card.png

# Custom output path
still-to-reel athlete-card.png -o output/reel-march.mp4

# 8-second reel with stronger zoom
still-to-reel photo.png --duration 8 --zoom 1.5

# No zoom (just the blurred background effect)
still-to-reel photo.png --zoom 1.0

# 60fps for smoother motion
still-to-reel photo.png --fps 60 --duration 10
```

## Programmatic API

```js
const { generateReel } = require('still-to-reel');

const { path, sizeMB } = await generateReel('photo.png', 'output.mp4', {
  duration: 5,    // seconds
  maxZoom:  1.3,  // 1.0 = no zoom
  fps:      30,
});

console.log(`Generated: ${path} (${sizeMB} MB)`);
```

> Note: `generateReel` is synchronous (uses `spawnSync` under the hood).

## Input image tips

- **Recommended size:** 1080×1350 px (4:5 ratio) — fills the foreground cleanly
- **Minimum:** Any PNG; smaller images will be upscaled
- **Format:** PNG only (JPEG support coming in v0.2)

## How the Ken Burns effect works

```
Input PNG (1080×1350)
    │
    ├─► Background: scale to 1536×1920 → crop to 1080×1920 → blur (σ=35) → darken
    │
    └─► Foreground: scale to 1080×1350 → centre-overlay on background
                         │
                         ▼
               Composite (1080×1920)
                         │
              Scale up by maxZoom (e.g. 1.3×) for headroom
                         │
              zoompan: zoom 1.0 → maxZoom over duration
                         │
               Output: 1080×1920 MP4
```

Zoom speed is auto-calculated so the zoom reaches exactly `maxZoom` at the last frame.

## License

MIT
