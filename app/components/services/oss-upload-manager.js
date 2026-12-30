angular.module('web').factory('ossUploadManager', [
  '$q',
  '$state',
  '$timeout',
  'ossSvs2',
  'AuthInfo',
  'Toast',
  'Const',
  'DelayDone',
  'safeApply',
  'settingsSvs',
  function(
      $q,
      $state,
      $timeout,
      ossSvs2,
      AuthInfo,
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
      createUploadJobs: createUploadJobs,
      checkStart: checkStart,
      saveProg: saveProg,

      stopCreatingJobs: stopCreatingJobs
    };

    function isActive(job) {
      return ['waiting', 'running', 'verifying', 'retrying'].includes(job.status);
    }

    function isBusy() {
      if (!$scope) { return false; }
      return creating.count > 0 || $scope.lists.uploadJobList.some(isActive);
    }

    function stopCreatingJobs() {
      // Invalidate outstanding directory scans, even if a new batch starts immediately.
      creating = { count: 0 };
    }

    function init(scope) {
      DelayDone.flush('save_upload_prog');
      stopCreatingJobs();
      $scope = scope;
      // The active AK may already have changed when this scope is destroyed.
      var authInfo = AuthInfo.get();
      username = AuthInfo.storageKey(authInfo);
      scope.$on('$destroy', function() {
        if (scope !== $scope) { return; }
        stopCreatingJobs();
        DelayDone.flush('save_upload_prog');
        $scope = null;
      });
      concurrency = 0;
      $scope.lists.uploadJobList = [];
      $scope.retryTimes = 0;

      var arr = loadProg();
      angular.forEach(arr, function(n) {
        // console.log(n,'<=====');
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

      $scope.lists.uploadJobList.push(job);
      // $scope.calcTotalProg();
      safeApply($scope);
      checkStart();

      // save
      saveProg();

      on('partcomplete', function(prog) {
        safeApply($scope);
        // save
        saveProg();
      });

      on('statuschange', function(status, retryTimes) {
        if (status == 'stopped') {
          concurrency--;
          $timeout(function() {
            if (owner === $scope) { checkStart(); }
          }, 100);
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
        checkNeedRefreshFileList(job.to.bucket, job.to.key);
        // $scope.$emit('needrefreshfilelists');
      });
      on('error', function(err) {
        console.error(err);
        concurrency--;
        checkStart();
      });
    }

    function checkStart() {
      if (!$scope) { return; }
      // 流控, 同时只能有 n 个上传任务.
      var maxConcurrency = settingsSvs.maxUploadJobCount.get();

      // console.log(concurrency , maxConcurrency);
      concurrency = Math.max(0, concurrency);

      if (concurrency < maxConcurrency) {
        var arr = $scope.lists.uploadJobList;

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

    function checkNeedRefreshFileList(bucket, key) {
      if ($scope.currentInfo.bucket == bucket) {
        var p = path.dirname(key) + '/';

        p = p == './' ? '' : p;

        if ($scope.currentInfo.key == p) {
          $scope.$emit('needrefreshfilelists');
        }
      }
    }

    /**
     * 上传
     * @param filePaths []  {array<string>}  有可能是目录，需要遍历
     * @param bucketInfo {object} {bucket, region, key}
     * @param jobsAddingFn {Function} 快速加入列表回调方法， 返回jobs引用，但是该列表长度还在增长。
     * @param jobsAddedFn {Function} 加入列表完成回调方法， jobs列表已经稳定
     */
    function createUploadJobs(filePaths, bucketInfo, jobsAddingFn) {
      var batch = creating;
      batch.count++;
      // console.log('--------uploadFilesHandler:',  filePaths, bucketInfo);

      var authInfo = AuthInfo.get();

      digArr(filePaths, function() {
        batch.count--;
        if (batch !== creating) { return; }
        if (jobsAddingFn) { jobsAddingFn(); }
      });

      function digArr(filePaths, fn) {
        var t = [];
        var len = filePaths.length;
        var c = 0;

        function _dig() {
          var n = filePaths[c];
          var dirPath = path.dirname(n);

          if (batch !== creating) { return; }

          dig(filePaths[c], dirPath, function(jobs) {
            t = t.concat(jobs);
            c++;

            if (c >= len) {
              fn(t);
            } else {
              _dig();
            }
          });
        }

        _dig();
      }

      function loop(parentPath, dirPath, arr, callFn) {
        var t = [];
        var len = arr.length;
        var c = 0;

        if (len == 0) { callFn([]); } else { inDig(); }

        // 串行
        function inDig() {
          dig(path.join(parentPath, arr[c]), dirPath, function(jobs) {
            t = t.concat(jobs);
            c++;

            // console.log(c,'/',len);
            if (c >= len) { callFn(t); } else {
              if (batch !== creating) {
                return;
              }

              inDig();
            }
          });
        }
      }

      function dig(absPath, dirPath, callFn) {
        if (batch !== creating) {
          return;
        }

        var fileName = path.basename(absPath);

        var filePath = path.relative(dirPath, absPath);

        if (path.sep != '/') {
          // 修复window下 \ 问题
          filePath = filePath.replace(/\\/g, '/');
        }

        // 修复window下 \ 问题
        filePath = bucketInfo.key
          ? bucketInfo.key.replace(/(\/*$)/g, '') + '/' + filePath
          : filePath;

        var stats;
        try {
          stats = fs.statSync(absPath);
        } catch (err) {
          Toast.error(err.message);
          callFn([]);
          return;
        }

        if (stats.isDirectory()) {
          // 创建目录
          ossSvs2
              .createFolder(bucketInfo.region, bucketInfo.bucket, filePath + '/')
              .then(function() {
                if (batch !== creating) { return; }
              // 判断是否刷新文件列表
                checkNeedRefreshFileList(bucketInfo.bucket, filePath + '/');
              });

          // 递归遍历目录
          // var t = [];
          // var arr = fs.readdirSync(absPath);
          // arr.forEach(function (fname) {
          //   var ret = dig(path.join(absPath, fname), dirPath);
          //   t = t.concat(ret);
          // });

          fs.readdir(absPath, function(err, arr) {
            if (batch !== creating) { return; }
            if (err) {
              console.log(err.stack);
              callFn([]);
            } else {
              loop(absPath, dirPath, arr, function(jobs) {
                $timeout(function() {
                  callFn(jobs);
                }, 1);
              });
            }
          });
        } else {
          // 文件
          var job = createJob(authInfo, {
            region: bucketInfo.region,
            from: {
              name: fileName,
              path: absPath
            },
            to: {
              bucket: bucketInfo.bucket,
              key: filePath
            }
          });

          addEvents(job);

          $timeout(function() {
            callFn([job]);
          }, 1);
        }
      }
    }

    /**
       * 创建单个job
       * @param  auth { id, secret}
       * @param  opt   { region, from, to, progress, checkPoints, ...}
       * @param  opt.from {name, path}
       * @param  opt.to   {bucket, key}
       ...
       * @return job  { start(), stop(), status, progress }
       job.events: statuschange, progress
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
              opt.to.bucket,
              endpointname
          ),
          cname: cname
        });
      }

      return store.createUploadJob(opt);
      // {
      //   region: opt.region,
      //   from: opt.from,
      //   to: opt.to
      // });
    }

    /**
     * 保存进度
     */
    function saveProg() {
      if (!$scope) { return; }
      DelayDone.delayRun(
          'save_upload_prog',
          1000,
          function() {
            var t = [];

            angular.forEach($scope.lists.uploadJobList, function(n) {
              if (n.status == 'finished') { return; }

              if (n.checkPoints && n.checkPoints.chunks) {
                var checkPoints = angular.copy(n.checkPoints);

                delete checkPoints.chunks;
              }

              t.push({
                crc64Str: n.crc64Str,
                checkPoints: checkPoints,
                region: n.region,
                to: n.to,
                from: n.from,
                status: n.status,
                message: n.message,
                ecCode: n.ecCode,
                requestId: n.requestId,
                prog: n.prog
              });
            });

            // console.log('request save upload:', t);
            fs.writeFileSync(getUpProgFilePath(), JSON.stringify(t));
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
        var data = fs.readFileSync(getUpProgFilePath());

        return JSON.parse(data ? data.toString() : '[]');
      } catch (e) {}

      return [];
    }

    // 上传进度保存路径
    function getUpProgFilePath() {
      var folder = path.join(os.homedir(), '.oss-browser');

      if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder);
      }

      return path.join(folder, 'upprog_' + username + '.json');
    }
  }
]);
