import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // ── Glazey Design System — Light Mode ──────────────────────────
  static const Color primaryColor     = Color(0xFFFF5722); // coral-orange
  static const Color secondaryColor   = Color(0xFF1A1A2E); // near-black
  static const Color backgroundColor  = Color(0xFFF9F8F5); // warm off-white
  static const Color cardColor        = Colors.white;
  static const Color textPrimaryColor = Color(0xFF1A1A2E); // near-black
  static const Color textSecondaryColor = Color(0xFF707080); // neutral gray
  static const Color successColor     = Color(0xFF22C55E); // green (semantic)
  static const Color warningColor     = Color(0xFFEAB308); // amber
  static const Color errorColor       = Color(0xFFEF4444); // red
  static const Color accentColor      = Color(0xFFFFF0EC); // light orange tint

  // ── Glazey Design System — Dark Mode ───────────────────────────
  static const Color darkBackgroundColor = Color(0xFF111111); // near-black
  static const Color darkCardColor       = Color(0xFF1C1C1C);
  static const Color darkPanelColor      = Color(0xFF252525);
  static const Color darkTextColor       = Color(0xFFF2F2F2);
  static const Color darkMutedColor      = Color(0xFF8C8C8C);
  static const Color darkPrimaryColor    = Color(0xFFFF7043); // lighter orange

  static bool isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  // ── Page background gradient ────────────────────────────────────
  static LinearGradient pageGradient(BuildContext context) {
    if (isDark(context)) {
      return const LinearGradient(
        begin: Alignment.topRight,
        end: Alignment.bottomLeft,
        colors: [Color(0xFF0D0D0D), Color(0xFF111111), Color(0xFF141414)],
      );
    }
    return const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [Color(0xFFF9F8F5), Color(0xFFF5F4F1), Color(0xFFF2F1EE)],
    );
  }

  // ── Hero / accent gradient — orange ────────────────────────────
  static LinearGradient heroGradient(BuildContext context) {
    if (isDark(context)) {
      return const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFF1A0800), Color(0xFF2D1205), Color(0xFF3D1A0A)],
      );
    }
    return const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [Color(0xFFB83510), Color(0xFFE85020), Color(0xFFFF8050)],
    );
  }

  static Color panelColor(BuildContext context) =>
      isDark(context) ? darkPanelColor : accentColor;
  static Color shellCardColor(BuildContext context) =>
      isDark(context) ? darkCardColor : cardColor;
  static Color shellTextColor(BuildContext context) =>
      isDark(context) ? darkTextColor : textPrimaryColor;
  static Color mutedTextColor(BuildContext context) =>
      isDark(context) ? darkMutedColor : textSecondaryColor;
  static Color dividerColor(BuildContext context) =>
      isDark(context) ? const Color(0xFF2E2E2E) : const Color(0xFFE8E5E0);
  static Color softFillColor(BuildContext context) =>
      isDark(context) ? const Color(0xFF2A1A0E) : const Color(0xFFFFF0EC);

  static List<BoxShadow> softShadow(BuildContext context) => [
        BoxShadow(
          color: isDark(context)
              ? Colors.black.withValues(alpha: 0.30)
              : const Color(0xFF1A1A2E).withValues(alpha: 0.06),
          blurRadius: 24,
          offset: const Offset(0, 12),
        ),
      ];

  // ── Light Theme ─────────────────────────────────────────────────
  static ThemeData get lightTheme {
    final base = ThemeData.light(useMaterial3: true);
    final textTheme = GoogleFonts.manropeTextTheme(base.textTheme).copyWith(
      headlineSmall: GoogleFonts.manrope(
          fontSize: 28, fontWeight: FontWeight.w800, color: textPrimaryColor),
      titleLarge: GoogleFonts.manrope(
          fontSize: 20, fontWeight: FontWeight.w700, color: textPrimaryColor),
      titleMedium: GoogleFonts.manrope(
          fontSize: 16, fontWeight: FontWeight.w700, color: textPrimaryColor),
      bodyLarge: GoogleFonts.manrope(
          fontSize: 16, color: textPrimaryColor, height: 1.50),
      bodyMedium: GoogleFonts.manrope(
          fontSize: 14, color: textSecondaryColor, height: 1.50),
      labelLarge: GoogleFonts.manrope(
          fontSize: 14, fontWeight: FontWeight.w700),
    );

    return ThemeData(
      useMaterial3: true,
      primaryColor: primaryColor,
      scaffoldBackgroundColor: backgroundColor,
      textTheme: textTheme,
      colorScheme: const ColorScheme.light(
        primary: primaryColor,
        secondary: Color(0xFFFF8A65), // light orange
        surface: cardColor,
        onSurface: textPrimaryColor,
        error: errorColor,
      ),
      fontFamily: GoogleFonts.manrope().fontFamily,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: textPrimaryColor),
        titleTextStyle: TextStyle(
          color: textPrimaryColor,
          fontSize: 22,
          fontWeight: FontWeight.w700,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primaryColor,
          foregroundColor: Colors.white,
          elevation: 0,
          shadowColor: Colors.transparent,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: accentColor,
          foregroundColor: primaryColor,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: textPrimaryColor,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          side: const BorderSide(color: Color(0xFFE8E5E0)),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primaryColor,
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Color(0xFFE8E5E0)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Color(0xFFE8E5E0)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: primaryColor, width: 1.5),
        ),
        hintStyle: const TextStyle(color: textSecondaryColor),
        labelStyle: const TextStyle(color: textSecondaryColor),
      ),
      cardTheme: CardThemeData(
        color: cardColor,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: const BorderSide(color: Color(0xFFE8E5E0)),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: const Color(0xFFF2F0EC),
        selectedColor: primaryColor,
        secondarySelectedColor: primaryColor,
        disabledColor: const Color(0xFFEDEAE5),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999)),
        side: const BorderSide(color: Colors.transparent),
        labelStyle: const TextStyle(
            color: textSecondaryColor, fontWeight: FontWeight.w600),
        secondaryLabelStyle:
            const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: const Color(0xFFF9F8F5),
        indicatorColor: primaryColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            color: states.contains(WidgetState.selected)
                ? textPrimaryColor
                : textSecondaryColor,
            fontWeight: states.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w500,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? Colors.white
                : textSecondaryColor,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: textPrimaryColor,
        contentTextStyle:
            const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
        shape:
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      ),
      dividerTheme:
          const DividerThemeData(color: Color(0xFFE8E5E0), space: 1),
    );
  }

  // ── Dark Theme — True Black + Orange ────────────────────────────
  static ThemeData get darkTheme {
    final base = ThemeData.dark(useMaterial3: true);
    final textTheme = GoogleFonts.manropeTextTheme(base.textTheme).copyWith(
      headlineSmall: GoogleFonts.manrope(
          fontSize: 28, fontWeight: FontWeight.w800, color: darkTextColor),
      titleLarge: GoogleFonts.manrope(
          fontSize: 20, fontWeight: FontWeight.w700, color: darkTextColor),
      titleMedium: GoogleFonts.manrope(
          fontSize: 16, fontWeight: FontWeight.w700, color: darkTextColor),
      bodyLarge: GoogleFonts.manrope(
          fontSize: 16, color: darkTextColor, height: 1.50),
      bodyMedium: GoogleFonts.manrope(
          fontSize: 14, color: darkMutedColor, height: 1.50),
      labelLarge: GoogleFonts.manrope(
          fontSize: 14, fontWeight: FontWeight.w700),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      primaryColor: darkPrimaryColor,
      scaffoldBackgroundColor: darkBackgroundColor,
      textTheme: textTheme,
      colorScheme: const ColorScheme.dark(
        primary: darkPrimaryColor,
        secondary: Color(0xFFFFAB8A), // light warm orange
        surface: darkCardColor,
        onSurface: darkTextColor,
        error: Color(0xFFF87171),
      ),
      fontFamily: GoogleFonts.manrope().fontFamily,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: darkTextColor),
        titleTextStyle: TextStyle(
          color: darkTextColor,
          fontSize: 22,
          fontWeight: FontWeight.w700,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: darkPrimaryColor,
          foregroundColor: Colors.white,
          elevation: 0,
          shadowColor: Colors.transparent,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16)),
          textStyle:
              const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: darkPanelColor,
          foregroundColor: darkTextColor,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: darkTextColor,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          side: const BorderSide(color: Color(0xFF2E2E2E)),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: darkPrimaryColor,
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFF1C1C1C),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Color(0xFF2E2E2E)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Color(0xFF2E2E2E)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: darkPrimaryColor, width: 1.5),
        ),
        hintStyle: const TextStyle(color: darkMutedColor),
        labelStyle: const TextStyle(color: darkMutedColor),
      ),
      cardTheme: CardThemeData(
        color: darkCardColor,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: const BorderSide(color: Color(0xFF2E2E2E)),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: const Color(0xFF202020),
        selectedColor: darkPrimaryColor,
        secondarySelectedColor: darkPrimaryColor,
        disabledColor: const Color(0xFF1C1C1C),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999)),
        side: const BorderSide(color: Colors.transparent),
        labelStyle: const TextStyle(
            color: darkMutedColor, fontWeight: FontWeight.w600),
        secondaryLabelStyle:
            const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: const Color(0xFF161616),
        indicatorColor: const Color(0xFF2A1205),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? darkPrimaryColor
                : darkMutedColor,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            color: states.contains(WidgetState.selected)
                ? darkTextColor
                : darkMutedColor,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: const Color(0xFF1C1C1C),
        contentTextStyle:
            const TextStyle(color: darkTextColor, fontWeight: FontWeight.w600),
        shape:
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      ),
      dividerTheme:
          const DividerThemeData(color: Color(0xFF2E2E2E), space: 1),
    );
  }
}
