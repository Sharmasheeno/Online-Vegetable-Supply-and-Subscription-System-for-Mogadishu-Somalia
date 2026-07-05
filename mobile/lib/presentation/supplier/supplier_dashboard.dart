import 'package:flutter/material.dart';

class SupplierDashboard extends StatelessWidget {
  const SupplierDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Supplier Area')),
      body: const Center(child: Text('Supplier specific functionality mapped here')),
    );
  }
}

class AdminDashboard extends StatelessWidget {
  const AdminDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin Area')),
      body: const Center(child: Text('System admin analytics and oversight here')),
    );
  }
}
