# hiewbie website media provenance

These assets show the real native hiewbie terminal editor. They are extracted from the project's README screencast, not mockups.

- Source repository: https://github.com/stokaro/hiewbie
- Inspected source commit: `01ae370d47bdc0234c27e5ef70acfcd2bb4c5970`
- Original GIF: https://github.com/stokaro/hiewbie/blob/01ae370d47bdc0234c27e5ef70acfcd2bb4c5970/docs/assets/hiewbie-demo.gif
- Recording and reproduction instructions: https://github.com/stokaro/hiewbie/blob/01ae370d47bdc0234c27e5ef70acfcd2bb4c5970/docs/screencast.md
- Recorder: https://github.com/stokaro/hiewbie/blob/01ae370d47bdc0234c27e5ef70acfcd2bb4c5970/scripts/record_demo.py
- Recorded executable revision: `d69d451b8ca063e6517ff5732ea7159a702f0c6c`
- License: MIT, copyright (c) 2026 Stokaro. See the upstream LICENSE and this site's LICENSE.

The original recording uses the native Apple Silicon macOS editor and its Unix PTY regression harness. It opens real macOS ARM64 Mach-O and FreeBSD x86-64 ELF hiewbie executables. The FreeBSD executable is inspected as data by the macOS editor. The patch chapter modifies only a disposable copy and verifies its saved bytes.

`hiewbie-demo.gif` is copied without modification: 888 by 693 pixels, 261 frames, duration 150.05 seconds. SHA-256: `5c2e27bd511a7a25078c5c207a76cc2f02b276eca94f7874e11ab4660e8d758c`.

## Still frames

All indices below are zero-based. Terminal-only screenshots preserve the pixels within the 800 by 475 terminal cell region: crop box `(44, 142, 844, 617)` in the original frame. They are lossless WebP. No terminal content, text, colors, or application state was invented or changed. Files suffixed `-full.webp` retain the entire 888 by 693 source frame.

| Asset | Frame | Visible operation |
| --- | ---: | --- |
| `code-arm64.webp` | 41 | ARM64 disassembly at the Mach-O entry point |
| `code-x86.webp` | 90 | x86-64 disassembly at the FreeBSD ELF entry point |
| `hex.webp` | 20 | Mach-O magic bytes and header in Hex view |
| `regions.webp` | 118 | Mach-O mapped region list |
| `structures.webp` | 132 | Mach-O load commands and format records |
| `search.webp` | 147 | Hex search for the Mach-O segment name __TEXT |
| `strings.webp` | 175 | Filtered printable strings in a generated sample |
| `patch-preview.webp` | 239 | Preview the encoded AArch64 NOP before applying |
| `patch-review.webp` | 253 | Review original and replacement bytes before saving |
| `demo-poster.webp` | 0 | Exact first frame of the full walkthrough |

## License notice

MIT License

Copyright (c) 2026 Stokaro

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Accessible video playback

`hiewbie-demo.mp4` is an H.264/yuv420p transcode of the same GIF frames, with fast-start metadata and variable frame timestamps matching the GIF. It allows native play, pause, seek, fullscreen and reduced-motion behavior. The original GIF remains available unchanged.

The video adds one matching background pixel row at the bottom (888 by 694) to satisfy H.264 4:2:0 even dimensions. The last still is repeated for 10 milliseconds so the container retains the GIF's full final hold. Video duration: 150.06 seconds; original GIF duration: 150.05 seconds. No actual terminal pixels are cropped or re-created in the video. The transcript/chapter captions from the GIF remain visible.
