angular.module('web').factory('DelayDone', [
  '$timeout',
  function($timeout) {
    var mDelayCall = {};

    return {
      delayRun: delayRun,
      flush: flush,
      seriesRun: seriesRun
    };

    /**
     * @param id {String}  uniq
     * @param timeout {int}  ms
     * @param times {int}  超过次数也会调, 然后重新统计
     * @param fn {Function}  callback
     */

    function delayRun(id, timeout, fn, times) {
      var previous = mDelayCall[id];
      if (previous) { $timeout.cancel(previous.tid); }

      var n = { fn: fn, c: previous ? previous.c + 1 : 1 };
      mDelayCall[id] = n;
      if (n.c >= times) { return flush(id); }
      n.tid = $timeout(function() {
        delete mDelayCall[id];
        fn();
      }, timeout);
    }

    function flush(id) {
      var n = mDelayCall[id];
      if (!n) { return; }
      if (n.tid) { $timeout.cancel(n.tid); }
      delete mDelayCall[id];
      n.fn();
    }

    function seriesRun(arr, fn, doneFn) {
      var len = arr.length;
      var c = 0;

      function _dig() {
        var n = arr[c];

        fn(n, function() {
          c++;

          if (c >= len) {
            doneFn();
          } else {
            $timeout(function() {
              _dig();
            }, 1);
          }
        });
      }
      _dig();
    }
  }
]);
