# hiewbie website media provenance

These assets show the native Hiewbie terminal editor through its Unix PTY harness.

## Native walkthrough

The walkthrough, GIF, and poster use macOS ARM64 and FreeBSD x86-64 builds from
[Hiewbie `916845d233`](https://github.com/stokaro/hiewbie/commit/916845d2337b49bd7f6cb34fdabd3b3005c5c3bb).
The macOS build ran on Apple Silicon with macOS 27.3. The macOS editor read the
[qualified FreeBSD archive](https://github.com/stokaro/hiewbie/actions/runs/52504233724)
as data. The recorder used 80 by 25 terminal cells and the Classic theme. The
patch chapter saved a four-byte AArch64 NOP to a temporary copy and checked
that the rest of the file matched its original bytes.

`hiewbie-demo.gif` contains the complete recording. `demo-poster.webp` comes
from the ARM64 entry-point screen in the same capture. `hiewbie-demo.mp4` is a
silent H.264 transcode with one matching background row of padding, a 4:2:0
pixel format, and fast-start metadata.

### Reproduce the capture

Use the [upstream instructions](https://github.com/stokaro/hiewbie/blob/916845d2337b49bd7f6cb34fdabd3b3005c5c3bb/docs/screencast.md)
with the source commit and FreeBSD run linked above. Build the macOS binary with
Rust 1.101.0, `HIEWBIE_COMMIT` set to the full commit, and these profile overrides.

```sh
CARGO_PROFILE_RELEASE_OPT_LEVEL=2 CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16 \
  CARGO_PROFILE_RELEASE_LTO=false cargo build --release --locked --package hiewbie
```

Apply [`scripts/walkthrough-recorder.patch`](../../scripts/walkthrough-recorder.patch)
in the source checkout with `git apply --unidiff-zero`. It updates the visible
ELF and Mach-O checks, selects Classic, isolates the recorder’s settings and
state, and adds a poster output. Invoke the patched recorder with the verified
FreeBSD executable and the Python packages pinned upstream.

```sh
python scripts/record_demo.py --macos target/release/hiewbie \
  --freebsd "$freebsd_executable" --output hiewbie-demo.gif --poster demo-poster.webp

ffmpeg -ignore_loop 1 -i hiewbie-demo.gif \
  -vf 'fps=25,pad=iw:ih+1:0:0:color=0x101521,format=yuv420p' \
  -c:v libx264 -preset slow -tune stillimage -crf 20 -movflags +faststart \
  -threads 4 -an hiewbie-demo.mp4
```

## Still frames

The standalone gallery and hero screenshots come from the earlier
[README screencast](https://github.com/stokaro/hiewbie/blob/01ae370d47bdc0234c27e5ef70acfcd2bb4c5970/docs/assets/hiewbie-demo.gif).
That capture used executables from Hiewbie `d69d451b8ca063e6517ff5732ea7159a702f0c6c`.
The indices below are zero-based. The 800 by 475 WebP crops preserve the
terminal cell region `(44, 142, 844, 617)`. Files ending in `-full.webp`
retain the entire 888 by 693 frame.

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
