'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

// Use the actual Angular service and inspect the options passed to each SDK.
function Client(options) {
  this.options = options;
}

const active = {
  id: 'STS.active', secret: 'active-secret', stoken: 'active-token',
  region: 'oss-cn-shanghai', requestpaystatus: 'YES',
  eptpl: 'https://active.example', cname: true, eptplcname: 'https://alias.example'
};
const root = {
  internalSupported: true,
  bucketMap: { shared: { intranetEndpoint: 'cached.example' } }
};
let privateLink = 'https://active-private.example';
let factory;
vm.runInNewContext(fs.readFileSync(require.resolve('../app/components/services/oss2.js'), 'utf8'), {
  angular: {
    module: () => ({ factory(name, deps) { factory = deps.pop(); } }),
    extend: Object.assign
  },
  ALY: { OSS: Client, util: {} },
  require: name => ({
    'ali-oss': Client,
    'ali-oss/dist/aliyun-oss-sdk': Client,
    'platform': { os: 'test' },
    './package.json': { version: 'test' }
  })[name],
  localStorage: { getItem: () => privateLink }
});
const service = factory(null, root, null, null, null, { PRIVATE_LINK: 'private-link' },
    { get: () => Object.assign({}, active) }, { connectTimeout: { get: () => 30000 } });

// Switching away from PrivateLink must not send the new AK to the old endpoint.
const target = { id: 'target', secret: 'target-secret', eptpl: 'https://{region}.aliyuncs.com' };
const publicClient = service.getClient(target, true).options;
assert.strictEqual(publicClient.endpoint, 'https://oss-cn-beijing.aliyuncs.com');
assert.strictEqual(publicClient.accessKeyId, target.id);
assert.strictEqual(publicClient.secretAccessKey, target.secret);
assert.strictEqual(publicClient.securityToken, undefined);
assert.strictEqual(publicClient.sldEnable, false);
assert.strictEqual(publicClient.cname, false);
assert.strictEqual(publicClient.isRequestPayer, false);
assert.strictEqual(publicClient.maxRetries, 0);
assert.strictEqual(service.getClient().options.maxRetries, 50);
assert.strictEqual(service.getClient().options.endpoint, privateLink);

privateLink = null;
const scoped = service.getClient2({
  id: 'STS.target', secret: 'new-secret', stoken: 'new-token',
  bucket: 'shared', region: 'oss-cn-hangzhou', eptpl: target.eptpl, requestpaystatus: 'YES'
}, true).options;
assert.strictEqual(scoped.endpoint, 'https://oss-cn-hangzhou.aliyuncs.com');
assert.strictEqual(scoped.bucket, 'shared');
assert.strictEqual(scoped.stsToken, 'new-token');
assert.strictEqual(scoped.isRequestPay, true);
assert.strictEqual(scoped.cname, false);

const alias = service.getClient2(Object.assign({}, target, {
  bucket: 'shared', cname: true, eptplcname: 'https://target-alias.example'
}), true).options;
assert.strictEqual(alias.endpoint, 'https://target-alias.example');
assert.strictEqual(alias.cname, true);

const linked = service.getClient(Object.assign({}, target, {
  eptplType: 'privateLink', privateLink: 'https://target-private.example'
}), true).options;
assert.strictEqual(linked.endpoint, 'https://target-private.example');
assert.strictEqual(linked.sldEnable, true);

const legacy = service.getClient({ id: target.id, secret: target.secret }, true).options;
assert.strictEqual(legacy.endpoint, 'http://oss-cn-beijing.aliyuncs.com');

// Outside validation the active session and its cached bucket endpoint still apply.
const current = service.getClient2({ bucket: 'shared' }).options;
assert.strictEqual(current.endpoint, 'https://cached.example');
assert.strictEqual(current.accessKeyId, active.id);
assert.strictEqual(current.stsToken, active.stoken);
assert.strictEqual(current.isRequestPay, true);
console.log('OSS client isolation passed');
