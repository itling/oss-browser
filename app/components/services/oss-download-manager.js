angular.module('web').factory('ossDownloadManager', [
  '$q',
  '$state',
  '$timeout',
  'AuthInfo',
  'ossSvs2',
  'Toast',
  'Const',
  'DelayDone',
  'safeApply',
  'settingsSvs',
  function(
      $q,
      $state,
      $timeout,
      AuthInfo,
      ossSvs2,
      Toast,
      Const,
      DelayDone,
      safeApply,
      settingsSvs
  ) {
    var OssStore = require('./node/ossstore');
    var fs = require('fs');
    var path = require('path');
    var os = require('os');

    var creating = { count: 0 };
    var username;

    var concurrency = 0;
    var $scope;

    return {
      init: init,
      isBusy: isBusy,
      createDownloadJobs: createDownloadJobs,
      checkStart: checkStart,
      saveProg: saveProg,

      stopCreatingJobs: stopCreatingJobs
    };

    function isActive(job) {
      return ['waiting', 'running', 'verifying', 'retrying'].includes(job.status);
    }

    function isBusy() {
      if (!$scope) { return false; }
      return creating.count > 0 || $scope.lists.downloadJobList.some(isActive);
    }

    function stopCreatingJobs() {
      // Invalidate outstanding directory scans, even if a new batch starts immediately.
      creating = { count: 0 };
    }

    function init(scope) {
      DelayDone.flush('save_download_prog');
      stopCreatingJobs();
      $scope = scope;
      // The active AK may already have changed when this scope is destroyed.
      var authInfo = AuthInfo.get();
      username = AuthInfo.storageKey(authInfo);
      scope.$on('$destroy', function() {
        if (scope !== $scope) { return; }
        stopCreatingJobs();
        DelayDone.flush('save_download_prog');
        $scope = null;
      });
      concurrency = 0;
      $scope.lists.downloadJobList = [];
      $scope.retryTimes = 0;
      var arr = loadProg();

      // console.log('----load saving download jobs:' + arr.length);

      angular.forEach(arr, function(n) {
        var job = createJob(authInfo, n);

        if (isActive(job)) { job.stop(); }

        addEvents(job);
      });
    }

    function addEvents(job) {
      var owner = $scope;
      function on(event, fn) {
        job.on(event, function() {
          if (owner === $scope) { fn.apply(null, arguments); }
        });
      }

      $scope.lists.downloadJobList.push(job);
      $scope.calcTotalProg();
      safeApply($scope);
      checkStart();

      // save
      saveProg();

      on('partcomplete', function(prog) {
        safeApply($scope);
        // save
        saveProg($scope);
      });

      on('statuschange', function(status, retryTimes) {
        if (status == 'stopped') {
          concurrency--;
          checkStart();
        }

        if (status == 'retrying') {
          $scope.retryTimes = retryTimes;
        }

        safeApply($scope);
        // save
        saveProg();
      });
      on('speedChange', function() {
        safeApply($scope);
      });

      on('complete', function() {
        concurrency--;
        checkStart();
        // $scope.$emit('needrefreshfilelists');
      });

      on('error', function(err) {
        console.error(err);
        concurrency--;
        checkStart();
      });
    }

    // 流控, 同时只能有 n 个上传任务.
    function checkStart() {
      if (!$scope) { return; }
      var maxConcurrency = settingsSvs.maxDownloadJobCount.get();

      // console.log(concurrency , maxConcurrency);
      concurrency = Math.max(0, concurrency);

      if (concurrency < maxConcurrency) {
        var arr = $scope.lists.downloadJobList;

        for (var i = 0; i < arr.length; i++) {
          if (concurrency >= maxConcurrency) { return; }

          var n = arr[i];

          if (n.status == 'waiting') {
            n.start();
            concurrency++;
          }
        }
      }
    }

    /**
     * 下载
     * @param fromOssInfos {array}  item={region, bucket, path, name, size=0, isFolder=false}  有可能是目录，需要遍历
     * @param toLocalPath {string}
     * @param jobsAddedFn {Function} 加入列表完成回调方法， jobs列表已经稳定
     */
    function createDownloadJobs(fromOssInfos, toLocalPath, jobsAddedFn) {
      var batch = creating;
      // console.log('--------downloadFilesHandler', fromOssInfos, toLocalPath);
      var authInfo = AuthInfo.get();
      var dirPath = path.dirname(fromOssInfos[0].path);

      loop(
          fromOssInfos,
          function(jobs) {},
          function() {
            if (jobsAddedFn) { jobsAddedFn(); }
          }
      );

      function loop(arr, callFn, callFn2) {
        var t = [];
        var len = arr.length;
        var c = 0;
        var c2 = 0;

        if (len == 0) {
          callFn(t);
          callFn2(t);

          return;
        }

        batch.count++;
        _kdig();

        async function _kdig() {
          await dig(
              arr[c],
              t,
              function() {},
              function() {
                c2++;

                if (c2 >= len) {
                  callFn2(t);
                }
              }
          )['catch'](function(err) {
            if (batch === creating) { console.error(err); }
          });
          if (batch !== creating) { return; }
          c++;

          if (c == len) {
            batch.count--;
            callFn(t);
          } else {
            $timeout(_kdig, 10);
          }
        }

        // angular.forEach(arr, function (n) {
        //   dig(n, function (jobs) {
        //     t = t.concat(jobs);
        //     c++;
        //     console.log(c,'/',len);
        //     if (c == len) callFn(t);
        //   });
        // });
      }

      async function dig(ossInfo, t, callFn, callFn2) {
        if (batch !== creating) {
          return;
        }

        var fileName = path.basename(ossInfo.path);
        var filePath = path.join(
            toLocalPath,
            path.relative(dirPath, ossInfo.path)
        );

        if (ossInfo.isFolder) {
          // 目录
          batch.count++;
          fs.mkdir(filePath, function(err) {
            if (batch !== creating) { return; }
            if (err && err.code != 'EEXIST') {
              batch.count--;
              Toast.error('创建目录[' + filePath + ']失败:' + err.message);

              return;
            }

            // 遍历 oss 目录
            function progDig(marker) {
              if (batch !== creating) { return; }
              ossSvs2
                  .listFiles(ossInfo.region, ossInfo.bucket, ossInfo.path, marker)
                  .then(function(result) {
                    if (batch !== creating) { return; }
                    var arr2 = result.data;

                    arr2.forEach(function(n) {
                      n.region = ossInfo.region;
                      n.bucket = ossInfo.bucket;
                    });
                    loop(
                        arr2,
                        function(jobs) {
                          t = t.concat(jobs);

                          if (result.marker) {
                            $timeout(function() {
                              progDig(result.marker);
                            }, 10);
                          } else {
                            batch.count--;
                            if (callFn) { callFn(); }
                          }
                        },
                        callFn2
                    );
                  }, function(err) {
                    batch.count--;
                    if (batch === creating) { console.error(err); }
                  });
            }

            progDig();
          });
        } else {
          // 文件
          if (process.platform == 'win32') {
            // 修复window下，文件名含非法字符需要转义
            // eslint-disable-next-line no-useless-escape
            if (/[\/\\\:\<\>\?\*\"\|]/.test(fileName)) {
              fileName = encodeURIComponent(fileName);
              filePath = path.join(
                  path.dirname(filePath),
                  encodeURIComponent(path.basename(filePath))
              );
            }
          }

          let truePath = ossInfo.path;

          if (ossInfo.type === 'Symlink') {
            truePath = (
              await ossSvs2.loadObjectSymlinkMeta(
                  ossInfo.region,
                  ossInfo.bucket,
                  ossInfo.path
              )
            ).targetName;
            if (batch !== creating) { return; }
          }

          var job = createJob(authInfo, {
            region: ossInfo.region,
            from: {
              bucket: ossInfo.bucket,
              key: truePath
            },
            to: {
              name: fileName,
              path: filePath
            }
          });

          addEvents(job);

          t.push(job);

          if (callFn) { callFn(); }

          if (callFn2) { callFn2(); }
        }
      }
    }

    /**
     * @param  auth {id, secret}
     * @param  opt { region, from, to, ...}
     * @param  opt.from {bucket, key}
     * @param  opt.to   {name, path}
     * @return job  { start(), stop(), status, progress }
     */
    function createJob(auth, opt) {
      var cname = AuthInfo.get().cname || false;

      var endpointname = cname ? auth.eptplcname : auth.eptpl;

      // stsToken
      if (auth.stoken && auth.id.indexOf('STS.') == 0) {
        var store = new OssStore({
          stsToken: {
            Credentials: {
              AccessKeyId: auth.id,
              AccessKeySecret: auth.secret,
              SecurityToken: auth.stoken
            }
          },
          endpoint: ossSvs2.getOssEndpoint(
              opt.region,
              opt.to.bucket,
              endpointname
          ),
          cname: cname
        });
      } else {
        var store = new OssStore({
          aliyunCredential: {
            accessKeyId: auth.id,
            secretAccessKey: auth.secret
          },
          endpoint: ossSvs2.getOssEndpoint(
              opt.region,
              opt.from.bucket,
              endpointname
          ),
          cname: cname
        });
      }

      return store.createDownloadJob(opt);
    }

    function saveProg() {
      if (!$scope) { return; }
      // console.log('request save:', t);
      DelayDone.delayRun(
          'save_download_prog',
          1000,
          function() {
            var t = [];

            angular.forEach($scope.lists.downloadJobList, function(n) {
              if (n.status == 'finished') { return; }

              t.push({
                checkPoints: n.checkPoints,
                region: n.region,
                to: n.to,
                from: n.from,
                message: n.message,
                status: n.status,
                prog: n.prog,
                hashCrc64ecma: n.hashCrc64ecma
              });
            });
            // console.log('save:', t);

            fs.writeFileSync(getDownProgFilePath(), JSON.stringify(t));
            $scope.calcTotalProg();
          },
          20
      );
    }

    /**
     * 获取保存的进度
     */
    function loadProg() {
      try {
        var data = fs.readFileSync(getDownProgFilePath());

        return JSON.parse(data ? data.toString() : '[]');
      } catch (e) {}

      return [];
    }

    // 下载进度保存路径
    function getDownProgFilePath() {
      var folder = path.join(os.homedir(), '.oss-browser');

      if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder);
      }

      return path.join(folder, 'downprog_' + username + '.json');
    }
  }
]);
