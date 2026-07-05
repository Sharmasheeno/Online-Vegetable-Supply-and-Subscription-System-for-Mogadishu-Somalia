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

enum RestaurantArea { dashboard, commerce, planning, account }

enum CommerceSection { products, orders, cart }

enum PlanningSection { subscriptions, invoices }

class RestaurantDashboard extends StatefulWidget {
  const RestaurantDashboard({super.key});

  @override
  State<RestaurantDashboard> createState() => _RestaurantDashboardState();
}

class _RestaurantDashboardState extends State<RestaurantDashboard> {
  final ApiClient _apiClient = ApiClient();
  RealtimeListener? _realtimeListener;
  Timer? _refreshTimer;

  RestaurantArea _currentArea = RestaurantArea.dashboard;
  CommerceSection _commerceSection = CommerceSection.orders;
  PlanningSection _planningSection = PlanningSection.subscriptions;
  String _productQuery = '';
  String _selectedProductCategory = 'All';

  bool _isLoading = true;
  String? _error;

  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _subscriptions = [];
  List<Map<String, dynamic>> _orders = [];
  List<Map<String, dynamic>> _invoices = [];
  List<Map<String, dynamic>> _cartItems = [];
  double _monthlySpend = 0;

  // Saved EVC Plus payment phone — editable in Account tab, used as default in all payment dialogs.
  String _evcPaymentPhone = '';
  // Merchant name shown in EVC SMS (e.g. "JAAMACADDA JAMHURIYA"). Loaded from backend env.
  String _evcMerchantName = 'FreshSupply';

  @override
  void initState() {
    super.initState();
    _loadDashboard();
    if (kIsWeb) {
      _realtimeListener = connectRealtimeListener(
        events: const [
          'connected',
          'product.created',
          'product.updated',
          'product.deleted',
          'subscription.created',
          'subscription.updated',
          'subscription.paused',
          'subscription.resumed',
          'order.created',
          'order.updated',
          'payment.updated',
        ],
        onRefresh: () => _loadDashboard(silent: true),
      );
    } else {
      _refreshTimer = Timer.periodic(
        const Duration(seconds: 20),
        (_) => _loadDashboard(silent: true),
      );
    }
  }

  @override
  void dispose() {
    _realtimeListener?.dispose();
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadDashboard({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _isLoading = true;
        _error = null;
      });
    }

