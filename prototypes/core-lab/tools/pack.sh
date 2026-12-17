set -eu
node tools/themes.mjs
node tools/prepare.mjs
npm pack ./package --ignore-scripts --pack-destination public --silent
mkdir -p fixture
test -f fixture/package.json || echo '{"private":true}' > fixture/package.json
npm uninstall --prefix fixture --legacy-peer-deps --offline --ignore-scripts --no-audit --no-fund @themattic/core
npm install --prefix fixture --legacy-peer-deps --offline --ignore-scripts --no-audit --no-fund "$PWD/public/themattic-core-0.1.0-proto.1.tgz"
fixture/node_modules/.bin/themattic sync --replace
pnpm exec themattic sync --check
