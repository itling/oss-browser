'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const S3 = require('../node/s3');
const data = new Map();
const localStorage = {
  getItem: k => data.get(k) || null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k)
};

function boot() {
  const deps = {
    $rootScope:{}, $state: { reload() {}, go() {} },
    $q:Object.assign(fn => new Promise(fn), {resolve:()=>Promise.resolve(),reject:e=>Promise.reject(e)}),
    $translate:{instant:k=>k}, Cipher:{cipher:v=>v,decipher:v=>v},
    ossUploadManager:{isBusy:()=>false},ossDownloadManager:{isBusy:()=>false},
    ossSvs2:{
      getClient: () => ({listBuckets: cb => cb(null,{Buckets:[]})}),
      parseOSSPath: p => ({bucket:p.split('/')[2],key:p.slice(p.indexOf('/',6)+1)}),
      getClient2: () => ({listV2:()=>Promise.resolve({keyCount:1})})
    }
  };
  const angular = {
    copy: obj => JSON.parse(JSON.stringify(obj)),
    module:()=>({factory(name,args){ const fn=args.pop(); deps[name]=fn(...args.map(key=>deps[key])); }})
  };
  for(const file of ['const','components/services/authinfo','components/services/auth']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('../app/'+file+'.js'),'utf8'),
        {angular,localStorage,console,require,Buffer});
  }
  return deps;
}
async function run() {
  const original = {id:'shared-test-id',secret:'test-only',desc:'旧配置',region:'oss-cn-hangzhou',osspath:'oss://old/path/'};
  const oldS3 = {...original,provider:'minio',endpoint:'https://objects.example',s3path:'s3://archive/'};
  const {Const}=boot();
  data.set(Const.AUTH_HIS,JSON.stringify([original,oldS3]));
  data.set(Const.AUTH_INFO_KEY,JSON.stringify(original));
  data.set(Const.AUTH_KEEP,JSON.stringify(original));
  const raw=JSON.stringify([...data]);
  let {AuthInfo,Auth}=boot();
  const oldId=AuthInfo.identity(AuthInfo.get());
  assert.strictEqual(oldId,AuthInfo.identity(AuthInfo.listHistories()[0]));
  assert.strictEqual(oldId,AuthInfo.identity(AuthInfo.getRemember()));
  assert.strictEqual(JSON.stringify([...data]),raw);
  assert.strictEqual(new S3(oldS3).profile, new S3(AuthInfo.listHistories()[1]).profile);
  await Auth.switchAccessKey({...original,desc:'相同路径'},true);
  const samePath=AuthInfo.get();
  assert.notStrictEqual(AuthInfo.identity(samePath),oldId);
  await Auth.switchAccessKey({...original,desc:'另一目录',osspath:'oss://other/dir/'},true);
  const current=AuthInfo.get();
  assert.strictEqual(AuthInfo.listHistories().length,4);
  ({AuthInfo,Auth}=boot());
  assert.strictEqual(new Set(AuthInfo.listHistories().map(AuthInfo.identity)).size,4);
  assert.strictEqual(AuthInfo.identity(current),AuthInfo.identity(AuthInfo.get()));
  assert.strictEqual(AuthInfo.identity(current),AuthInfo.identity(AuthInfo.getRemember()));
  assert.strictEqual(AuthInfo.storageKey(original),original.id);
  assert.notStrictEqual(AuthInfo.storageKey(current),AuthInfo.storageKey(samePath));
  assert.notStrictEqual(AuthInfo.storageKey(samePath),AuthInfo.storageKey(original));
  await Auth.switchAccessKey(samePath);
  assert.strictEqual(AuthInfo.get().desc,'相同路径');
  assert.strictEqual(AuthInfo.get().bucket,'old');
  await Auth.editAccessKey(AuthInfo.identity(current),{...current,osspath:'oss://new/'});
  assert.strictEqual(AuthInfo.listHistories()[0].osspath,'oss://new/');
  assert.strictEqual(AuthInfo.identity(AuthInfo.listHistories()[0]),AuthInfo.identity(current));
  AuthInfo.setAlias(oldId,'原账号');
  assert.strictEqual(AuthInfo.get().desc,'相同路径');
  await Auth.removeAccessKey(oldId);
  assert.strictEqual(AuthInfo.get().desc,'相同路径');
  assert.strictEqual(AuthInfo.listHistories().length,3);
  const copy={...oldS3,desc:'其他别名'};
  AuthInfo.addToHistories(copy);
  assert.strictEqual(AuthInfo.listHistories().length,4);
  assert.notStrictEqual(new S3(AuthInfo.listHistories()[0]).profile,new S3(oldS3).profile);
  // Signing in again keeps the selected profile. Modifying its preset on the
  // login screen should save a separate entry, not overwrite the selected one.
  await Auth.login(samePath,true);
  assert.strictEqual(AuthInfo.listHistories().length,4);
  await Auth.login({...samePath, osspath:'oss://extra/'},true);
  assert.strictEqual(AuthInfo.listHistories().length,5);
  assert.strictEqual(AuthInfo.listHistories()[1].osspath, samePath.osspath);
  assert.notStrictEqual(AuthInfo.identity(AuthInfo.get()),AuthInfo.identity(samePath));
  const custom={id:'example',secret:'non-production',provider:'oss',eptpl:'https://oss-cn-shanghai.aliyuncs.com'};
  await Auth.login(custom,true);
  const saved=AuthInfo.get();
  await Auth.login(saved,true);
  assert.strictEqual(AuthInfo.identity(AuthInfo.get()),AuthInfo.identity(saved));
  console.log('Legacy OSS/S3 profiles, shared credentials, independent aliases, paths, edit, removal and restart passed');
}
run().catch(e=>{console.error(e);process.exitCode=1});
