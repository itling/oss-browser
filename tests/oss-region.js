'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const requests = [];
const timers = new Set();
function timeout(fn) { timers.add(fn); return fn; }
timeout.cancel = fn => timers.delete(fn);
function flush() {
  for (const fn of timers) { timers.delete(fn); fn(); }
}
const sdk = {
  getClient(opts, isolated) {
    assert.strictEqual(isolated, true);
    assert.strictEqual(opts.eptpl, 'https://oss-cn-hangzhou.aliyuncs.com');
    assert.strictEqual(opts.privateLink, undefined);
    return { getBucketLocation(args, cb) { requests.push({opts, bucket:args.Bucket, cb}); } };
  }
};
let factory;
const angular = { module: () => ({factory(name, deps) { factory = deps.pop(); }}) };
vm.runInNewContext(fs.readFileSync(require.resolve('../app/components/services/oss-region.js'), 'utf8'), {angular});
const lookup = factory(timeout, sdk);
function form(extra = {}, savedSecret) {
  const scope = {
    item: {provider:'oss',eptplType:'default', id:'fixture', secret:'dummy', ...extra},
    flags: {requestpaystatus:'NO'}, gtab:1, regions:[{id:'oss-cn-beijing'}],
    $evalAsync: fn => fn(),
    $on(event, fn) { this[event] = fn; },
    $watchGroup(list, fn) {
      let previous = [];
      this.digest = () => {
        const next = list.map(w => typeof w === 'function' ? w() : w.split('.').reduce((v,k)=>v[k],this));
        if (next.some((v,i) => v!==previous[i])) { previous = next; fn(); }
      };
    }
  };
  lookup.bind(scope, () => ({...scope.item,secret:scope.item.secret || savedSecret,requestpaystatus:scope.flags.requestpaystatus}));
  scope.digest();
  return scope;
}
function path(scope, value) { scope.item.osspath=value; scope.digest(); }
const account = form();
path(account,'oss://a/');
flush();
assert.strictEqual(requests.length,0);
path(account,'oss://first-bucket/');
path(account,'oss://second-bucket/photos/');
flush();
assert.strictEqual(requests.length,1);
assert.strictEqual(requests[0].bucket,'second-bucket');
path(account,'oss://third-bucket/');
flush();
requests[0].cb(null,{LocationConstraint:'oss-cn-hangzhou'});
assert.ok(!account.item.region);
// The bundled SDK includes the opening tag if the XML declaration and
// LocationConstraint appear on the same line.
requests[1].cb(null,{LocationConstraint:'<LocationConstraint xmlns="urn:oss">oss-cn-beijing'});
assert.strictEqual(account.item.region,'oss-cn-beijing');
path(account,'oss://third-bucket/videos/');
flush();
assert.strictEqual(requests.length,2);
path(account,'oss://private-bucket/');
assert.ok(!account.item.region);
flush();
requests[2].cb({code:'AccessDenied'});
assert.strictEqual(account.regionLookup.status,'failed');
account.regionLookup.retry();
flush();
account.item.region='oss-cn-shanghai';
account.regionLookup.manual();
requests[3].cb(null,{LocationConstraint:'oss-cn-hangzhou'});
assert.strictEqual(account.item.region,'oss-cn-shanghai');
path(account,'oss://third-bucket/new/');
flush();
assert.strictEqual(account.item.region,'oss-cn-beijing');
assert.strictEqual(requests.length,4);

const saved = form({osspath:'oss://third-bucket/',region:'oss-cn-shenzhen',secret:''},'reused');
flush();
assert.strictEqual(saved.item.region,'oss-cn-shenzhen');
path(saved,'oss://another-bucket/');
flush();
assert.strictEqual(requests[4].opts.secret,'reused');
requests[4].cb(null,{LocationConstraint:'oss-cn-newregion'});
assert.strictEqual(saved.item.region,'oss-cn-newregion');
assert.ok(saved.regions.some(r=>r.id===saved.item.region));
path(saved,'');
assert.ok(!saved.item.region);
const sts = form({osspath:'oss://session-bucket/',id:'STS.example'});
for(const eptplType of ['customize','cname','privateLink']) form({eptplType,osspath:'oss://custom-bucket/'});
const s3 = form({provider:'minio',region:'us-east-1',osspath:'oss://ignored/'});
flush();
assert.strictEqual(s3.item.region,'us-east-1');
assert.strictEqual(requests.length,5);
sts.item.stoken='temporary-test-token';
sts.digest();flush();
assert.strictEqual(requests[5].opts.stoken,sts.item.stoken);
sts.$destroy();
requests[5].cb(null,{LocationConstraint:'oss-cn-hangzhou'});
assert.ok(!sts.item.region);
const later = form({secret:'',osspath:'oss://late-bucket/'});
flush();
assert.strictEqual(requests.length,6);
later.item.secret='test-secret';
later.digest();flush();
assert.strictEqual(requests[6].bucket,'late-bucket');
requests[6].cb(null,{LocationConstraint:'not-a-region.example'});
assert.strictEqual(later.regionLookup.status,'failed');
console.log('OSS region detection passed: debounce, paths, saved profiles, cache, manual override, failures, STS and provider isolation');
