import 'realtime_listener.dart';

class _NoopRealtimeListener implements RealtimeListener {
  @override
  void dispose() {}
}

RealtimeListener createRealtimeListener({
  required List<String> events,
  required Future<void> Function() onRefresh,
  required Duration debounce,
}) {
  return _NoopRealtimeListener();
}
