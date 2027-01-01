# Design tokens

The values behind the [visual guidelines](VISUAL_GUIDELINES.md). In CSS, each token is a custom property with a `--gs-` prefix, so `color-bg` is `--gs-color-bg`. A value that is a plain name, such as `sunlight`, is another token.

## Palette

| Token               | Value     |
| ------------------- | --------- |
| `martian-night`     | `#1c130c` |
| `sunlight`          | `#faf0de` |
| `paper`             | `#eeddc2` |
| `mars-orange`       | `#d9621e` |
| `bronze`            | `#b48a55` |
| `amber`             | `#f5a623` |
| `rust-dust`         | `#8e4a26` |
| `ink-muted`         | `#6b4a34` |
| `mars-orange-deep`  | `#a3410e` |
| `mars-orange-light` | `#e4733a` |
| `amber-deep`        | `#7f5300` |
| `bronze-deep`       | `#76552a` |
| `rust-light`        | `#c7744a` |
| `abort-red`         | `#a82b1e` |
| `abort-red-light`   | `#f2705c` |
| `night-raised`      | `#241810` |
| `night-sunken`      | `#140d08` |

## Semantic colors

Build components from these. They follow the system color scheme, unless `data-theme="light"` or `data-theme="dark"` on the root element sets one.

| Token                  | Light               | Dark                |
| ---------------------- | ------------------- | ------------------- |
| `color-bg`             | `sunlight`          | `martian-night`     |
| `color-bg-sunken`      | `paper`             | `night-sunken`      |
| `color-surface-raised` | `#fffaf0`           | `night-raised`      |
| `color-text`           | `martian-night`     | `sunlight`          |
| `color-text-muted`     | `ink-muted`         | `#faf0deb3`         |
| `color-text-on-accent` | `martian-night`     | `martian-night`     |
| `color-label`          | `ink-muted`         | `bronze`            |
| `color-border`         | `#1c130c26`         | `#faf0de26`         |
| `color-border-strong`  | `martian-night`     | `sunlight`          |
| `color-border-control` | `ink-muted`         | `bronze`            |
| `color-accent`         | `mars-orange`       | `mars-orange`       |
| `color-accent-hover`   | `mars-orange-light` | `mars-orange-light` |
| `color-accent-text`    | `mars-orange-deep`  | `mars-orange-light` |
| `color-focus`          | `mars-orange-deep`  | `mars-orange-light` |
| `color-disabled-bg`    | `#1c130c14`         | `#faf0de14`         |
| `color-disabled-text`  | `#1c130c73`         | `#faf0de66`         |

## Status

These switch between light and dark the same way.

| Token                 | Light         | Dark              |
| --------------------- | ------------- | ----------------- |
| `status-connected`    | `amber-deep`  | `amber`           |
| `status-connecting`   | `bronze-deep` | `bronze`          |
| `status-disconnected` | `rust-dust`   | `rust-light`      |
| `status-idle`         | `ink-muted`   | `#faf0de99`       |
| `status-error`        | `abort-red`   | `abort-red-light` |

## Instrument panel

The panel stays dark in both themes.

| Token                | Value             |
| -------------------- | ----------------- |
| `panel-bg`           | `martian-night`   |
| `panel-bg-raised`    | `night-raised`    |
| `panel-text`         | `sunlight`        |
| `panel-text-muted`   | `#faf0deb3`       |
| `panel-label`        | `bronze`          |
| `panel-border`       | `#faf0de26`       |
| `panel-outline`      | `#b48a5559`       |
| `panel-connected`    | `amber`           |
| `panel-connecting`   | `bronze`          |
| `panel-disconnected` | `rust-light`      |
| `panel-idle`         | `#faf0de99`       |
| `panel-error`        | `abort-red-light` |

## Syntax

Code blocks sit on the panel, so these have one value too.

| Token                | Value               |
| -------------------- | ------------------- |
| `syntax-keyword`     | `mars-orange-light` |
| `syntax-string`      | `amber`             |
| `syntax-comment`     | `bronze`            |
| `syntax-number`      | `rust-light`        |
| `syntax-punctuation` | `#faf0deb3`         |
| `syntax-default`     | `sunlight`          |

## Fonts

| Token          | Value                                                                         |
| -------------- | ----------------------------------------------------------------------------- |
| `font-display` | `"Michroma", "IBM Plex Sans", system-ui, sans-serif`                          |
| `font-sans`    | `"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`           |
| `font-mono`    | `"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` |
| `font-serif`   | `"IBM Plex Serif", Georgia, "Times New Roman", serif`                         |

## Text sizes

`clamp()` scales a size between its smallest and largest value with the width of the screen.

| Token             | Value                                       |
| ----------------- | ------------------------------------------- |
| `text-display-xl` | `clamp(2rem, 1rem + 5vw, 4.5rem)`           |
| `text-display`    | `clamp(2rem, 1.5rem + 1.5vw, 2.5rem)`       |
| `text-h1`         | `clamp(1.5rem, 1.3rem + 1vw, 1.875rem)`     |
| `text-h2`         | `1.5rem`                                    |
| `text-h3`         | `1.125rem`                                  |
| `text-body`       | `1rem`                                      |
| `text-small`      | `0.875rem`                                  |
| `text-label`      | `0.75rem`                                   |
| `text-quote`      | `clamp(1.375rem, 1.2rem + 0.8vw, 1.625rem)` |

## Letter spacing

| Token               | Value       |
| ------------------- | ----------- |
| `tracking-display`  | `-0.014em`  |
| `tracking-headline` | `-0.0125em` |
| `tracking-label`    | `0.12em`    |

## Layout and motion

| Token         | Value   |
| ------------- | ------- |
| `gutter`      | `1rem`  |
| `section-gap` | `3rem`  |
| `radius-xs`   | `3px`   |
| `duration`    | `120ms` |

With `prefers-reduced-motion: reduce`, `duration` is `0ms`.

## Images

| Token         | Value                                                                  |
| ------------- | ---------------------------------------------------------------------- |
| `image-tint`  | `#d9621e8c`                                                            |
| `image-scrim` | `linear-gradient(to top, #1c130cf5 0%, #1c130cb3 50%, #1c130c1a 100%)` |
| `caption-bg`  | `#1c130ccc`                                                            |
