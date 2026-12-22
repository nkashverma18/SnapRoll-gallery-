package com.snapgallery.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.TrackChanges
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.snapgallery.app.model.AppTab
import com.snapgallery.app.model.AnimationSettings
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/**
 * Floating slideable glass bottom hotbar.
 * Supports both tapping and holding + sliding horizontally with spring physics.
 */
@Composable
fun SlideableBottomHotbar(
    activeTab: AppTab,
    settings: AnimationSettings,
    onSelectTab: (AppTab) -> Unit,
    modifier: Modifier = Modifier
) {
    val tabs = AppTab.entries
    val scope = rememberCoroutineScope()
    var barWidthPx by remember { mutableFloatStateOf(0f) }
    val slotWidthPx = if (barWidthPx > 0f) barWidthPx / tabs.size else 0f

    val lensX = remember { Animatable(0f) }
    val lensScale = remember { Animatable(1f) }
    val activeIdx = tabs.indexOf(activeTab).coerceAtLeast(0)

    LaunchedEffect(activeIdx, slotWidthPx, settings.masterEnabled) {
        if (slotWidthPx <= 0f) return@LaunchedEffect
        val target = activeIdx * slotWidthPx
        if (settings.masterEnabled) {
            lensX.animateTo(
                targetValue = target,
                animationSpec = spring(stiffness = 340f, dampingRatio = 0.78f)
            )
        } else {
            lensX.snapTo(target)
        }
    }

    val isDark = settings.darkMode
    val surfaceColor = if (isDark) Color(0xCC161A26) else Color(0xDBFFFFFF)
    val borderColor = if (isDark) Color.White.copy(alpha = 0.14f) else Color.White.copy(alpha = 0.85f)
    val activePillColor = if (isDark) Color(0x38A78BFA) else Color(0x227C3AED)
    val activeTint = if (isDark) Color(0xFFC4B5FD) else Color(0xFF7C3AED)
    val inactiveTint = if (isDark) Color(0xFF9AA2B1) else Color(0xFF5C6270)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .widthIn(max = 380.dp)
                .fillMaxWidth()
                .shadow(elevation = 16.dp, shape = CircleShape, clip = false)
                .clip(CircleShape)
                .background(surfaceColor)
                .border(1.dp, borderColor, CircleShape)
                .padding(6.dp)
                .onSizeChanged { barWidthPx = it.width.toFloat() }
                .pointerInput(tabs, slotWidthPx, settings.masterEnabled) {
                    if (slotWidthPx <= 0f) return@pointerInput
                    detectHorizontalDragGestures(
                        onDragStart = { offset ->
                            scope.launch {
                                val clamped = (offset.x - slotWidthPx / 2f)
                                    .coerceIn(0f, slotWidthPx * (tabs.size - 1))
                                lensX.snapTo(clamped)
                                if (settings.masterEnabled) {
                                    lensScale.animateTo(1.08f, spring(stiffness = Spring.StiffnessMedium))
                                }
                            }
                        },
                        onHorizontalDrag = { change, _ ->
                            change.consume()
                            val clamped = (change.position.x - slotWidthPx / 2f)
                                .coerceIn(0f, slotWidthPx * (tabs.size - 1))
                            val nearest = (clamped / slotWidthPx).roundToInt().coerceIn(0, tabs.lastIndex)
                            onSelectTab(tabs[nearest])
                            scope.launch { lensX.snapTo(clamped) }
                        },
                        onDragEnd = {
                            scope.launch {
                                val nearest = (lensX.value / slotWidthPx)
                                    .roundToInt()
                                    .coerceIn(0, tabs.lastIndex)
                                onSelectTab(tabs[nearest])
                                lensScale.animateTo(1f, spring(stiffness = 380f, dampingRatio = 0.72f))
                                lensX.animateTo(
                                    nearest * slotWidthPx,
                                    spring(stiffness = 340f, dampingRatio = 0.78f)
                                )
                            }
                        },
                        onDragCancel = {
                            scope.launch {
                                lensScale.animateTo(1f)
                                lensX.animateTo(activeIdx * slotWidthPx)
                            }
                        }
                    )
                }
        ) {
            if (slotWidthPx > 0f) {
                Box(
                    modifier = Modifier
                        .offset { IntOffset(lensX.value.roundToInt(), 0) }
                        .graphicsLayer {
                            scaleX = lensScale.value
                            scaleY = lensScale.value
                        }
                        .fillMaxWidth(1f / tabs.size)
                        .height(50.dp)
                        .clip(CircleShape)
                        .background(activePillColor)
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                tabs.forEach { tab ->
                    val selected = tab == activeTab
                    val icon = when (tab) {
                        AppTab.Images -> Icons.Outlined.PhotoLibrary
                        AppTab.Orbit -> Icons.Outlined.TrackChanges
                        AppTab.Folders -> Icons.Outlined.Folder
                        AppTab.Settings -> Icons.Outlined.Settings
                    }
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(CircleShape)
                            .clickable { onSelectTab(tab) },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = tab.label,
                            tint = if (selected) activeTint else inactiveTint,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = tab.label,
                            fontSize = 10.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            color = if (selected) activeTint else inactiveTint,
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}
