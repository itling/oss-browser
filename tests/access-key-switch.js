'use strict';

// Run the Angular services with in-memory storage and a controllable OSS response.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const values = new Map();
const localStorage = {
  getItem: key => values.get(key) || null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key)
};
let reply;
let busy = false;
let reloads = 0;
const root = { bucketMap: { old: {} }, internalSupported: true };
const deps = {
  $rootScope: root,
  $translate: { instant: key => key },
  $q: Object.assign(fn => new Promise(fn), {
    reject: err => Promise.reject(err), resolve: () => Promise.resolve()
  }),
  $state: { reload(name) { assert.strictEqual(name, 'files'); reloads++; } },
  Cipher: { cipher: s => s, decipher: s => s },
  ossUploadManager: { isBusy: () => busy },
  ossDownloadManager: { isBusy: () => false },
  ossSvs2: {
    getClient(data, forLogin) {
      assert.strictEqual(forLogin, true);
      return { listBuckets(cb) { reply = cb; } };
    },
    parseOSSPath: () => ({ bucket: 'limited', key: 'dir/' }),
    getClient2(data, forLogin) {
      assert.strictEqual(forLogin, true);
      assert.strictEqual(data.bucket, 'limited');
      return { listV2: () => Promise.resolve({ keyCount: '1' }) };
    }
  }
};
const angular = {
  copy: value => JSON.parse(JSON.stringify(value)),
  module: () => ({
    factory(name, args) {
      const factory = args.pop();
      deps[name] = factory(...args.map(key => deps[key]));
    }
  })
};

for (const file of ['const', 'components/services/authinfo', 'components/services/auth']) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../app/' + file + '.js'), 'utf8'),
      { angular, localStorage, console, Buffer, require });
}
const { Auth, AuthInfo, Const } = deps;
const first = { id: 'first0001', secret: 'dummy-one', desc: '开发', eptpl: 'https://oss-cn-shanghai-internal.aliyuncs.com' };
const second = { id: 'second0002', secret: 'dummy-two', desc: '生产', eptpl: 'https://{region}.aliyuncs.com' };

