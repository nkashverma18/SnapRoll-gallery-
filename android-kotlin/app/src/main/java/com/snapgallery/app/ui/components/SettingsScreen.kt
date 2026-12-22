package com.snapgallery.app.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.snapgallery.app.model.AnimationSettings

@Composable
fun SettingsScreen(
    settings: AnimationSettings,
    photoCount: Int,
    folderCount: Int,
    onUpdate: (AnimationSettings) -> Unit
) {
    val textPrimary = if (settings.darkMode) Color(0xFFF5F7FA) else Color(0xFF0B0D12)
    val textSecondary = if (settings.darkMode) Color(0xFF9AA2B1) else Color(0xFF5C6270)
    val dividerColor = if (settings.darkMode) Color.White.copy(alpha = 0.08f) else Color.Black.copy(alpha = 0.07f)

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = 20.dp),
        contentPadding = PaddingValues(top = 18.dp, bottom = 110.dp)
    ) {
        item {
            Text("Settings", fontSize = 32.sp, fontWeight = FontWeight.SemiBold, color = textPrimary)
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "$photoCount photos · $folderCount folders on device",
                fontSize = 13.sp,
                color = textSecondary
            )
            Spacer(modifier = Modifier.height(22.dp))
        }

        item {
            SettingSwitchRow("Dark mode", "Switch between light lavender and dark obsidian.", settings.darkMode, textPrimary, textSecondary) {
                onUpdate(settings.copy(darkMode = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Enable all animations", "Master switch for decorative and spring motion.", settings.masterEnabled, textPrimary, textSecondary) {
                onUpdate(settings.copy(masterEnabled = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Low-performance mode", "Simplifies blur and pauses continuous orbit loops.", settings.lowPerformanceMode, textPrimary, textSecondary) {
                onUpdate(settings.copy(lowPerformanceMode = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Liquid glass effects", "Translucent surfaces on floating controls.", settings.liquidGlassEnabled, textPrimary, textSecondary) {
                onUpdate(settings.copy(liquidGlassEnabled = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Magnetic controls", "Subtle responsive feel on key buttons.", settings.magneticEnabled, textPrimary, textSecondary) {
                onUpdate(settings.copy(magneticEnabled = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Spring drag animations", "Hold & circle any photo with spring physics.", settings.springDragEnabled, textPrimary, textSecondary) {
                onUpdate(settings.copy(springDragEnabled = it))
            }
            HorizontalDivider(color = dividerColor)
            SettingSwitchRow("Circular orbit animation", "Smooth continuous orbital showcase.", settings.circularOrbitEnabled, textPrimary, textSecondary) {
                onUpdate(settings.copy(circularOrbitEnabled = it))
            }
            HorizontalDivider(color = dividerColor)

            Column(modifier = Modifier.padding(vertical = 16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Animation intensity", fontSize = 15.sp, fontWeight = FontWeight.Medium, color = textPrimary)
                    Text("${settings.intensityPercent}%", fontSize = 13.sp, color = textSecondary)
                }
                Slider(
                    value = settings.intensityPercent.toFloat(),
                    onValueChange = { onUpdate(settings.copy(intensityPercent = it.toInt())) },
                    valueRange = 30f..100f
                )
            }
        }
    }
}

@Composable
private fun SettingSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    textPrimary: Color,
    textSecondary: Color,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 16.dp)) {
            Text(title, fontSize = 15.sp, fontWeight = FontWeight.Medium, color = textPrimary)
            Spacer(modifier = Modifier.height(2.dp))
            Text(subtitle, fontSize = 12.sp, color = textSecondary)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
