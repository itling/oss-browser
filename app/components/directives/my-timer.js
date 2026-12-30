angular.module('web').directive('myTimer', [
  '$timeout',
  'utilSvs',
  function($timeout, utilSvs) {
    return {
      link: linkFn,
      restrict: 'EA',
      transclude: false,
      scope: {
        expiration: '='
      }
    };

    function linkFn(scope, ele, attr) {
      var timer;
      scope.$on('$destroy', function() { $timeout.cancel(timer); });
      _dig();

      function _dig() {
        go();
        timer = $timeout(_dig, 1000);
      }

      function go() {
        var s = Date.parse(scope.expiration) - Date.now();

        ele.html(utilSvs.leftTime(s));
      }
    }
  }
]);
