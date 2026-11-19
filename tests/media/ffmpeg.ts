import { execFileSync } from "node:child_process";
import ffmpegPath from "ffmpeg-static";

// Encodes the videos with the ffmpeg binary from the ffmpeg-static dev dependency.
// MP4 (H.264) plays everywhere, including Safari and GitHub; WebM (VP9) is smaller.

function ffmpeg(args: string[]) {
  if (!ffmpegPath) throw new Error("ffmpeg-static has no binary for this platform");
  execFileSync(ffmpegPath, ["-y", "-hide_banner", "-loglevel", "error", ...args], { stdio: "inherit" });
}

const H264 = ["-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
const VP9 = ["-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4"];

/** Numbered JPEG frames (frame-00001.jpg …) → MP4 and WebM at the given frame rate. */
export function encodeFrames(pattern: string, fps: number, outBase: string) {
  ffmpeg(["-framerate", String(fps), "-i", pattern, ...H264, `${outBase}.mp4`]);
  ffmpeg(["-framerate", String(fps), "-i", pattern, ...VP9, `${outBase}.webm`]);
}

/** A screen recording → MP4 and WebM, with constant frame rate and smaller files. */
export function transcode(input: string, outBase: string) {
  ffmpeg(["-i", input, "-r", "25", ...H264, `${outBase}.mp4`]);
  ffmpeg(["-i", input, "-r", "25", ...VP9, `${outBase}.webm`]);
}
