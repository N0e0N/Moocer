#!/bin/zsh
cd "/Users/melo/Desktop/华理/实际开发/moocer 改造/web" || exit 1
export PATH="/Users/melo/.workbuddy/binaries/node/versions/22.22.2-6/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
unset NODE_OPTIONS
echo "MOOCER dev server starting on http://localhost:3000"
npm run dev
