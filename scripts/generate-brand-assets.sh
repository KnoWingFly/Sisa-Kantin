#!/usr/bin/env sh
# Renders the brand mark (assets/brand/*.svg) to the PNGs app.json uses. Needs rsvg-convert
# (librsvg). Run after editing a brand SVG:  sh scripts/generate-brand-assets.sh
set -eu
B=assets/brand
I=assets/images
rsvg-convert -w 1024 -h 1024 "$B/mark.svg" -o "$I/icon.png"
rsvg-convert -w 1024 -h 1024 "$B/adaptive-foreground.svg" -o "$I/android-icon-foreground.png"
rsvg-convert -w 1024 -h 1024 "$B/adaptive-background.svg" -o "$I/android-icon-background.png"
rsvg-convert -w 1024 -h 1024 "$B/monochrome.svg" -o "$I/android-icon-monochrome.png"
rsvg-convert -w 1024 -h 1024 "$B/splash.svg" -o "$I/splash-icon.png"
rsvg-convert -w 48 -h 48 "$B/splash.svg" -o "$I/favicon.png"
echo "Brand PNGs written to $I/"
