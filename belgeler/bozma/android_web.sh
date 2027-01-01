#!/bin/bash
# android_web_liste.py turunun test komutu
set -e
cd "$(dirname "$0")/../.."
node test/yerel_oku.js
node test/arayuz.js 24
