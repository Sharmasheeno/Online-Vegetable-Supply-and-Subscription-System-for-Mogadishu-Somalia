import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';
import '../../core/realtime/realtime_listener.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/theme_mode_toggle.dart';
import '../auth/login_screen.dart';

class DeliveryHomeScreen extends StatefulWidget {
  const DeliveryHomeScreen({super.key});

  @override
  State<DeliveryHomeScreen> createState() => _DeliveryHomeScreenState();
}

class _DeliveryHomeScreenState extends State<DeliveryHomeScreen> {
  final ApiClient _apiClient = ApiClient();
  RealtimeListener? _realtimeListener;
  Timer? _refreshTimer;

  bool _isLoading = true;
  String? _error;
  bool _showCompleted = false;

  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _deliveries = [];

  @override
  void initState() {
    super.initState();
    _loadDeliveries();
    if (kIsWeb) {
      _realtimeListener = connectRealtimeListener(
        events: const [
          'connected',
          'delivery.assigned',
          'delivery.updated',
          'order.updated',
        ],
        onRefresh: () => _loadDeliveries(silent: true),
      );
    } else {
      _refreshTimer = Timer.periodic(
        const Duration(seconds: 20),
        (_) => _loadDeliveries(silent: true),
      );
    }
  }

  @override
  void dispose() {
    _realtimeListener?.dispose();
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadDeliveries({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _error = null;
      });
    }