    try {
      final results = await Future.wait([
        _apiClient.get('/auth/me'),
        _apiClient.get('/products?activeOnly=true&inStock=true'),
        _apiClient.get('/subscriptions/me'),
        _apiClient.get('/orders/me'),
        _apiClient.get('/reports/invoices/me'),
        _apiClient.get('/cart/me'),
        _apiClient.get('/reports/restaurant/spend'),
        _apiClient.get('/payments/merchant-info').catchError((_) => <String, dynamic>{}),
      ]);

      if (!mounted) return;

      final cart = (results[5] as Map<String, dynamic>? ?? <String, dynamic>{});
      final spendReport = (results[6] as Map<String, dynamic>? ?? <String, dynamic>{});
      final merchantInfo = (results[7] as Map<String, dynamic>? ?? <String, dynamic>{});
      final products = List<Map<String, dynamic>>.from(results[1] as List);
      final availableCategories = products
          .map((product) => product['category']?['name']?.toString() ?? 'Uncategorized')
          .toSet();

      setState(() {
        _profile = results[0] as Map<String, dynamic>;
        _products = products;
        _subscriptions = List<Map<String, dynamic>>.from(results[2] as List);
        _orders = List<Map<String, dynamic>>.from(results[3] as List);
        _invoices = List<Map<String, dynamic>>.from(results[4] as List);
        _cartItems = List<Map<String, dynamic>>.from(cart['items'] as List? ?? []);
        _monthlySpend = (spendReport['totalAmount'] as num?)?.toDouble() ?? 0;
        if (_selectedProductCategory != 'All' && !availableCategories.contains(_selectedProductCategory)) {
          _selectedProductCategory = 'All';
        }
        // Seed EVC phone from profile on first load only; preserve manual edits.
        if (_evcPaymentPhone.isEmpty) {
          _evcPaymentPhone = (_profile?['phone'] as String?) ?? '';
        }
        // Merchant name shown in EVC SMS confirmation.
        final name = merchantInfo['evcMerchantName']?.toString();
        if (name != null && name.isNotEmpty) _evcMerchantName = name;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'Unable to load your restaurant workspace right now.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  String get _businessName => _profile?['profile']?['businessName']?.toString() ?? 'Restaurant Workspace';

  String get _phoneNumber => _profile?['phone']?.toString() ?? '';

  double get _cartTotal => _cartItems.fold<double>(
        0,
        (sum, item) =>
            sum + (((item['product']?['price'] as num?)?.toDouble() ?? 0) * ((item['quantity'] as num?)?.toDouble() ?? 0)),
      );

  int get _activeSubscriptions => _subscriptions.where((item) => item['isPaused'] != true).length;

  int get _openOrders => _orders.where((item) => item['status'] != 'DELIVERED' && item['status'] != 'FAILED').length;

  int get _pendingPayments => _orders.where((item) => item['status'] == 'PENDING').length;

  String get _supplierName {
    if (_products.isEmpty) return 'FreshSupply';
    final supplier = _products.first['supplier'] as Map<String, dynamic>?;
    return supplier?['businessName']?.toString() ?? 'FreshSupply';
  }

  List<String> get _productCategories {
    final categories = _products
        .map((product) => product['category']?['name']?.toString() ?? 'Uncategorized')
        .toSet()
        .toList()
      ..sort();
    return ['All', ...categories];
  }

  List<Map<String, dynamic>> get _filteredProducts {
    return _products.where((product) {
      final name = product['name']?.toString() ?? '';
      final supplier = product['supplier']?['businessName']?.toString() ?? '';
      final category = product['category']?['name']?.toString() ?? 'Uncategorized';
      final querySource = '$name $supplier $category'.toLowerCase();
      final queryMatch = _productQuery.trim().isEmpty || querySource.contains(_productQuery.trim().toLowerCase());
      final categoryMatch = _selectedProductCategory == 'All' || category == _selectedProductCategory;
      return queryMatch && categoryMatch;
    }).toList();
  }

  String? get _nextDeliveryDate {
    if (_subscriptions.isEmpty) {
      return null;
    }

    final dates = _subscriptions
        .map((subscription) => subscription['nextRun']?.toString())
        .whereType<String>()
        .toList()
      ..sort();

    return dates.isEmpty ? null : dates.first.split('T').first;
  }

  void _openProductsTab({String? category}) {
    setState(() {
      _currentArea = RestaurantArea.commerce;
      _commerceSection = CommerceSection.products;
      if (category != null && _productCategories.contains(category)) {
        _selectedProductCategory = category;
      }
    });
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

  Future<void> _copyText(String value, String label) async {
    if (value.trim().isEmpty) {
      _showSnack('No $label available to copy.', error: true);
      return;
    }

    await Clipboard.setData(ClipboardData(text: value));
    _showSnack('$label copied.');
  }

  Future<void> _toggleSubscription(Map<String, dynamic> subscription) async {
    final subscriptionId = subscription['id']?.toString();
    if (subscriptionId == null) return;

    final action = subscription['isPaused'] == true ? 'resume' : 'pause';
    final confirmed = await _confirmAction('Do you want to $action this subscription now?');
    if (!confirmed) return;

    try {
      if (subscription['isPaused'] == true) {
        await _apiClient.post('/subscriptions/$subscriptionId/resume', {});
      } else {
        await _apiClient.post('/subscriptions/$subscriptionId/pause', {});
      }

      await _loadDashboard();
      _showSnack(subscription['isPaused'] == true ? 'Subscription resumed.' : 'Subscription paused.');
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _addToCart(Map<String, dynamic> product, {int quantity = 1}) async {
    try {
      await _apiClient.post('/cart/items', {
        'productId': product['id'],
        'quantity': quantity,
      });
      await _loadDashboard(silent: true);
      _showSnack('${product['name']} added to cart.');
      if (mounted) {
        setState(() {
          _currentArea = RestaurantArea.commerce;
          _commerceSection = CommerceSection.cart;
        });
      }
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _updateCartItemQuantity(Map<String, dynamic> item, int nextQuantity) async {
    final itemId = item['id']?.toString();
    if (itemId == null) return;

    try {
      if (nextQuantity <= 0) {
        await _apiClient.delete('/cart/items/$itemId');
      } else {
        await _apiClient.put('/cart/items/$itemId', {'quantity': nextQuantity});
      }
      await _loadDashboard(silent: true);
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _clearCart() async {
    if (_cartItems.isEmpty) return;

    final confirmed = await _confirmAction('Clear all items from your cart?');
    if (!confirmed) return;

    try {
      await _apiClient.delete('/cart/me');
      await _loadDashboard();
      _showSnack('Cart cleared.');
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _retryPayment(Map<String, dynamic> order) async {
    final payments = List<Map<String, dynamic>>.from(order['payments'] as List? ?? []);
    final payment = payments.isNotEmpty ? payments.first : null;
    final paymentId = payment?['id']?.toString();
    final storedPhone = _evcPaymentPhone.isNotEmpty
        ? _evcPaymentPhone
        : payment?['phoneUsed']?.toString() ?? _phoneNumber;

    if (paymentId == null) {
      _showSnack('No payment request is available for this order.', error: true);
      return;
    }

    final phoneController = TextEditingController(text: storedPhone);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: const Text('Retry EVC Plus payment'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  '\$${(order['totalAmount'] as num?)?.toStringAsFixed(2) ?? '—'}',
                  style: Theme.of(ctx).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(width: 10),
                Text(
                  order['referenceCode']?.toString() ?? '',
                  style: Theme.of(ctx).textTheme.bodySmall,
                ),
              ],
            ),
            const SizedBox(height: 16),
            TextField(
              controller: phoneController,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: 'EVC Plus wallet number',
                prefixIcon: Icon(Icons.phone_outlined),
                helperText: 'Enter the Hormuud number to charge (e.g. 0615000000)',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Pay now'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    final phone = phoneController.text.trim();
    if (phone.isEmpty) {
      _showSnack('Enter a phone number to charge.', error: true);
      return;
    }

    try {
      final response = await _apiClient.post('/payments/request', {
        'paymentId': paymentId,
        'phoneOverride': phone,
      }) as Map<String, dynamic>;
      await _loadDashboard(silent: true);
      _showSnack(response['message']?.toString() ?? 'Payment approved.');
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _openQuickOrderFlow(Map<String, dynamic> product) async {
    final quantityController = TextEditingController(text: '1');
    await _openCheckoutSheet(
      title: 'Order ${product['name'] ?? 'product'}',
      seedItems: [
        {
          'productId': product['id'],
          'quantity': 1,
          'label': product['name'] ?? 'Product',
          'controller': quantityController,
        }
      ],
    );
  }

  Future<void> _reorderOrder(Map<String, dynamic> order) async {
    final items = List<Map<String, dynamic>>.from(order['items'] as List? ?? [])
        .map(
          (item) => {
            'productId': item['productId'],
            'quantity': item['quantity'],
            'label': item['product']?['name'] ?? 'Product',
          },
        )
        .toList();

    if (items.isEmpty) {
      _showSnack('This order has no items to repeat.', error: true);
      return;
    }

    await _openCheckoutSheet(
      title: 'Repeat ${order['referenceCode'] ?? 'order'}',
      seedItems: items,
    );
  }

  Future<void> _openCheckoutSheet({
    required String title,
    required List<Map<String, dynamic>> seedItems,
    bool clearCartAfter = false,
  }) async {
    final savedPhone = _evcPaymentPhone.isNotEmpty ? _evcPaymentPhone : _phoneNumber;
    final customPhoneController = TextEditingController();
    bool useSaved = true;

    final selectedPhone = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => StatefulBuilder(
        builder: (context, setModalState) => _BottomSheetShell(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontSize: 24)),
              const SizedBox(height: 6),
              Text('Review items and confirm your payment method.', style: Theme.of(context).textTheme.bodyMedium),
              const SizedBox(height: 16),

              // ── Items ──────────────────────────────────────────────
              ...seedItems.take(4).map(
                (item) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                    decoration: BoxDecoration(
                      color: AppTheme.softFillColor(context),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Expanded(child: Text(item['label']?.toString() ?? 'Product', style: Theme.of(context).textTheme.titleMedium)),
                        Text('×${item['quantity']}', style: Theme.of(context).textTheme.titleMedium),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // ── Sender ─────────────────────────────────────────────
              Row(children: [
                Container(
                  width: 22, height: 22,
                  decoration: BoxDecoration(color: AppTheme.primaryColor.withValues(alpha: 0.12), shape: BoxShape.circle),
                  child: Icon(Icons.north_rounded, size: 13, color: AppTheme.primaryColor),
                ),
                const SizedBox(width: 8),
                Text('SENDING FROM  —  your wallet gets charged',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.3,
                          color: AppTheme.mutedTextColor(context),
                        )),
              ]),
              const SizedBox(height: 8),
              Container(
                decoration: BoxDecoration(
                  color: AppTheme.softFillColor(context),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppTheme.dividerColor(context)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InkWell(
                      onTap: () => setModalState(() => useSaved = true),
                      borderRadius: const BorderRadius.vertical(top: Radius.circular(17)),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        child: Row(
                          children: [
                            _RadioDot(selected: useSaved),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    savedPhone.isNotEmpty ? savedPhone : 'No saved number',
                                    style: const TextStyle(fontWeight: FontWeight.w700, fontFamily: 'monospace', fontSize: 15),
                                  ),
                                  Text('My saved EVC Plus number', style: Theme.of(context).textTheme.bodySmall),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const Divider(height: 1, indent: 16, endIndent: 16),
                    InkWell(
                      onTap: () => setModalState(() => useSaved = false),
                      borderRadius: BorderRadius.vertical(
                        bottom: Radius.circular(useSaved ? 17 : 0),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                        child: Row(
                          children: [
                            _RadioDot(selected: !useSaved),
                            const SizedBox(width: 12),
                            const Text('Use a different number', style: TextStyle(fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                    ),
                    if (!useSaved)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                        child: TextField(
                          controller: customPhoneController,
                          keyboardType: TextInputType.phone,
                          autofocus: true,
                          decoration: const InputDecoration(
                            hintText: 'e.g. 0611688269',
                            prefixIcon: Icon(Icons.phone_outlined),
                            isDense: true,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 10),

              // ── Receiver ───────────────────────────────────────────
              Row(children: [
                Container(
                  width: 22, height: 22,
                  decoration: BoxDecoration(color: AppTheme.successColor.withValues(alpha: 0.15), shape: BoxShape.circle),
                  child: Icon(Icons.south_rounded, size: 13, color: AppTheme.successColor),
                ),
                const SizedBox(width: 8),
                Text('PAYING TO  —  supplier receives payment',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.3,
                          color: AppTheme.mutedTextColor(context),
                        )),
              ]),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: AppTheme.softFillColor(context),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppTheme.dividerColor(context)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 40, height: 40,
                      decoration: BoxDecoration(
                        gradient: AppTheme.heroGradient(context),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.store_rounded, color: Colors.white, size: 18),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(_supplierName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                          const SizedBox(height: 2),
                          Text(
                            'EVC name: $_evcMerchantName',
                            style: TextStyle(fontSize: 12, color: AppTheme.mutedTextColor(context)),
                          ),
                          Text(
                            'This is the name shown in the Hormuud SMS',
                            style: TextStyle(fontSize: 11, color: AppTheme.mutedTextColor(context)),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                      decoration: BoxDecoration(
                        color: AppTheme.successColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text('Auto', style: TextStyle(color: AppTheme.successColor, fontSize: 11, fontWeight: FontWeight.w800)),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // ── Actions ────────────────────────────────────────────
              Row(
                children: [
                  Expanded(child: FilledButton.tonal(
                    onPressed: () => Navigator.pop(context, null),
                    child: const Text('Cancel'),
                  )),
                  const SizedBox(width: 12),
                  Expanded(child: ElevatedButton(
                    onPressed: () {
                      final phone = useSaved ? savedPhone : customPhoneController.text.trim();
                      Navigator.pop(context, phone);
                    },
                    child: const Text('Confirm order'),
                  )),
                ],
              ),
            ],
          ),
        ),
      ),
    );

    if (selectedPhone == null || selectedPhone.isEmpty) return;

    try {
      final order = await _apiClient.post('/orders', {
        'gateway': 'EVC_PLUS',
        'phoneUsed': selectedPhone,
        'items': seedItems
            .map(
              (item) => {
                'productId': item['productId'],
                'quantity': item['quantity'],
              },
            )
            .toList(),
      }) as Map<String, dynamic>;

      final payments = List<Map<String, dynamic>>.from(order['payments'] as List? ?? []);
      final paymentId = payments.isNotEmpty ? payments.first['id']?.toString() : null;
      var message = 'Order created successfully.';

      if (paymentId != null) {
        try {
          final paymentResponse = await _apiClient.post('/payments/request', {
            'paymentId': paymentId,
          }) as Map<String, dynamic>;
          message = paymentResponse['message']?.toString() ?? message;
        } on ApiException catch (error) {
          message = '$message ${error.message}';
        }
      }

      if (clearCartAfter) {
        await _apiClient.delete('/cart/me');
      }

      await _loadDashboard();
      _showSnack(message);
      if (mounted) {
        setState(() {
          _currentArea = RestaurantArea.commerce;
          _commerceSection = CommerceSection.orders;
        });
      }
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  Future<void> _openSubscriptionComposer(Map<String, dynamic> product) async {
    final quantityController = TextEditingController(text: '1');
    String frequency = 'WEEKLY';
    var nextRun = DateTime.now().add(const Duration(days: 1));

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => StatefulBuilder(
        builder: (context, setModalState) => _BottomSheetShell(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Create recurring supply',
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontSize: 24),
              ),
              const SizedBox(height: 8),
              Text(
                product['name']?.toString() ?? 'Product',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 18),
              TextField(
                controller: quantityController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Quantity per delivery',
                  prefixIcon: Icon(Icons.scale_outlined),
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: frequency,
                items: const [
                  DropdownMenuItem(value: 'DAILY', child: Text('Daily')),
                  DropdownMenuItem(value: 'WEEKLY', child: Text('Weekly')),
                  DropdownMenuItem(value: 'BI_WEEKLY', child: Text('Bi-weekly')),
                ],
                onChanged: (value) {
                  if (value != null) {
                    setModalState(() => frequency = value);
                  }
                },
                decoration: const InputDecoration(
                  labelText: 'Frequency',
                  prefixIcon: Icon(Icons.repeat_rounded),
                ),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: nextRun,
                    firstDate: DateTime.now(),
                    lastDate: DateTime.now().add(const Duration(days: 365)),
                  );
                  if (picked != null) {
                    setModalState(() => nextRun = picked);
                  }
                },
                borderRadius: BorderRadius.circular(16),
                child: Ink(
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppTheme.dividerColor(context)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.calendar_month_rounded, color: AppTheme.primaryColor),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          'First delivery ${nextRun.toIso8601String().split('T').first}',
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Row(
                children: [
                  Expanded(
                    child: FilledButton.tonal(
                      onPressed: () => Navigator.pop(context, false),
                      child: const Text('Cancel'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.pop(context, true),
                      child: const Text('Create plan'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );

    if (confirmed != true) return;

    final quantity = int.tryParse(quantityController.text.trim()) ?? 0;
    if (quantity < 1) {
      _showSnack('Quantity must be at least 1.', error: true);
      return;
    }

    try {
      await _apiClient.post('/subscriptions', {
        'frequency': frequency,
        'nextRun': nextRun.toIso8601String(),
        'items': [
          {
            'productId': product['id'],
            'quantity': quantity,
          }
        ],
      });
      await _loadDashboard();
      _showSnack('Recurring plan created successfully.');
      if (mounted) {
        setState(() {
          _currentArea = RestaurantArea.planning;
          _planningSection = PlanningSection.subscriptions;
        });
      }
    } on ApiException catch (error) {
      _showSnack(error.message, error: true);
    }
  }

  void _handleLogout() {
    _confirmAction('Log out of the restaurant workspace?').then((confirmed) {
      if (!confirmed || !mounted) return;
      _apiClient.clearToken();
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (route) => false,
      );
    });
  }

  Color _statusColor(String? status) {
    switch (status) {
      case 'DELIVERED':
      case 'SUCCESS':
        return AppTheme.successColor;
      case 'FAILED':
      case 'CANCELLED':
        return AppTheme.errorColor;
      case 'OUT_FOR_DELIVERY':
      case 'ASSIGNED':
        return AppTheme.warningColor;
      default:
        return AppTheme.secondaryColor;
    }
  }

  Widget _buildBody(BuildContext context) {
    switch (_currentArea) {
      case RestaurantArea.dashboard:
        return _buildDashboardView(context);
      case RestaurantArea.commerce:
        return _buildCommerceView(context);
      case RestaurantArea.planning:
        return _buildPlanningView(context);
      case RestaurantArea.account:
        return _buildAccountView(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeController = ThemeControllerScope.of(context);
    final isDark = AppTheme.isDark(context);

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(gradient: AppTheme.pageGradient(context)),
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        gradient: AppTheme.heroGradient(context),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(Icons.eco_rounded, color: Colors.white, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        _businessName,
                        style: Theme.of(context).textTheme.titleLarge,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    ThemeModeToggle(
                      isDark: isDark,
                      onToggle: themeController.toggleTheme,
                    ),
                    const SizedBox(width: 8),
                    _TopIconButton(
                      icon: Icons.refresh_rounded,
                      onTap: _loadDashboard,
                    ),
                    const SizedBox(width: 8),
                    _TopIconButton(
                      icon: Icons.logout_rounded,
                      onTap: _handleLogout,
                      iconColor: AppTheme.errorColor,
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
                                style: Theme.of(context).textTheme.titleMedium,
                              ),
                            ),
                          )
                        : AnimatedSwitcher(
                            duration: const Duration(milliseconds: 220),
                            child: _buildBody(context),
                          ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _currentArea.index,
        onDestinationSelected: (index) {
          setState(() {
            _currentArea = RestaurantArea.values[index];
          });
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            selectedIcon: Icon(Icons.dashboard_rounded),
            label: 'Dashboard',
          ),
          NavigationDestination(
            icon: Icon(Icons.shopping_bag_outlined),
            selectedIcon: Icon(Icons.shopping_bag_rounded),
            label: 'Commerce',
          ),
          NavigationDestination(
            icon: Icon(Icons.repeat_outlined),
            selectedIcon: Icon(Icons.repeat_rounded),
            label: 'Planning',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Account',
          ),
        ],
      ),
    );
  }

  Widget _buildDashboardView(BuildContext context) {
    final recentOrders = _orders.take(4).toList();
    final activePlans = _subscriptions.where((item) => item['isPaused'] != true).take(2).toList();
    final hasPending = _pendingPayments > 0;
    final hasCartItems = _cartItems.isNotEmpty;
    final isDark = AppTheme.isDark(context);

    final String primaryTitle;
    final String primarySubtitle;
    final IconData primaryIcon;
    final VoidCallback primaryAction;

    if (hasPending) {
      primaryTitle = 'Resolve pending payment';
      primarySubtitle = '$_pendingPayments order${_pendingPayments == 1 ? '' : 's'} waiting — open your order list to retry.';
      primaryIcon = Icons.account_balance_wallet_rounded;
      primaryAction = () => setState(() {
        _currentArea = RestaurantArea.commerce;
        _commerceSection = CommerceSection.orders;
      });
    } else if (hasCartItems) {
      primaryTitle = 'Checkout your cart';
      primarySubtitle = '${_cartItems.length} item${_cartItems.length == 1 ? '' : 's'} ready — estimated total \$${_cartTotal.toStringAsFixed(2)}.';
      primaryIcon = Icons.shopping_cart_checkout_rounded;
      primaryAction = () => setState(() {
        _currentArea = RestaurantArea.commerce;
        _commerceSection = CommerceSection.cart;
      });
    } else {
      primaryTitle = 'Browse live catalog';
      primarySubtitle = '${_products.length} in-stock product${_products.length == 1 ? '' : 's'} ready to order.';
      primaryIcon = Icons.storefront_rounded;
      primaryAction = () => _openProductsTab();
    }

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      child: ListView(
        key: const ValueKey('restaurant-dashboard'),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: AppTheme.heroGradient(context),
              borderRadius: BorderRadius.circular(28),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: isDark ? 0.24 : 0.08),
                  blurRadius: 28,
                  offset: const Offset(0, 18),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Workspace snapshot',
                  style: TextStyle(color: Color(0xFFFFD5C8), fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                Text(
                  _nextDeliveryDate == null
                      ? 'No scheduled delivery yet'
                      : 'Next delivery on $_nextDeliveryDate',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 26,
                    fontWeight: FontWeight.w800,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  '\$${_monthlySpend.toStringAsFixed(2)} monthly spend — $_openOrders open orders — $_activeSubscriptions active subscriptions.',
                  style: const TextStyle(color: Color(0xFFFFEAE4), height: 1.45),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _PrimaryActionCard(
            title: primaryTitle,
            subtitle: primarySubtitle,
            icon: primaryIcon,
            onTap: primaryAction,
            urgent: hasPending,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _QuickPill(
                  icon: Icons.repeat_rounded,
                  label: 'New plan',
                  onTap: () {
                    _openProductsTab();
                    _showSnack('Select a product to create a recurring supply plan.');
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _QuickPill(
                  icon: Icons.receipt_long_rounded,
                  label: 'Invoices',
                  onTap: () => setState(() {
                    _currentArea = RestaurantArea.planning;
                    _planningSection = PlanningSection.invoices;
                  }),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _QuickPill(
                  icon: Icons.grid_view_rounded,
                  label: 'Catalog',
                  onTap: () => _openProductsTab(),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: 110,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                _StatPill(label: 'Open orders', value: '$_openOrders', icon: Icons.inventory_2_outlined),
                const SizedBox(width: 10),
                _StatPill(label: 'Monthly spend', value: '\$${_monthlySpend.toStringAsFixed(0)}', icon: Icons.trending_up_rounded),
                const SizedBox(width: 10),
                _StatPill(label: 'Active plans', value: '$_activeSubscriptions', icon: Icons.repeat_rounded),
                const SizedBox(width: 10),
                _StatPill(label: 'Pending pay', value: '$_pendingPayments', icon: Icons.hourglass_top_rounded),
              ],
            ),
          ),
          const SizedBox(height: 20),
          const _SectionHeading(
            title: 'Recent orders',
            subtitle: 'Monitor order progress and reuse past baskets when needed.',
          ),
          const SizedBox(height: 12),
          if (recentOrders.isEmpty)
            const _EmptyStatePanel(
              message: 'No orders yet. Start from Browse products to create your first order.',
            )
          else
            ...recentOrders.map(
              (order) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _OrderSummaryCard(
                  order: order,
                  statusColor: _statusColor(order['status']?.toString()),
                  onPrimaryAction: () {
                    if (order['status'] == 'PENDING') {
                      _retryPayment(order);
                    } else {
                      _reorderOrder(order);
                    }
                  },
                  primaryLabel: order['status'] == 'PENDING' ? 'Retry payment' : 'Repeat order',
                ),
              ),
            ),
          const SizedBox(height: 20),
          const _SectionHeading(
            title: 'Subscription health',
            subtitle: 'Keep recurring plans current and make sure upcoming deliveries stay on schedule.',
          ),
          const SizedBox(height: 12),
          if (activePlans.isEmpty)
            const _EmptyStatePanel(
              message: 'No active plans yet. Create a recurring subscription from the catalog.',
            )
          else
            ...activePlans.map(
              (subscription) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _SubscriptionSummaryCard(
                  subscription: subscription,
                  statusColor: _statusColor(subscription['isPaused'] == true ? 'FAILED' : 'SUCCESS'),
                  onToggle: () => _toggleSubscription(subscription),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildCommerceView(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _loadDashboard,
      child: ListView(
        key: const ValueKey('restaurant-commerce'),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          const _SectionHeading(
            title: 'Commerce',
            subtitle: 'Manage orders and cart activity with fewer steps and clearer status tracking.',
          ),
          const SizedBox(height: 12),
          _SegmentedControl<CommerceSection>(
            value: _commerceSection,
            options: const {
              CommerceSection.products: 'Products',
              CommerceSection.orders: 'Orders',
              CommerceSection.cart: 'Cart',
            },
            onChanged: (value) => setState(() => _commerceSection = value),
          ),
          const SizedBox(height: 16),
          if (_commerceSection == CommerceSection.products)
            _buildProductsPanel(context)
          else if (_commerceSection == CommerceSection.orders)
            _buildOrdersPanel(context)
          else
            _buildCartPanel(context),
        ],
      ),
    );
  }

  Widget _buildPlanningView(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _loadDashboard,
      child: ListView(
        key: const ValueKey('restaurant-planning'),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          const _SectionHeading(
            title: 'Planning',
            subtitle: 'Work across subscriptions and invoices without losing context.',
          ),
          const SizedBox(height: 12),
          _SegmentedControl<PlanningSection>(
            value: _planningSection,
            options: const {
              PlanningSection.subscriptions: 'Subscriptions',
              PlanningSection.invoices: 'Invoices',
            },
            onChanged: (value) => setState(() => _planningSection = value),
          ),
          const SizedBox(height: 16),
          if (_planningSection == PlanningSection.subscriptions)
            _buildSubscriptionsPanel(context)
          else
            _buildInvoicesPanel(context),
        ],
      ),
    );
  }

  Widget _buildAccountView(BuildContext context) {
    final restaurantProfile = _profile?['profile'] as Map<String, dynamic>?;
    final themeController = ThemeControllerScope.of(context);
    final isDark = AppTheme.isDark(context);

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      child: ListView(
        key: const ValueKey('restaurant-account'),
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        children: [
          const _SectionHeading(
            title: 'Account',
            subtitle: 'Restaurant identity, display settings, and account actions.',
          ),
          const SizedBox(height: 12),
          _SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  restaurantProfile?['businessName']?.toString() ?? 'Restaurant account',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontSize: 24),
                ),
                const SizedBox(height: 8),
                Text('Email: ${_profile?['email'] ?? 'Not provided'}', style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 4),
                Text('Phone: ${_phoneNumber.isEmpty ? 'Not provided' : _phoneNumber}', style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 4),
                Text('Address: ${restaurantProfile?['address'] ?? 'Mogadishu'}', style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: _MiniStat(
                        label: 'Invoices',
                        value: '${_invoices.length}',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _MiniStat(
                        label: 'Monthly spend',
                        value: '\$${_monthlySpend.toStringAsFixed(0)}',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          _EvcPhoneCard(
            currentPhone: _evcPaymentPhone,
            onSave: (phone) => setState(() => _evcPaymentPhone = phone),
          ),
          const SizedBox(height: 12),
          _SurfaceCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Appearance', style: Theme.of(context).textTheme.titleLarge),
                      const SizedBox(height: 6),
                      Text(
                        isDark ? 'Dark mode is active' : 'Light mode is active',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                ),
                ThemeModeToggle(
                  isDark: isDark,
                  onToggle: themeController.toggleTheme,
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          _SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Support tools', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.tonalIcon(
                        onPressed: () => _copyText(_phoneNumber, 'Phone number'),
                        icon: const Icon(Icons.copy_rounded),
                        label: const Text('Copy phone'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton.tonalIcon(
                        onPressed: () => _copyText(_profile?['email']?.toString() ?? '', 'Email'),
                        icon: const Icon(Icons.alternate_email_rounded),
                        label: const Text('Copy email'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.tonalIcon(
            onPressed: _handleLogout,
            style: FilledButton.styleFrom(
              backgroundColor: isDark ? const Color(0xFF203347) : const Color(0xFFFFF0EB),
              foregroundColor: AppTheme.errorColor,
              padding: const EdgeInsets.symmetric(vertical: 18),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            ),
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Logout'),
          ),
        ],
      ),
    );
  }

  Widget _buildOrdersPanel(BuildContext context) {
    if (_orders.isEmpty) {
      return _EmptyStatePanel(
        message: 'No orders yet. Open Products to create your first order from the live catalog.',
        actionLabel: 'Open products',
        onAction: () => _openProductsTab(),
      );
    }

    return Column(
      children: _orders
          .map(
            (order) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _OrderSummaryCard(
                order: order,
                statusColor: _statusColor(order['status']?.toString()),
                onPrimaryAction: () {
                  if (order['status'] == 'PENDING') {
                    _retryPayment(order);
                  } else {
                    _reorderOrder(order);
                  }
                },
                primaryLabel: order['status'] == 'PENDING' ? 'Retry payment' : 'Repeat order',
              ),
            ),
          )
          .toList(),
    );
  }

  Widget _buildProductsPanel(BuildContext context) {
    final filteredProducts = _filteredProducts;

    return Column(
      children: [
        _SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Live product catalog', style: Theme.of(context).textTheme.titleLarge),
                        const SizedBox(height: 8),
                        Text(
                          'Browse in-stock produce, filter by category, and go straight into cart, one-time orders, or recurring plans.',
                          style: Theme.of(context).textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  _MiniStat(
                    label: 'Live items',
                    value: '${filteredProducts.length}',
                  ),
                ],
              ),
              const SizedBox(height: 16),
              TextField(
                onChanged: (value) => setState(() => _productQuery = value),
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search_rounded),
                  hintText: 'Search products, categories, or suppliers',
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                height: 38,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _productCategories.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final category = _productCategories[index];
                    return ChoiceChip(
                      label: Text(category),
                      selected: category == _selectedProductCategory,
                      onSelected: (_) => setState(() => _selectedProductCategory = category),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (filteredProducts.isEmpty)
          _EmptyStatePanel(
            message: _products.isEmpty
                ? 'No products are available right now. Check back after suppliers publish inventory.'
                : 'No products match the current search and category filters.',
            actionLabel: _productQuery.isNotEmpty || _selectedProductCategory != 'All' ? 'Clear filters' : null,
            onAction: _productQuery.isNotEmpty || _selectedProductCategory != 'All'
                ? () => setState(() {
                    _productQuery = '';
                    _selectedProductCategory = 'All';
                  })
                : null,
          )
        else
          ...filteredProducts.map(
            (product) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _CatalogSheetCard(
                product: product,
                onAddToCart: () => _addToCart(product),
                onOrderNow: () => _openQuickOrderFlow(product),
                onSubscribe: () => _openSubscriptionComposer(product),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildCartPanel(BuildContext context) {
    return Column(
      children: [
        _SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Cart summary', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              Text(
                '${_cartItems.length} items ready with an estimated total of \$${_cartTotal.toStringAsFixed(2)}.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_cartItems.isEmpty)
          _EmptyStatePanel(
            message: 'Your cart is empty. Add items from Products to build an order.',
            actionLabel: 'Browse products',
            onAction: () => _openProductsTab(),
          )
        else ...[
          ..._cartItems.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _CartSummaryCard(
                item: item,
                onDecrease: () => _updateCartItemQuantity(item, ((item['quantity'] as num?)?.toInt() ?? 1) - 1),
                onIncrease: () => _updateCartItemQuantity(item, ((item['quantity'] as num?)?.toInt() ?? 0) + 1),
                onRemove: () => _updateCartItemQuantity(item, 0),
              ),
            ),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: _clearCart,
                  icon: const Icon(Icons.delete_outline_rounded),
                  label: const Text('Clear cart'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: () => _openCheckoutSheet(
                    title: 'Checkout cart',
                    seedItems: _cartItems
                        .map(
                          (item) => {
                            'productId': item['productId'],
                            'quantity': item['quantity'],
                            'label': item['product']?['name'] ?? 'Product',
                          },
                        )
                        .toList(),
                    clearCartAfter: true,
                  ),
                  icon: const Icon(Icons.shopping_cart_checkout_rounded),
                  label: const Text('Checkout'),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildSubscriptionsPanel(BuildContext context) {
    return Column(
      children: [
        _SurfaceCard(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Recurring supply plans', style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text(
                      'Manage repeating produce deliveries and keep kitchen stock predictable.',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
              FilledButton.tonalIcon(
                onPressed: () {
                  _openProductsTab();
                  _showSnack('Select a product below to create a new recurring plan.');
                },
                icon: const Icon(Icons.add_rounded),
                label: const Text('New plan'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_subscriptions.isEmpty)
          _EmptyStatePanel(
            message: 'No subscriptions yet. Use the Products tab to turn any item into a recurring plan.',
            actionLabel: 'Go to products',
            onAction: () => _openProductsTab(),
          )
        else
          ..._subscriptions.map(
            (subscription) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _SubscriptionSummaryCard(
                subscription: subscription,
                statusColor: _statusColor(subscription['isPaused'] == true ? 'FAILED' : 'SUCCESS'),
                onToggle: () => _toggleSubscription(subscription),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildInvoicesPanel(BuildContext context) {
    return Column(
      children: [
        _SurfaceCard(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Invoice library', style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 8),
                    Text(
                      '\$${_monthlySpend.toStringAsFixed(2)} recorded this month across all settled orders.',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
              _MiniStat(
                label: 'Invoices',
                value: '${_invoices.length}',
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_invoices.isEmpty)
          const _EmptyStatePanel(
            message: 'Invoices will appear here after successful payment settlement.',
          )
        else
          ..._invoices.map(
            (invoice) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _InvoiceCard(
                invoice: invoice,
                onCopy: () => _copyText(invoice['invoiceNumber']?.toString() ?? '', 'Invoice number'),
              ),
            ),
          ),
      ],
    );
  }
}

class _TopIconButton extends StatelessWidget {
  const _TopIconButton({
    required this.icon,
    required this.onTap,
    this.iconColor,
  });

  final IconData icon;
  final VoidCallback onTap;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Ink(
        width: 42,
        height: 42,
        decoration: BoxDecoration(
          color: AppTheme.shellCardColor(context),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.dividerColor(context)),
        ),
        child: Icon(icon, color: iconColor ?? AppTheme.shellTextColor(context), size: 20),
      ),
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading({required this.title, required this.subtitle});

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 4),
        Text(subtitle, style: Theme.of(context).textTheme.bodyMedium),
      ],
    );
  }
}

class _SurfaceCard extends StatelessWidget {
  const _SurfaceCard({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.shellCardColor(context),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppTheme.dividerColor(context)),
        boxShadow: AppTheme.softShadow(context),
      ),
      child: child,
    );
  }
}

class _PrimaryActionCard extends StatelessWidget {
  const _PrimaryActionCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.onTap,
    this.urgent = false,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final VoidCallback onTap;
  final bool urgent;

  @override
  Widget build(BuildContext context) {
    final isDark = AppTheme.isDark(context);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: Ink(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: urgent
              ? (isDark ? const Color(0xFF2A1205) : const Color(0xFFFFF0EB))
              : AppTheme.shellCardColor(context),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: urgent
                ? AppTheme.primaryColor.withValues(alpha: 0.4)
                : AppTheme.dividerColor(context),
          ),
          boxShadow: AppTheme.softShadow(context),
        ),
        child: Row(
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: urgent
                    ? AppTheme.primaryColor.withValues(alpha: 0.14)
                    : AppTheme.softFillColor(context),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(icon, color: AppTheme.primaryColor, size: 26),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 13),
                  ),
                ],
              ),
            ),
            Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppTheme.mutedTextColor(context)),
          ],
        ),
      ),
    );
  }
}

class _QuickPill extends StatelessWidget {
  const _QuickPill({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Ink(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: BoxDecoration(
          color: AppTheme.softFillColor(context),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: AppTheme.primaryColor, size: 22),
            const SizedBox(height: 6),
            Text(
              label,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatPill extends StatelessWidget {
  const _StatPill({
    required this.label,
    required this.value,
    required this.icon,
  });

  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 130,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.shellCardColor(context),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppTheme.dividerColor(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: AppTheme.primaryColor, size: 18),
          const SizedBox(height: 10),
          Text(value, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontSize: 20)),
          const SizedBox(height: 2),
          Text(label, style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 11)),
        ],
      ),
    );
  }
}

class _SegmentedControl<T> extends StatelessWidget {
  const _SegmentedControl({
    required this.value,
    required this.options,
    required this.onChanged,
  });

  final T value;
  final Map<T, String> options;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: options.entries.map((entry) {
          final selected = entry.key == value;
          return Expanded(
            child: GestureDetector(
              onTap: () => onChanged(entry.key),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                padding: const EdgeInsets.symmetric(vertical: 12),
                decoration: BoxDecoration(
                  color: selected ? AppTheme.shellCardColor(context) : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: selected ? AppTheme.softShadow(context) : [],
                ),
                child: Text(
                  entry.value,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontSize: 14,
                        color: selected ? AppTheme.shellTextColor(context) : AppTheme.mutedTextColor(context),
                      ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _OrderSummaryCard extends StatelessWidget {
  const _OrderSummaryCard({
    required this.order,
    required this.statusColor,
    required this.primaryLabel,
    required this.onPrimaryAction,
  });

  final Map<String, dynamic> order;
  final Color statusColor;
  final String primaryLabel;
  final VoidCallback onPrimaryAction;

  @override
  Widget build(BuildContext context) {
    final items = List<Map<String, dynamic>>.from(order['items'] as List? ?? []);
    final deliveryStatus = order['delivery']?['status']?.toString();

    return _SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order['referenceCode']?.toString() ?? 'Order',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              _StatusBadge(
                label: (order['status']?.toString() ?? 'UNKNOWN').replaceAll('_', ' '),
                color: statusColor,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Created ${order['createdAt']?.toString().split('T').first ?? ''}',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 6),
          Text(
            '${items.length} product lines - \$${((order['totalAmount'] as num?)?.toDouble() ?? 0).toStringAsFixed(2)}',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          if (deliveryStatus != null) ...[
            const SizedBox(height: 6),
            Text(
              'Delivery ${deliveryStatus.replaceAll('_', ' ').toLowerCase()}',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: onPrimaryAction,
              icon: Icon(primaryLabel == 'Retry payment' ? Icons.account_balance_wallet_outlined : Icons.replay_rounded),
              label: Text(primaryLabel),
            ),
          ),
        ],
      ),
    );
  }
}

class _SubscriptionSummaryCard extends StatelessWidget {
  const _SubscriptionSummaryCard({
    required this.subscription,
    required this.statusColor,
    required this.onToggle,
  });

  final Map<String, dynamic> subscription;
  final Color statusColor;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final items = List<Map<String, dynamic>>.from(subscription['items'] as List? ?? []);
    return _SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  (subscription['frequency']?.toString() ?? 'Subscription').replaceAll('_', ' '),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              _StatusBadge(
                label: subscription['isPaused'] == true ? 'Paused' : 'Active',
                color: statusColor,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Next run ${subscription['nextRun']?.toString().split('T').first ?? 'Not scheduled'}',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 10),
          ...items.take(3).map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text(
                '${item['product']?['name'] ?? 'Product'} - ${item['quantity']} ${item['product']?['unit'] ?? ''}',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppTheme.shellTextColor(context)),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Align(
            alignment: Alignment.centerRight,
            child: FilledButton.tonalIcon(
              onPressed: onToggle,
              icon: Icon(subscription['isPaused'] == true ? Icons.play_arrow_rounded : Icons.pause_rounded),
              label: Text(subscription['isPaused'] == true ? 'Resume plan' : 'Pause plan'),
            ),
          ),
        ],
      ),
    );
  }
}

class _CartSummaryCard extends StatelessWidget {
  const _CartSummaryCard({
    required this.item,
    required this.onDecrease,
    required this.onIncrease,
    required this.onRemove,
  });

  final Map<String, dynamic> item;
  final VoidCallback onDecrease;
  final VoidCallback onIncrease;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final product = item['product'] as Map<String, dynamic>? ?? <String, dynamic>{};
    final quantity = (item['quantity'] as num?)?.toInt() ?? 0;
    final price = (product['price'] as num?)?.toDouble() ?? 0;

    return _SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  product['name']?.toString() ?? 'Product',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              Text(
                '\$${(price * quantity).toStringAsFixed(2)}',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      color: AppTheme.primaryColor,
                    ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            '${product['category']?['name'] ?? 'Produce'} - \$${price.toStringAsFixed(2)} / ${product['unit'] ?? 'unit'}',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              _StepperButton(icon: Icons.remove_rounded, onTap: onDecrease),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(
                  '$quantity',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              _StepperButton(icon: Icons.add_rounded, onTap: onIncrease),
              const Spacer(),
              TextButton.icon(
                onPressed: onRemove,
                icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.errorColor),
                label: const Text('Remove', style: TextStyle(color: AppTheme.errorColor)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _InvoiceCard extends StatelessWidget {
  const _InvoiceCard({
    required this.invoice,
    required this.onCopy,
  });

  final Map<String, dynamic> invoice;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) {
    return _SurfaceCard(
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppTheme.softFillColor(context),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(Icons.receipt_long_outlined, color: AppTheme.primaryColor),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  invoice['invoiceNumber']?.toString() ?? 'Invoice',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text(
                  'Issued ${invoice['issuedAt']?.toString().split('T').first ?? ''}',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                const SizedBox(height: 4),
                Text(
                  'Order ${invoice['payment']?['order']?['referenceCode'] ?? ''}',
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ],
            ),
          ),
          FilledButton.tonalIcon(
            onPressed: onCopy,
            icon: const Icon(Icons.copy_rounded, size: 16),
            label: const Text('Copy'),
          ),
        ],
      ),
    );
  }
}

class _CatalogSheetCard extends StatelessWidget {
  const _CatalogSheetCard({
    required this.product,
    required this.onAddToCart,
    required this.onOrderNow,
    required this.onSubscribe,
  });

  final Map<String, dynamic> product;
  final VoidCallback onAddToCart;
  final VoidCallback onOrderNow;
  final VoidCallback onSubscribe;

  @override
  Widget build(BuildContext context) {
    final stock = (product['stock'] as num?)?.toInt() ?? 0;
    final reserved = (product['reservedStock'] as num?)?.toInt() ?? 0;
    final available = stock - reserved;
    return _SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product['name']?.toString() ?? 'Product',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${product['category']?['name'] ?? 'Produce'} - ${product['supplier']?['businessName'] ?? 'Supplier'}',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
              Text(
                '\$${((product['price'] as num?)?.toDouble() ?? 0).toStringAsFixed(2)}',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(color: AppTheme.primaryColor),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _MiniTag(label: '$available ${product['unit'] ?? ''} available'),
              _MiniTag(label: '$reserved reserved'),
              _MiniTag(label: 'MOQ ${product['moq'] ?? 1}'),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: onAddToCart,
                  icon: const Icon(Icons.add_shopping_cart_rounded),
                  label: const Text('Cart'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: onOrderNow,
                  icon: const Icon(Icons.flash_on_rounded),
                  label: const Text('Order'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: onSubscribe,
              icon: const Icon(Icons.repeat_rounded),
              label: const Text('Create subscription'),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({
    required this.label,
    required this.value,
  });

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12)),
          const SizedBox(height: 4),
          Text(value, style: Theme.of(context).textTheme.titleLarge),
        ],
      ),
    );
  }
}

class _StepperButton extends StatelessWidget {
  const _StepperButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Ink(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: AppTheme.softFillColor(context),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Icon(icon, size: 18, color: AppTheme.primaryColor),
      ),
    );
  }
}

class _MiniTag extends StatelessWidget {
  const _MiniTag({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: AppTheme.shellTextColor(context),
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
      ),
    );
  }
}

class _EmptyStatePanel extends StatelessWidget {
  const _EmptyStatePanel({
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.softFillColor(context),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppTheme.dividerColor(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            message,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 14),
            FilledButton.tonal(
              onPressed: onAction,
              child: Text(actionLabel!),
            ),
          ],
        ],
      ),
    );
  }
}

class _BottomSheetShell extends StatelessWidget {
  const _BottomSheetShell({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 16,
        bottom: MediaQuery.of(context).viewInsets.bottom + 16,
      ),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppTheme.shellCardColor(context),
          borderRadius: BorderRadius.circular(28),
          border: Border.all(color: AppTheme.dividerColor(context)),
          boxShadow: AppTheme.softShadow(context),
        ),
        child: child,
      ),
    );
  }
}

// No TextField in the ListView — avoids viewport assertion during AnimatedSwitcher tab transitions.
// The edit dialog is spawned on tap (outside the scroll tree).
class _EvcPhoneCard extends StatelessWidget {
  const _EvcPhoneCard({required this.currentPhone, required this.onSave});

  final String currentPhone;
  final ValueChanged<String> onSave;

  Future<void> _edit(BuildContext context) async {
    final ctrl = TextEditingController(text: currentPhone);
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: const Text('EVC Plus payment number'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.phone,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Hormuud wallet number',
            prefixIcon: Icon(Icons.phone_outlined),
            helperText: 'Pre-filled as sender in every payment',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (saved != null && saved.isNotEmpty) onSave(saved);
  }

  @override
  Widget build(BuildContext context) {
    final hasPhone = currentPhone.isNotEmpty;
    return InkWell(
      onTap: () => _edit(context),
      borderRadius: BorderRadius.circular(24),
      child: Ink(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppTheme.shellCardColor(context),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: AppTheme.dividerColor(context)),
          boxShadow: AppTheme.softShadow(context),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: AppTheme.primaryColor.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.account_balance_wallet_outlined,
                  size: 20, color: AppTheme.primaryColor),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('EVC Plus payment number',
                      style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 3),
                  Text(
                    hasPhone ? currentPhone : 'Tap to set your Hormuud number',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          fontFamily: hasPhone ? 'monospace' : null,
                          fontWeight: hasPhone ? FontWeight.w700 : null,
                          color: hasPhone
                              ? AppTheme.shellTextColor(context)
                              : AppTheme.mutedTextColor(context),
                        ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.edit_outlined,
              size: 18,
              color: AppTheme.mutedTextColor(context),
            ),
          ],
        ),
      ),
    );
  }
}

class _RadioDot extends StatelessWidget {
  const _RadioDot({required this.selected});

  final bool selected;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 20,
      height: 20,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: selected ? AppTheme.primaryColor : AppTheme.mutedTextColor(context),
          width: selected ? 2 : 1.5,
        ),
      ),
      child: selected
          ? Center(
              child: Container(
                width: 10,
                height: 10,
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppTheme.primaryColor,
                ),
              ),
            )
          : null,
    );
  }
}
