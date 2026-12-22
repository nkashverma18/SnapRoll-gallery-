package com.snapgallery.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val VioletAccent = Color(0xFF7C3AED)
val SoftLavenderBg = Color(0xFFF6F4FB)
val DarkObsidianBg = Color(0xFF07080D)

private val LightColors = lightColorScheme(
    primary = VioletAccent,
    background = SoftLavenderBg,
    surface = Color.White,
    onPrimary = Color.White,
    onBackground = Color(0xFF0B0D12),
    onSurface = Color(0xFF0B0D12)
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFFA78BFA),
    background = DarkObsidianBg,
    surface = Color(0xFF141722),
    onPrimary = Color(0xFF0B0D12),
    onBackground = Color(0xFFF5F7FA),
    onSurface = Color(0xFFF5F7FA)
)

@Composable
fun SnapGalleryTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
