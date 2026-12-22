#!/bin/sh
# 构建 + 截图: tools/go.sh <雪场> "<spec>" <输出目录> [宽 高]
cd "$(dirname "$0")/.." && node tools/build.mjs --dev 2>&1 | grep -iE "error|✘"; node tools/shots.mjs "$1" "$3" "$2" ${4:-1280} ${5:-720}