async function run() {
  assert.strictEqual(Auth.endpointType(first), 'customize');
  assert.strictEqual(Auth.endpointType(second), 'default');
  assert.strictEqual(Auth.endpointType({ cname: true }), 'cname');
  assert.strictEqual(Auth.endpointType({ privateLink: 'https://private.example' }), 'privateLink');
  assert.strictEqual(AuthInfo.listHistories().length, 0);
  AuthInfo.addToHistories(first);
  AuthInfo.addToHistories(second);
  AuthInfo.save(first);
  AuthInfo.remember(first);
  AuthInfo.setAlias(first.profileId, '开发环境');
  assert.strictEqual(AuthInfo.get().desc, '开发环境');
  assert.strictEqual(AuthInfo.getRemember().desc, '开发环境');
  assert.strictEqual(AuthInfo.listHistories()[1].desc, '开发环境');
  AuthInfo.setAlias(second.profileId, '生产环境');
  assert.strictEqual(AuthInfo.listHistories()[0].desc, '生产环境');
  assert.strictEqual(AuthInfo.get().desc, '开发环境');

  localStorage.setItem(Const.KEEP_ME_LOGGED_IN, 'NO');
  localStorage.setItem(Const.PRIVATE_LINK, 'https://old.example');
  const before = JSON.stringify([...values]);
  const target = AuthInfo.listHistories()[0];
  const failed = Auth.switchAccessKey(target);
  assert.strictEqual(AuthInfo.get().id, first.id);
  reply({ code: 'InvalidAccessKeyId' });
  await assert.rejects(failed, { code: 'InvalidAccessKeyId' });
  assert.strictEqual(JSON.stringify([...values]), before);
  assert.strictEqual(root.internalSupported, true);
  assert.ok(root.bucketMap.old);
  assert.strictEqual(reloads, 0);

  const denied = Auth.switchAccessKey(target);
  reply({ code: 'AccessDeniedError' });
  await assert.rejects(denied, { code: 'AccessDeniedError' });
  assert.strictEqual(JSON.stringify([...values]), before);

  const reload = deps.$state.reload;
  deps.$state.reload = () => Promise.reject(new Error('transition failed'));
  const cancelled = Auth.switchAccessKey(target, true);
  reply(null, { Buckets: [] });
  await assert.rejects(cancelled, /transition failed/);
  assert.strictEqual(JSON.stringify([...values]), before);
  assert.ok(root.bucketMap.old);
  deps.$state.reload = reload;

  const interrupted = Auth.switchAccessKey(target);
  busy = true;
  reply(null, { Buckets: [] });
  await assert.rejects(interrupted, { code: 'TransfersActive' });
  await assert.rejects(Auth.switchAccessKey(target), { code: 'TransfersActive' });
  assert.strictEqual(JSON.stringify([...values]), before);
  busy = false;

  localStorage.setItem(Const.KEY_REMEMBER, 'YES');
  const success = Auth.switchAccessKey(target);
  await assert.rejects(Auth.switchAccessKey(target), { code: 'SwitchPending' });
  reply(null, { Buckets: [] });
  await success;
  assert.strictEqual(AuthInfo.get().id, second.id);
  assert.strictEqual(AuthInfo.get().desc, '生产环境');
  assert.strictEqual(AuthInfo.getRemember().id, second.id);
  assert.strictEqual(root.currentAuthInfo.id, second.id);
  assert.strictEqual(root.internalSupported, false);
  assert.strictEqual(root.bucketMap.old, undefined);
  assert.strictEqual(localStorage.getItem(Const.PRIVATE_LINK), null);
  assert.strictEqual(localStorage.getItem(Const.KEEP_ME_LOGGED_IN), 'NO');
  assert.strictEqual(reloads, 1);

  const limited = { id: 'limited0003', secret: 'dummy-three', osspath: 'oss://limited/dir/',
    region: 'oss-cn-hangzhou', eptplType: 'privateLink', privateLink: 'https://private.example' };
  await Auth.switchAccessKey(limited, true);
  assert.strictEqual(AuthInfo.get().osspath, limited.osspath);
  assert.strictEqual(localStorage.getItem(Const.PRIVATE_LINK), limited.privateLink);
  assert.strictEqual(AuthInfo.listHistories().length, 3);
  assert.strictEqual(reloads, 2);

  // An alias never silently opts an unsaved session into credential storage.
  AuthInfo.save({ id: 'unsaved', secret: 'dummy' });
  AuthInfo.setAlias(AuthInfo.identity(AuthInfo.get()), '临时');
  assert.strictEqual(AuthInfo.get().desc, '临时');
  assert.strictEqual(AuthInfo.listHistories().length, 3);
  assert.notStrictEqual(AuthInfo.getRemember().id, 'unsaved');

  const minio = { id:first.id, secret:first.secret, provider: 'minio', endpoint: 'http://localhost:9000', desc: 'local' };
  const rustfs = { ...minio, provider: 'rustfs', desc: 'backup' };
  const remote = { ...minio, endpoint: 'https://storage.example.com' };
  [minio, rustfs, remote].forEach(AuthInfo.addToHistories);
  assert.strictEqual(AuthInfo.listHistories().length, 6);
  AuthInfo.setAlias(AuthInfo.identity(minio), 'renamed');
  assert.strictEqual(AuthInfo.listHistories()[2].desc, 'renamed');
  assert.strictEqual(AuthInfo.listHistories()[1].desc, 'backup');
  AuthInfo.removeFromHistories(AuthInfo.identity(remote));
  assert.strictEqual(AuthInfo.listHistories().length, 5);
  assert.ok(AuthInfo.listHistories().find(v => v.id === first.id && !v.provider));

  // Replacing an ID edits its original row, without switching to an inactive account.
  const edit = Auth.editAccessKey(second.profileId, { ...second, id:'replacement', secret:'new-test-secret' });
  reply(null, { Buckets: [] });
  await edit;
  assert.strictEqual(AuthInfo.get().id, 'unsaved');
  assert.ok(!AuthInfo.listHistories().some(v => v.id === second.id));
  assert.strictEqual(AuthInfo.listHistories().find(v => v.id === 'replacement').secret, 'new-test-secret');
  assert.strictEqual(AuthInfo.listHistories().length, 5);
  const shared = Auth.editAccessKey(second.profileId, first);
  reply(null, { Buckets: [] });
  await shared;
  assert.strictEqual(AuthInfo.listHistories().find(v => v.profileId === second.profileId).id,first.id);

  AuthInfo.save(first);
  AuthInfo.remember(first);
  const old = JSON.stringify([...values]);
  const invalid = Auth.editAccessKey(first.profileId, { ...first, secret:'bad' });
  reply({ code:'InvalidAccessKeyId' });
  await assert.rejects(invalid, {code:'InvalidAccessKeyId'});
  assert.strictEqual(JSON.stringify([...values]), old);
  busy = true;
  await assert.rejects(Auth.removeAccessKey(first.profileId), {code:'TransfersActive'});
  await assert.rejects(Auth.editAccessKey(first.profileId, first), {code:'TransfersActive'});
  busy = false;
  const change = Auth.editAccessKey(first.profileId, { ...first, id:'updated', secret:'rotated', desc:'new' });
  reply(null, { Buckets: [] });
  await change;
  assert.strictEqual(AuthInfo.get().id,'updated');
  assert.strictEqual(AuthInfo.getRemember().secret,'rotated');
  assert.strictEqual(AuthInfo.listHistories().length,5);
  assert.strictEqual(AuthInfo.listHistories().filter(v => v.id === first.id && !v.provider).length,1);
  const code = Buffer.from(JSON.stringify(AuthInfo.get())).toString('base64');
  localStorage.setItem(Const.KEY_AUTHTOKEN, code);
  await Auth.removeAccessKey(AuthInfo.identity(minio));
  assert.strictEqual(localStorage.getItem(Const.KEY_AUTHTOKEN), code);
  assert.strictEqual(AuthInfo.get().id,'updated');
  assert.ok(AuthInfo.listHistories().some(v => v.provider === 'rustfs'));
  assert.strictEqual(AuthInfo.listHistories().length,4);
  deps.$state.go = name => { assert.strictEqual(name,'login'); };
  await Auth.removeAccessKey(first.profileId);
  assert.strictEqual(localStorage.getItem(Const.KEY_AUTHTOKEN), null);
  assert.strictEqual(AuthInfo.get().id,undefined);
  assert.strictEqual(AuthInfo.getRemember().id,undefined);
  assert.strictEqual(AuthInfo.listHistories().length,3);
  assert.strictEqual(root.currentAuthInfo, null);
  AuthInfo.save({id:'unsaved2',secret:'not-for-history'});
  const transient = Auth.editAccessKey(AuthInfo.identity(AuthInfo.get()), { ...second, id:'new-session' });
  reply(null, { Buckets: [] });
  await transient;
  assert.strictEqual(AuthInfo.get().id,'new-session');
  assert.strictEqual(AuthInfo.getRemember().id,undefined);
  assert.strictEqual(AuthInfo.listHistories().length,3);

  const previousHistory = localStorage.getItem(Const.AUTH_HIS);
  deps.Cipher.cipher = () => { throw new Error('cipher unavailable'); };
  assert.throws(() => AuthInfo.addToHistories(AuthInfo.get()), /cipher unavailable/);
  assert.strictEqual(localStorage.getItem(Const.AUTH_HIS), previousHistory);
  console.log('AccessKey switching and aliases passed');
}

run().catch(err => { console.error(err); process.exitCode = 1; });
