import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class ApiClient {
  ApiClient({String? baseUrl}) : baseUrl = baseUrl ?? _resolveBaseUrl();

  final String baseUrl;
  static String? _token;
  static String get defaultBaseUrl => _resolveBaseUrl();
  static String? get token => _token;

  static String _resolveBaseUrl() {
    if (kIsWeb) {
      return 'http://localhost:3001/api/v1';
    }

    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return 'http://10.0.2.2:3001/api/v1';
      default:
        return 'http://127.0.0.1:3001/api/v1';
    }
  }

  void setToken(String token) {
    _token = token;
  }

  void clearToken() {
    _token = null;
  }

  static String? getRealtimeStreamUrl() {
    final token = _token;
    if (token == null || token.isEmpty) {
      return null;
    }

    return '$defaultBaseUrl/realtime/stream?token=${Uri.encodeComponent(token)}';
  }

  Map<String, String> get _headers {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (_token != null && _token!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $_token';
    }
    return headers;
  }

  Future<dynamic> get(String endpoint) async {
    final response = await http.get(Uri.parse('$baseUrl$endpoint'), headers: _headers);
    return _handleResponse(response);
  }

  Future<dynamic> post(String endpoint, Map<String, dynamic> body) async {
    final response = await http.post(
      Uri.parse('$baseUrl$endpoint'),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _handleResponse(response);
  }

  Future<dynamic> put(String endpoint, Map<String, dynamic> body) async {
    final response = await http.put(
      Uri.parse('$baseUrl$endpoint'),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _handleResponse(response);
  }

  Future<dynamic> delete(String endpoint) async {
    final response = await http.delete(Uri.parse('$baseUrl$endpoint'), headers: _headers);
    return _handleResponse(response);
  }

  dynamic _handleResponse(http.Response response) {
    final dynamic data = response.body.isNotEmpty ? jsonDecode(response.body) : <String, dynamic>{};

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    final dynamic rawError = data is Map<String, dynamic> ? data['error'] : null;
    final String message;
    if (rawError is Map<String, dynamic>) {
      message = rawError['message']?.toString() ?? 'An unknown error occurred.';
    } else if (rawError != null) {
      message = rawError.toString();
    } else {
      message = 'An unknown error occurred.';
    }

    throw ApiException(message: message, statusCode: response.statusCode);
  }
}

class ApiException implements Exception {
  ApiException({required this.message, required this.statusCode});

  final String message;
  final int statusCode;

  @override
  String toString() => 'API Error ($statusCode): $message';
}
