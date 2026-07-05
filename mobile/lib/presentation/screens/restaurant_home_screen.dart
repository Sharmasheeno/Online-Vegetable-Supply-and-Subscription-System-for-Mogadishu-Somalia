import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';

class RestaurantHomeScreen extends StatelessWidget {
  const RestaurantHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Icon(Icons.eco, color: AppTheme.primaryColor),
            const SizedBox(width: 8),
            const Text('FreshSupply'),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.shopping_cart_outlined),
            onPressed: () {},
          ),
          IconButton(
            icon: const Icon(Icons.notifications_none),
            onPressed: () {},
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Welcome back, Halal Restaurant',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: AppTheme.textPrimaryColor),
              ),
              const SizedBox(height: 4),
              const Text(
                'Here is your operational summary today.',
                style: TextStyle(fontSize: 14, color: AppTheme.textSecondaryColor),
              ),
              const SizedBox(height: 24),
              
              // Key Metrics Area
              _buildPrimaryMetricCard(
                title: 'Upcoming Delivery',
                value: 'Today, 8:00 AM',
                subtitle: '4 items (25kg total)',
                statusText: 'Dispatched (Ali)',
                icon: Icons.local_shipping_outlined,
              ),
              const SizedBox(height: 16),
              
              Row(
                children: [
                   Expanded(
                     child: _buildSecondaryMetricCard(
                       title: 'Active Subs', 
                       value: '3', 
                       action: 'Manage',
                       icon: Icons.calendar_month,
                     )
                   ),
                   const SizedBox(width: 16),
                   Expanded(
                     child: _buildSecondaryMetricCard(
                       title: 'Invoices', 
                       value: '\$142.50', 
                       action: 'Pay Now',
                       icon: Icons.receipt_long,
                     )
                   )
                ],
              ),
              const SizedBox(height: 32),
              
              // Quick Actions
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Quick Actions', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                  TextButton(onPressed: () {}, child: const Text('View Catalog')),
                ],
              ),
              const SizedBox(height: 16),

              _buildActionTile(Icons.shopping_basket_outlined, 'Place New Order', 'Browse full catalog of fresh vegetables'),
              const SizedBox(height: 12),
              _buildActionTile(Icons.autorenew, 'Create Subscription', 'Set up daily or weekly automated supply'),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPrimaryMetricCard({
    required String title,
    required String value,
    required String subtitle,
    required String statusText,
    required IconData icon,
  }) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(title, style: const TextStyle(color: AppTheme.textSecondaryColor, fontWeight: FontWeight.w500)),
                Icon(icon, color: AppTheme.primaryColor),
              ],
            ),
            const SizedBox(height: 12),
            Text(value, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: AppTheme.textPrimaryColor)),
            const SizedBox(height: 4),
            Text(subtitle, style: const TextStyle(fontSize: 13, color: AppTheme.textSecondaryColor)),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: Colors.amber.shade50,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.amber.shade200),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(width: 8, height: 8, decoration: const BoxDecoration(color: Colors.amber, shape: BoxShape.circle)),
                  const SizedBox(width: 8),
                  Text(statusText, style: TextStyle(color: Colors.amber.shade800, fontSize: 12, fontWeight: FontWeight.w600)),
                ],
              ),
            )
          ],
        ),
      ),
    );
  }

  Widget _buildSecondaryMetricCard({
    required String title,
    required String value,
    required String action,
    required IconData icon,
  }) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Icon(icon, size: 20, color: AppTheme.textSecondaryColor),
              ],
            ),
            const SizedBox(height: 12),
            Text(title, style: const TextStyle(color: AppTheme.textSecondaryColor, fontSize: 13)),
            const SizedBox(height: 4),
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppTheme.textPrimaryColor)),
            const SizedBox(height: 12),
            Text(action, style: const TextStyle(color: AppTheme.primaryColor, fontWeight: FontWeight.w600, fontSize: 13)),
          ],
        ),
      ),
    );
  }

  Widget _buildActionTile(IconData icon, String title, String subtitle) {
    return InkWell(
      onTap: () {},
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppTheme.backgroundColor,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, color: AppTheme.primaryColor),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                  const SizedBox(height: 4),
                  Text(subtitle, style: const TextStyle(color: AppTheme.textSecondaryColor, fontSize: 13)),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios, size: 16, color: AppTheme.textSecondaryColor),
          ],
        ),
      ),
    );
  }
}
