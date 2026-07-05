// ignore_for_file: deprecated_member_use, avoid_web_libraries_in_flutter

import 'dart:async';
import 'dart:html' as html;

import '../network/api_client.dart';
import 'realtime_listener.dart';

class _WebRealtimeListener implements RealtimeListener {
  _WebRealtimeListener({
    required this.eventSource,
    required this.subscriptions,
    this.debounceTimer,
  });

  final html.EventSource eventSource;
  final List<StreamSubscription<html.Event>> subscriptions;
  Timer? debounceTimer;

  @override
  void dispose() {
    debounceTimer?.cancel();
    for (final subscription in subscriptions) {
      subscription.cancel();
    }
    eventSource.close();
  }
}

class _NoopRealtimeListener implements RealtimeListener {
  @override
  void dispose() {}
}

RealtimeListener createRealtimeListener({
  required List<String> events,
  required Future<void> Function() onRefresh,
  required Duration debounce,
}) {
  final streamUrl = ApiClient.getRealtimeStreamUrl();
  if (streamUrl == null) {
    return _NoopRealtimeListener();
  }

  final eventSource = html.EventSource(streamUrl);
  Timer? debounceTimer;

  void queueRefresh() {
    debounceTimer?.cancel();
    debounceTimer = Timer(debounce, () {
      unawaited(onRefresh());
    });
  }

  final subscriptions = events
      .map(
        (eventName) => html.EventStreamProvider<html.Event>(eventName)
            .forTarget(eventSource)
            .listen((_) => queueRefresh()),
      )
      .toList();

  return _WebRealtimeListener(
    eventSource: eventSource,
    subscriptions: subscriptions,
    debounceTimer: debounceTimer,
  );
}
