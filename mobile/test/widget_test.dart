import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:mobile/core/theme/app_theme.dart';
import 'package:mobile/presentation/auth/login_screen.dart';

void main() {
  testWidgets('renders FreshSupply login screen', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const LoginScreen(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('FreshSupply Mobile'), findsOneWidget);
    expect(find.text('Welcome back'), findsOneWidget);
  });
}
