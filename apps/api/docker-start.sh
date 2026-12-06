#!/bin/sh
set -eu

echo "Applying additive Prisma schema changes..."
npx prisma db push --skip-generate

if [ "$(npm run seed -- --check | tail -n 1 | sed -n 's/.*"exists":\(true\|false\).*/\1/p')" != "true" ]; then
  echo "Seeding initial administrator..."
  npm run seed
fi

exec node -r ./scripts/node-userinfo-shim.cjs ./node_modules/tsx/dist/cli.mjs src/index.ts
