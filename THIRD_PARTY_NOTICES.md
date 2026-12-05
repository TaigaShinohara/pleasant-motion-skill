# Third-party notices

This repository's own content is MIT-licensed (see `LICENSE`). The following third-party
material informed parts of it and is acknowledged here, with its license text, as required.

## Fluid (useFluid/fluidui)

- Used for: the formulation of the closed-form spring step in `skills/pleasant-motion-skill/assets/spring.mjs`,
  and the shape-morph rules summarised in `skills/pleasant-motion-skill/references/morph.md`
  (rewritten here, checked against upstream's `fluid-metamorph` skill on 2026-12-05).
- Source: https://github.com/useFluid/fluidui (`@usefluid/motion`)
- The closed-form solution of the damped harmonic oscillator itself is standard textbook
  physics; the attribution covers the packaging, naming (`w`, `z`) and the morph guidance.
- The motion tokens (`spring.snappy` etc.) are this project's own starting values and are
  **not** claimed to equal Fluid's presets.

```
MIT License

Copyright (c) 2026 Willian Figueiredo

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
```

## Make Interfaces Feel Better (Jakub Krehel)

Cited as prior art on interface "feel" only; no text or code is copied here.
