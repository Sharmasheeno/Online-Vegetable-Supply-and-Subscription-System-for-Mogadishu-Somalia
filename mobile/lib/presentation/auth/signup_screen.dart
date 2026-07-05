import 'package:flutter/material.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/theme_mode_toggle.dart';
import '../restaurant/restaurant_dashboard.dart';
import '../screens/delivery_home_screen.dart';
import 'login_screen.dart';

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final ApiClient _apiClient = ApiClient();
  final TextEditingController _businessNameController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _vehicleTypeController = TextEditingController(text: 'Motorcycle');
  final TextEditingController _licensePlateController = TextEditingController();

  bool _isLoading = false;
  String _selectedRole = 'RESTAURANT';
  String? _error;

  Future<void> _handleSignup() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final payload = <String, dynamic>{
        'businessName': _businessNameController.text.trim(),
        'phone': _phoneController.text.trim(),
        'email': _emailController.text.trim(),
        'password': _passwordController.text,
        'role': _selectedRole,
      };

      if (_selectedRole == 'DELIVERY_AGENT') {
        payload['vehicleType'] = _vehicleTypeController.text.trim();
        payload['licensePlate'] = _licensePlateController.text.trim();
      }

      final data = await _apiClient.post('/auth/register', payload) as Map<String, dynamic>;
      final role = data['user']?['role']?.toString() ?? '';

      if (!mounted) return;

      if (role == 'DELIVERY_AGENT') {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const DeliveryHomeScreen()));
      } else {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const RestaurantDashboard()));
      }
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } catch (_) {
      setState(() => _error = 'Unable to reach the FreshSupply server.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDelivery = _selectedRole == 'DELIVERY_AGENT';
    final themeController = ThemeControllerScope.of(context);
    final isDark = AppTheme.isDark(context);

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(gradient: AppTheme.pageGradient(context)),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        ThemeModeToggle(
                          isDark: isDark,
                          onToggle: themeController.toggleTheme,
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        gradient: AppTheme.heroGradient(context),
                        borderRadius: BorderRadius.circular(30),
                      ),
                      child: const Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Create a mobile workspace',
                            style: TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800),
                          ),
                          SizedBox(height: 8),
                          Text(
                            'Restaurants manage subscriptions and daily buying while delivery agents handle route execution from the field.',
                            style: TextStyle(color: Color(0xFFD8E3DB), height: 1.5),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Set up your account',
                              style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: AppTheme.shellTextColor(context)),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Choose the role first so the form adapts to restaurant or route-team setup.',
                              style: TextStyle(color: AppTheme.mutedTextColor(context), height: 1.5),
                            ),
                            if (_error != null) ...[
                              const SizedBox(height: 16),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(14),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFF0EB),
                                  borderRadius: BorderRadius.circular(18),
                                ),
                                child: Text(
                                  _error!,
                                  style: const TextStyle(color: AppTheme.errorColor, fontWeight: FontWeight.w600),
                                ),
                              ),
                            ],
                            const SizedBox(height: 20),
                            Text('Account type', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.shellTextColor(context))),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 12,
                              runSpacing: 12,
                              children: [
                                _buildRoleChip(context, 'RESTAURANT', 'Restaurant'),
                                _buildRoleChip(context, 'DELIVERY_AGENT', 'Delivery agent'),
                              ],
                            ),
                            const SizedBox(height: 20),
                            _buildField(context, 'Business or team name', _businessNameController, 'Halal Grill House or City Route Team'),
                            const SizedBox(height: 16),
                            _buildField(context, 'Phone number', _phoneController, '0610000003'),
                            const SizedBox(height: 16),
                            _buildField(context, 'Email', _emailController, 'name@company.com'),
                            const SizedBox(height: 16),
                            _buildField(context, 'Password', _passwordController, 'At least 6 characters', isPassword: true),
                            if (isDelivery) ...[
                              const SizedBox(height: 16),
                              _buildField(context, 'Vehicle type', _vehicleTypeController, 'Motorcycle'),
                              const SizedBox(height: 16),
                              _buildField(context, 'License plate', _licensePlateController, 'MOG-4921'),
                            ],
                            const SizedBox(height: 24),
                            SizedBox(
                              width: double.infinity,
                              child: ElevatedButton(
                                onPressed: _isLoading ? null : _handleSignup,
                                child: _isLoading
                                    ? const SizedBox(
                                        width: 20,
                                        height: 20,
                                        child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                      )
                                    : const Text('Create account'),
                              ),
                            ),
                            const SizedBox(height: 16),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text('Already have an account?', style: TextStyle(color: AppTheme.mutedTextColor(context))),
                                TextButton(
                                  onPressed: () {
                                    Navigator.pushReplacement(
                                      context,
                                      MaterialPageRoute(builder: (_) => const LoginScreen()),
                                    );
                                  },
                                  child: const Text('Sign in'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildRoleChip(BuildContext context, String role, String label) {
    final isSelected = _selectedRole == role;

    return InkWell(
      onTap: () => setState(() => _selectedRole = role),
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.secondaryColor : AppTheme.shellCardColor(context),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: isSelected ? AppTheme.secondaryColor : AppTheme.dividerColor(context)),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : AppTheme.shellTextColor(context),
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }

  Widget _buildField(
    BuildContext context,
    String label,
    TextEditingController controller,
    String hint, {
    bool isPassword = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.shellTextColor(context))),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          obscureText: isPassword,
          decoration: InputDecoration(hintText: hint),
        ),
      ],
    );
  }
}
