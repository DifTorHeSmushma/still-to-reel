'use strict';

const { spawnSync } = require('child_process');
const fs   = require('fs');
const path = require('path');

/**
 * Build FFmpeg filter_complex string for Ken Burns reel.
 *
 * Pipeline:
 *   [0:v] → bg:  scale to fill 1080×1920 portrait, gaussian blur, darken
 *   [0:v] → fg:  scale to 1080×1350 (4:5 ratio, centred over bg)
 *   bg + fg → overlay centred
 *   composite → scale up by maxZoom for Ken Burns headroom
 *   zoompan  → slow zoom-in, d frames @ fps, output 1080×1920
 *
 * @param {object} opts
 * @param {number} opts.fps
 * @param {number} opts.duration  seconds
 * @param {number} opts.maxZoom   e.g. 1.3
 */
function buildFilterComplex({ fps, duration, maxZoom }) {
  const frames    = Math.round(fps * duration);
  const zoomSpeed = ((maxZoom - 1.0) / frames).toFixed(4);
  const bigW      = Math.round(1080 * maxZoom);
  const bigH      = Math.round(1920 * maxZoom);

  return [
    // Background: scale source to fill 1080×1920, blur + darken
    '[0:v]scale=1536:1920,crop=1080:1920,gblur=sigma=35,eq=brightness=-0.25[blurbg]',
    // Foreground: keep 4:5 ratio at 1080 wide
    '[0:v]scale=1080:1350[fg]',
    // Composite: sharp image centred on blurred background
    '[blurbg][fg]overlay=(W-w)/2:(H-h)/2[comp]',
    // Scale up for Ken Burns headroom
    `[comp]scale=${bigW}:${bigH}[bigcomp]`,
    // Ken Burns: slow zoom-in, cropped to 1080×1920
    `[bigcomp]zoompan=z='min(zoom+${zoomSpeed},${maxZoom})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:fps=${fps}:s=1080x1920[v]`,
  ].join(';');
}

/**
 * Generate a Ken Burns reel MP4 from a still PNG.
 *
 * Requires FFmpeg in PATH with libx264 support.
 *
 * @param {string} inputPng   - Path to source PNG (any resolution; 1080×1350 recommended)
 * @param {string} outputMp4  - Output MP4 path
 * @param {object} [opts]
 * @param {number} [opts.duration=5]   - Duration in seconds
 * @param {number} [opts.maxZoom=1.3]  - Maximum zoom multiplier (1.0 = no zoom)
 * @param {number} [opts.fps=30]       - Frames per second
 * @returns {{ path: string, sizeMB: string }}
 */
function generateReel(inputPng, outputMp4, opts = {}) {
  const { duration = 5, maxZoom = 1.3, fps = 30 } = opts;

  const absInput  = path.resolve(inputPng);
  const absOutput = path.resolve(outputMp4);

  if (!fs.existsSync(absInput)) {
    throw new Error(`Input PNG not found: ${absInput}`);
  }

  const outDir = path.dirname(absOutput);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const filterComplex = buildFilterComplex({ fps, duration, maxZoom });

  const ffmpegArgs = [
    '-y',
    '-loop', '1',
    '-framerate', String(fps),
    '-t', String(duration + 1),   // decode slightly longer to ensure full duration
    '-i', absInput,
    '-filter_complex', filterComplex,
    '-map', '[v]',
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-t', String(duration),        // trim output to exact duration
    absOutput,
  ];

  const result = spawnSync('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

  if (result.status !== 0) {
    const stderr = result.stderr ? result.stderr.toString() : '(no stderr)';
    throw new Error(`FFmpeg failed (exit ${result.status}):\n${stderr.slice(-1200)}`);
  }

  const sizeMB = (fs.statSync(absOutput).size / 1024 / 1024).toFixed(2);
  return { path: absOutput, sizeMB };
}

module.exports = { generateReel };
