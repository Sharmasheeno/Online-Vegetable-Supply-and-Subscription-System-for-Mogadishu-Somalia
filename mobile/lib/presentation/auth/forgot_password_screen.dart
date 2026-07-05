import 'package:flutter/material.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/theme_mode_toggle.dart';
import 'login_screen.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final ApiClient _apiClient = ApiClient();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _codeController = TextEditingController();
  final TextEditingController _newPasswordController = TextEditingController();

  int _step = 1;
  bool _isLoading = false;
  String? _message;
  String? _error;
  String? _previewCode;

  Future<void> _handleRequestCode() async {
    setState(() {
      _isLoading = true;
      _message = null;
      _error = null;
    });

    try {
      final data = await _apiClient.post('/auth/forgot-password', {
        'email': _emailController.text.trim(),
      }) as Map<String, dynamic>;

      setState(() {
        _step = 2;
        _message = data['message']?.toString();
        _previewCode = data['previewCode']?.toString();
      });
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } catch (_) {
      setState(() => _error = 'Unable to contact the FreshSupply server.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _handleReset() async {
    setState(() {
      _isLoading = true;
      _message = null;
      _error = null;
    });

    try {
      final data = await _apiClient.post('/auth/reset-password', {
        'email': _emailController.text.trim(),
        'code': _codeController.text.trim(),
        'newPassword': _newPasswordController.text,
      }) as Map<String, dynamic>;

      setState(() => _message = data['message']?.toString() ?? 'Password reset successful.');

      if (!mounted) return;
      await Future<void>.delayed(const Duration(milliseconds: 900));
      if (!mounted) return;
      Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } catch (_) {
      setState(() => _error = 'Unable to reset the password right now.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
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
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        IconButton(
                          onPressed: () => Navigator.pop(context),
                          icon: Icon(Icons.arrow_back_rounded, color: AppTheme.shellTextColor(context)),
                        ),
                        const Spacer(),
                        ThemeModeToggle(
                          isDark: isDark,
                          onToggle: themeController.toggleTheme,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        gradient: AppTheme.heroGradient(context),
                        borderRadius: BorderRadius.circular(30),
                      ),
                      child: Text(
                        _step == 1 ? 'Reset access quickly' : 'Verify your recovery code',
                        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Colors.white),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _step == 1 ? 'Reset your password' : 'Enter verification code',
                              style: TextStyle(
                                fontSize: 28,
                                fontWeight: FontWeight.w800,
                                color: AppTheme.shellTextColor(context),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              _step == 1
                                  ? 'Request a 6-digit recovery code for your FreshSupply account.'
                                  : 'Check your inbox or use the preview code below for local testing.',
                              style: TextStyle(color: AppTheme.mutedTextColor(context), height: 1.5),
                            ),
                            if (_message != null) ...[
                              const SizedBox(height: 16),
                              _buildMessage(_message!, AppTheme.successColor, const Color(0xFFEAF7EE)),
                            ],
                            if (_error != null) ...[
                              const SizedBox(height: 16),
                              _buildMessage(_error!, AppTheme.errorColor, const Color(0xFFFFF0EB)),
                            ],
                            if (_previewCode != null && _previewCode!.isNotEmpty) ...[
                              const SizedBox(height: 16),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: AppTheme.softFillColor(context),
                                  borderRadius: BorderRadius.circular(18),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Local preview code',
                                      style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.shellTextColor(context)),
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      _previewCode!,
                                      style: const TextStyle(
                                        fontSize: 26,
                                        letterSpacing: 6,
                                        fontWeight: FontWeight.w800,
                                        color: AppTheme.primaryColor,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            const SizedBox(height: 20),
                            if (_step == 1) ...[
                              _buildField(context, 'Email', _emailController, 'supplier@company.com'),
                              const SizedBox(height: 24),
                              SizedBox(
                                width: double.infinity,
                                child: ElevatedButton(
                                  onPressed: _isLoading ? null : _handleRequestCode,
                                  child: _isLoading
                                      ? const SizedBox(
                                          width: 20,
                                          height: 20,
                                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                        )
                                      : const Text('Send reset code'),
                                ),
                              ),
                            ] else ...[
                              _buildField(context, 'Code', _codeController, '123456', isCentered: true),
                              const SizedBox(height: 16),
                              _buildField(context, 'New password', _newPasswordController, 'At least 6 characters', isPassword: true),
                              const SizedBox(height: 24),
                              SizedBox(
                                width: double.infinity,
                                child: ElevatedButton(
                                  onPressed: _isLoading ? null : _handleReset,
                                  child: _isLoading
                                      ? const SizedBox(
                                          width: 20,
                                          height: 20,
                                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                        )
                                      : const Text('Update password'),
                                ),
                              ),
                            ],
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

  Widget _buildField(
    BuildContext context,
    String label,
    TextEditingController controller,
    String hint, {
    bool isPassword = false,
    bool isCentered = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.shellTextColor(context))),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          obscureText: isPassword,
          textAlign: isCentered ? TextAlign.center : TextAlign.start,
          decoration: InputDecoration(hintText: hint),
        ),
      ],
    );
  }

  Widget _buildMessage(String message, Color textColor, Color backgroundColor) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Text(
        message,
        style: TextStyle(color: textColor, fontWeight: FontWeight.w600, height: 1.4),
      ),
    );
  }
}
