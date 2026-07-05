import 'realtime_listener_stub.dart'
    if (dart.library.html) 'realtime_listener_web.dart';

abstract class RealtimeListener {
  void dispose();
}

RealtimeListener connectRealtimeListener({
  required List<String> events,
  required Future<void> Function() onRefresh,
  Duration debounce = const Duration(milliseconds: 700),
}) {
  return createRealtimeListener(
    events: events,
    onRefresh: onRefresh,
    debounce: debounce,
  );
}