    try {
      final results = await Future.wait([
        _apiClient.get('/auth/me'),
        _apiClient.get('/delivery/me'),
      ]);

      if (!mounted) return;
      setState(() {
        _profile = results[0] as Map<String, dynamic>;
        _deliveries = List<Map<String, dynamic>>.from(results[1] as List);
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'Unable to load your assigned deliveries right now.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<bool> _confirmAction(String message, {String title = 'Confirm action'}) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Continue'),
          ),
        ],
      ),
    );

    return result ?? false;
  }

  void _showSnack(String message, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: error ? AppTheme.errorColor : null,
      ),
    );
  }

  Future<void> _updateDeliveryStatus(Map<String, dynamic> delivery, String status) async {
    final orderId = delivery['orderId']?.toString();
    if (orderId == null) return;

    final confirmed = await _confirmAction('Update this delivery to ${_labelForStatus(status)}?');
    if (!confirmed) return;

    try {
      await _apiClient.post('/delivery/$orderId/status', {
        'status': status,
      });

      await _loadDeliveries();
      _showSnack('Delivery updated to ${_labelForStatus(status)}.');
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _copyText(String value, String label) async {
    if (value.trim().isEmpty) {
      _showSnack('No $label available to copy.', error: true);
      return;
    }

    await Clipboard.setData(ClipboardData(text: value));
    _showSnack('$label copied.');
  }

  void _handleLogout() {
    _confirmAction('Log out of the delivery workspace?').then((confirmed) {
      if (!confirmed || !mounted) return;
      _apiClient.clearToken();
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (route) => false,
      );
    });
  }

  String _labelForStatus(String? status) {
    return (status ?? 'UNKNOWN').toLowerCase().replaceAll('_', ' ');
  }

  int _statusIndex(String? status) {
    switch (status) {
      case 'ASSIGNED':
        return 0;
      case 'PICKED_UP':
        return 1;
      case 'IN_TRANSIT':
        return 2;
      case 'DELIVERED':
        return 3;
      default:
        return 0;
    }
  }

  Color _statusColor(String? status) {
    switch (status) {
      case 'DELIVERED':
        return AppTheme.successColor;
      case 'FAILED':
        return AppTheme.errorColor;
      case 'IN_TRANSIT':
      case 'PICKED_UP':
        return const Color(0xFFEF8E1B);
      default:
        return AppTheme.secondaryColor;
    }
  }

  ({String label, String status, IconData icon})? _nextAction(String? status) {
    switch (status) {
      case 'ASSIGNED':
        return (label: 'Mark picked up', status: 'PICKED_UP', icon: Icons.inventory_2_rounded);
      case 'PICKED_UP':
        return (label: 'Start route', status: 'IN_TRANSIT', icon: Icons.route_rounded);
      case 'IN_TRANSIT':
        return (label: 'Mark delivered', status: 'DELIVERED', icon: Icons.verified_rounded);
      default:
        return null;
    }
  }

  List<Map<String, dynamic>> get _filteredDeliveries {
    return _deliveries.where((delivery) {
      final delivered = delivery['status'] == 'DELIVERED';
      return _showCompleted ? delivered : !delivered;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final themeController = ThemeControllerScope.of(context);
    final isDark = AppTheme.isDark(context);
    final activeDeliveries = _deliveries.where((item) => item['status'] != 'DELIVERED').length;
    final delivered = _deliveries.where((item) => item['status'] == 'DELIVERED').length;
    final completion = _deliveries.isEmpty ? 0.0 : delivered / _deliveries.length;

    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(toolbarHeight: 0),
      body: Container(
        decoration: BoxDecoration(gradient: AppTheme.pageGradient(context)),
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 52,
                          height: 52,
                          decoration: BoxDecoration(
                            gradient: AppTheme.heroGradient(context),
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: const Icon(Icons.local_shipping_rounded, color: Colors.white),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Delivery route control',
                                style: TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: AppTheme.shellTextColor(context),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                _profile?['profile']?['vehicleType']?.toString() ?? 'Assigned stops, route progress, and delivery actions',
                                style: TextStyle(color: AppTheme.mutedTextColor(context)),
                              ),
                            ],
                          ),
                        ),
                        ThemeModeToggle(
                          isDark: isDark,
                          onToggle: themeController.toggleTheme,
                        ),
                        const SizedBox(width: 8),
                        _DeliveryIconButton(
                          icon: Icons.refresh_rounded,
                          tooltip: 'Refresh',
                          onTap: _loadDeliveries,
                        ),
                        const SizedBox(width: 8),
                        _DeliveryIconButton(
                          icon: Icons.logout_rounded,
                          tooltip: 'Logout',
                          onTap: _handleLogout,
                          iconColor: AppTheme.errorColor,
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(22),
                      decoration: BoxDecoration(
                        gradient: AppTheme.heroGradient(context),
                        borderRadius: BorderRadius.circular(30),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: isDark ? 0.28 : 0.10),
                            blurRadius: 28,
                            offset: const Offset(0, 18),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Route progress today',
                            style: TextStyle(
                              color: Color(0xFFFFD5C8),
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Text(
                            _deliveries.isEmpty ? 'No active stops assigned yet.' : '$activeDeliveries active stops on your route today',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 28,
                              fontWeight: FontWeight.w800,
                              height: 1.15,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Text(
                            '$delivered completed — ${_deliveries.length} total stops — plate ${_profile?['profile']?['licensePlate'] ?? 'not set'}',
                            style: const TextStyle(color: Color(0xFFFFEAE4), height: 1.45),
                          ),
                          const SizedBox(height: 16),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(999),
                            child: LinearProgressIndicator(
                              value: completion,
                              minHeight: 10,
                              backgroundColor: Colors.white.withValues(alpha: 0.16),
                              valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFFFFB894)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: _isLoading
                    ? const Center(child: CircularProgressIndicator())
                    : _error != null
                        ? Center(
                            child: Padding(
                              padding: const EdgeInsets.all(24),
                              child: Text(
                                _error!,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: AppTheme.shellTextColor(context),
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _loadDeliveries,
                            child: ListView(
                              padding: const EdgeInsets.fromLTRB(18, 4, 18, 24),
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: _DeliveryMetric(
                                        title: 'Stops left',
                                        value: '$activeDeliveries',
                                        icon: Icons.route_outlined,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: _DeliveryMetric(
                                        title: 'Completed',
                                        value: '$delivered',
                                        icon: Icons.verified_outlined,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 16),
                                Row(
                                  children: [
                                    Expanded(
                                      child: ChoiceChip(
                                        label: const Text('Active'),
                                        selected: !_showCompleted,
                                        onSelected: (_) => setState(() => _showCompleted = false),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: ChoiceChip(
                                        label: const Text('Completed'),
                                        selected: _showCompleted,
                                        onSelected: (_) => setState(() => _showCompleted = true),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 16),
                                if (_filteredDeliveries.isEmpty)
                                  _DeliveryEmptyState(
                                    message: _showCompleted
                                        ? 'Completed deliveries will appear here after you finish your assigned stops.'
                                        : 'New route assignments will appear here as soon as dispatch allocates them to your account.',
                                  )
                                else
                                  ..._filteredDeliveries.map(
                                    (delivery) => Padding(
                                      padding: const EdgeInsets.only(bottom: 14),
                                      child: _DeliveryCard(
                                        delivery: delivery,
                                        statusColor: _statusColor(delivery['status']?.toString()),
                                        statusIndex: _statusIndex(delivery['status']?.toString()),
                                        nextAction: _nextAction(delivery['status']?.toString()),
                                        onCopyAddress: () => _copyText(
                                          delivery['order']?['restaurant']?['address']?.toString() ?? '',
                                          'Address',
                                        ),
                                        onCopyPhone: () => _copyText(
                                          delivery['order']?['restaurant']?['user']?['phone']?.toString() ?? '',
                                          'Customer phone',
                                        ),
                                        onAdvance: () {
                                          final action = _nextAction(delivery['status']?.toString());
                                          if (action == null) return;
                                          _updateDeliveryStatus(delivery, action.status);
                                        },
                                      ),
                                    ),
                                  ),
                                const SizedBox(height: 8),
                                FilledButton.tonalIcon(
                                  onPressed: _handleLogout,
                                  style: FilledButton.styleFrom(
                                    backgroundColor: isDark ? const Color(0xFF21324A) : const Color(0xFFFFF0EB),
                                    foregroundColor: AppTheme.errorColor,
                                    padding: const EdgeInsets.symmetric(vertical: 18),
                                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
                                  ),
                                  icon: const Icon(Icons.logout_rounded),
                                  label: const Text('Logout'),
                                ),
                              ],
                            ),
                          ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DeliveryIconButton extends StatelessWidget {
  const _DeliveryIconButton({
    required this.icon,
    required this.onTap,
    required this.tooltip,
    this.iconColor,
  });

  final IconData icon;
  final VoidCallback onTap;
  final String tooltip;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Ink(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: AppTheme.shellCardColor(context),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppTheme.dividerColor(context)),
          ),
          child: Icon(icon, color: iconColor ?? AppTheme.shellTextColor(context), size: 20),
        ),
      ),
    );
  }
}

class _DeliveryMetric extends StatelessWidget {
  const _DeliveryMetric({
    required this.title,
    required this.value,
    required this.icon,
  });

  final String title;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.shellCardColor(context),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppTheme.dividerColor(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: AppTheme.softFillColor(context),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: AppTheme.primaryColor, size: 20),
          ),
          const SizedBox(height: 18),
          Text(title, style: TextStyle(color: AppTheme.mutedTextColor(context))),
          const SizedBox(height: 6),
          Text(
            value,
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppTheme.shellTextColor(context),
            ),
          ),
        ],
      ),
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({
    required this.delivery,
    required this.statusColor,
    required this.statusIndex,
    required this.nextAction,
    required this.onCopyAddress,
    required this.onCopyPhone,
    required this.onAdvance,
  });

  final Map<String, dynamic> delivery;
  final Color statusColor;
  final int statusIndex;
  final ({String label, String status, IconData icon})? nextAction;
  final VoidCallback onCopyAddress;
  final VoidCallback onCopyPhone;
  final VoidCallback onAdvance;

  @override
  Widget build(BuildContext context) {
    final order = delivery['order'] as Map<String, dynamic>? ?? <String, dynamic>{};
    final restaurant = order['restaurant'] as Map<String, dynamic>? ?? <String, dynamic>{};
    final items = List<Map<String, dynamic>>.from(order['items'] as List? ?? []);
    final events = List<Map<String, dynamic>>.from(delivery['events'] as List? ?? []);
    final phone = restaurant['user']?['phone']?.toString() ?? '';

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.shellCardColor(context),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppTheme.dividerColor(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order['referenceCode']?.toString() ?? 'Order',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.shellTextColor(context),
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  (delivery['status']?.toString() ?? 'UNKNOWN').replaceAll('_', ' '),
                  style: TextStyle(color: statusColor, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            restaurant['businessName']?.toString() ?? 'Restaurant',
            style: TextStyle(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              color: AppTheme.shellTextColor(context),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            restaurant['address']?.toString() ?? 'Mogadishu',
            style: TextStyle(color: AppTheme.mutedTextColor(context), height: 1.35),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _InfoPill(
                  icon: Icons.shopping_basket_outlined,
                  label: '${items.length} items',
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _InfoPill(
                  icon: Icons.payments_outlined,
                  label: '\$${((order['totalAmount'] as num?)?.toDouble() ?? 0).toStringAsFixed(2)}',
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          _RouteProgress(statusIndex: statusIndex),
          const SizedBox(height: 14),
          Text(
            'Activity log: ${events.length} updates',
            style: TextStyle(color: AppTheme.mutedTextColor(context), fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: onCopyAddress,
                  icon: const Icon(Icons.copy_rounded),
                  label: const Text('Copy address'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: onCopyPhone,
                  icon: const Icon(Icons.phone_outlined),
                  label: Text(phone.isEmpty ? 'No phone' : 'Copy phone'),
                ),
              ),
            ],
          ),
          if (nextAction != null) ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: onAdvance,
                icon: Icon(nextAction!.icon),
                label: Text(nextAction!.label),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _InfoPill extends StatelessWidget {
  const _InfoPill({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppTheme.primaryColor),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color: AppTheme.shellTextColor(context),
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RouteProgress extends StatelessWidget {
  const _RouteProgress({required this.statusIndex});

  final int statusIndex;

  @override
  Widget build(BuildContext context) {
    const labels = ['Assigned', 'Picked up', 'In transit', 'Delivered'];

    return Row(
      children: List.generate(labels.length, (index) {
        final reached = index <= statusIndex;
        return Expanded(
          child: Row(
            children: [
              Container(
                width: 14,
                height: 14,
                decoration: BoxDecoration(
                  color: reached ? AppTheme.primaryColor : Colors.transparent,
                  borderRadius: BorderRadius.circular(99),
                  border: Border.all(
                    color: reached ? AppTheme.primaryColor : AppTheme.dividerColor(context),
                    width: 2,
                  ),
                ),
              ),
              if (index < labels.length - 1)
                Expanded(
                  child: Container(
                    height: 2,
                    color: reached ? AppTheme.primaryColor : AppTheme.dividerColor(context),
                  ),
                ),
            ],
          ),
        );
      }),
    );
  }
}

class _DeliveryEmptyState extends StatelessWidget {
  const _DeliveryEmptyState({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppTheme.dividerColor(context)),
      ),
      child: Text(
        message,
        style: TextStyle(color: AppTheme.mutedTextColor(context), height: 1.45),
      ),
    );
  }
}
