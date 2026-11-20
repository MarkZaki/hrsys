// Node 24 can return ENOMEM for os.userInfo() in some restricted Windows
// environments. tsx uses only its username field to name a temporary folder.
const os = require('node:os');
const path = require('node:path');
const shimPath = path.resolve(__dirname, 'node-userinfo-shim.cjs').replace(/\\/g, '/');
if (!(process.env.NODE_OPTIONS || '').includes(shimPath)) {
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --require "${shimPath}"`.trim();
}
const originalUserInfo = os.userInfo.bind(os);
try {
  originalUserInfo();
} catch {
  os.userInfo = () => ({ username: process.env.USERNAME || process.env.USER || 'developer' });
  require('node:module').syncBuiltinESMExports();
}
