package com.snapgallery.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.DriveFileMove
import androidx.compose.material.icons.outlined.OpenInFull
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.snapgallery.app.model.AnimationSettings
import com.snapgallery.app.model.GalleryFolder
import com.snapgallery.app.model.GalleryPhoto
import kotlinx.coroutines.launch
import kotlin.math.abs

private fun rubberBand(value: Float, limit: Float): Float {
    val a = abs(value)
    if (a <= limit) return value
    val overflow = a - limit
    val damped = limit + overflow / (1f + overflow / (limit * 0.85f))
    return if (value < 0f) -damped else damped
}

/**
 * Origin-zoom focus overlay:
 * - Launches directly from the held grid thumbnail's exact screen Rect
 * - Keeps backdrop very light (~5-10% blur feel) so surrounding photos remain visible
 * - Supports free 360° circular spring dragging — never closes during spring play
 * - Shows Move, Open, and Delete controls cleanly underneath
 */
@Composable
fun PhotoFocusOverlay(
    photo: GalleryPhoto,
    originRect: Rect?,
    folders: List<GalleryFolder>,
    settings: AnimationSettings,
    onClose: () -> Unit,
    onDelete: (GalleryPhoto) -> Unit,
    onMoveToFolder: (GalleryPhoto, String) -> Unit,
    onOpenFull: (GalleryPhoto) -> Unit
) {
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current
    val config = LocalConfiguration.current

    val screenCenterX = with(density) { config.screenWidthDp.dp.toPx() / 2f }
    val screenCenterY = with(density) { config.screenHeightDp.dp.toPx() / 2f }

    val startDx = originRect?.let { it.center.x - screenCenterX } ?: 0f
    val startDy = originRect?.let { it.center.y - screenCenterY } ?: 0f
    val startScale = originRect?.let { (it.width / (screenCenterX * 1.65f)).coerceIn(0.2f, 1f) } ?: 0.85f

    val offsetX = remember(photo.id) { Animatable(if (settings.masterEnabled) startDx else 0f) }
    val offsetY = remember(photo.id) { Animatable(if (settings.masterEnabled) startDy else 0f) }
    val rotation = remember(photo.id) { Animatable(0f) }
    val scale = remember(photo.id) { Animatable(if (settings.masterEnabled) startScale else 1f) }

    var showMovePicker by remember(photo.id) { mutableStateOf(false) }

    LaunchedEffect(photo.id) {
        if (settings.masterEnabled) {
            launch { offsetX.animateTo(0f, spring(stiffness = 240f, dampingRatio = 0.78f)) }
            launch { offsetY.animateTo(0f, spring(stiffness = 240f, dampingRatio = 0.78f)) }
            launch { scale.animateTo(1f, spring(stiffness = 260f, dampingRatio = 0.78f)) }
        }
    }

    fun closeWithSpringBack() {
        if (settings.masterEnabled && originRect != null) {
            scope.launch {
                launch { offsetX.animateTo(startDx, spring(stiffness = 280f, dampingRatio = 0.86f)) }
                launch { offsetY.animateTo(startDy, spring(stiffness = 280f, dampingRatio = 0.86f)) }
                launch { rotation.animateTo(0f) }
                scale.animateTo(startScale, spring(stiffness = 300f, dampingRatio = 0.86f))
                onClose()
            }
        } else {
            onClose()
        }
    }

    val moveFolders = folders.filter { it.id != "ALL" }
    val intensity = (settings.intensityPercent / 100f).coerceIn(0.35f, 1f)

    // Light translucent veil (~8% visual blur feel; apply Modifier.blur(4.dp) on gallery root in SnapGalleryApp)
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.14f))
            .pointerInput(photo.id) {
                detectTapGestures(onTap = { closeWithSpringBack() })
            }
    ) {
        // Top close pill
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.82f))
                    .padding(horizontal = 14.dp, vertical = 7.dp)
            ) {
                Text(
                    text = photo.displayName,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color(0xFF0B0D12),
                    maxLines = 1
                )
            }

            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.88f))
                    .clickable { closeWithSpringBack() }
                    .padding(horizontal = 14.dp, vertical = 8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(Icons.Outlined.Close, contentDescription = "Done", tint = Color(0xFF0B0D12), modifier = Modifier.size(16.dp))
                    Text("Done", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF0B0D12))
                }
            }
        }

        // Centered spring-draggable image — stays open while user drags or circles
        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .graphicsLayer {
                        translationX = offsetX.value
                        translationY = offsetY.value
                        rotationZ = rotation.value
                        scaleX = scale.value
                        scaleY = scale.value
                    }
                    .pointerInput(photo.id, settings.springDragEnabled, intensity) {
                        detectDragGestures(
                            onDragStart = {
                                if (settings.masterEnabled && settings.springDragEnabled) {
                                    scope.launch { scale.animateTo(1.04f, spring(stiffness = 300f)) }
                                }
                            },
                            onDrag = { change, dragAmount ->
                                change.consume()
                                if (!settings.masterEnabled || !settings.springDragEnabled) return@detectDragGestures
                                val nextX = rubberBand(offsetX.value + dragAmount.x * intensity, 420f)
                                val nextY = rubberBand(offsetY.value + dragAmount.y * intensity, 380f)
                                scope.launch {
                                    offsetX.snapTo(nextX)
                                    offsetY.snapTo(nextY)
                                    rotation.snapTo((nextX * 0.03f).coerceIn(-14f, 14f))
                                }
                            },
                            onDragEnd = {
                                // Smoothly spring back to center — NEVER closes!
                                scope.launch {
                                    launch { offsetX.animateTo(0f, spring(stiffness = 200f, dampingRatio = 0.65f)) }
                                    launch { offsetY.animateTo(0f, spring(stiffness = 200f, dampingRatio = 0.65f)) }
                                    launch { rotation.animateTo(0f, spring(stiffness = 200f, dampingRatio = 0.7f)) }
                                    scale.animateTo(1f, spring(stiffness = 240f, dampingRatio = 0.72f))
                                }
                            },
                            onDragCancel = {
                                scope.launch {
                                    launch { offsetX.animateTo(0f, spring(stiffness = 200f, dampingRatio = 0.65f)) }
                                    launch { offsetY.animateTo(0f, spring(stiffness = 200f, dampingRatio = 0.65f)) }
                                    launch { rotation.animateTo(0f) }
                                    scale.animateTo(1f)
                                }
                            }
                        )
                    }
                    .shadow(24.dp, RoundedCornerShape(26.dp))
                    .clip(RoundedCornerShape(26.dp))
                    .background(Color(0xFF10121A))
                    .border(1.dp, Color.White.copy(alpha = 0.55f), RoundedCornerShape(26.dp))
            ) {
                AsyncImage(
                    model = photo.uri,
                    contentDescription = photo.displayName,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 420.dp)
                )
            }

            Spacer(modifier = Modifier.height(18.dp))

            if (showMovePicker && moveFolders.isNotEmpty()) {
                LazyRow(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 10.dp)
                        .clip(RoundedCornerShape(20.dp))
                        .background(Color.White.copy(alpha = 0.9f))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(moveFolders, key = { it.id }) { folder ->
                        val active = folder.id == photo.bucketId
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (active) Color(0xFF7C3AED) else Color(0x14000000))
                                .clickable {
                                    onMoveToFolder(photo, folder.name)
                                    showMovePicker = false
                                }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = folder.name,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (active) Color.White else Color(0xFF0B0D12)
                            )
                        }
                    }
                }
            }

            // Action dock: Move · View · Delete
            Row(
                modifier = Modifier
                    .shadow(16.dp, CircleShape)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.9f))
                    .border(1.dp, Color.White, CircleShape)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null
                    ) {}
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (showMovePicker) Color(0xFF7C3AED) else Color.Transparent)
                        .clickable { showMovePicker = !showMovePicker }
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        Icons.Outlined.DriveFileMove,
                        contentDescription = "Move",
                        tint = if (showMovePicker) Color.White else Color(0xFF0B0D12),
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        "Move",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (showMovePicker) Color.White else Color(0xFF0B0D12)
                    )
                }

                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable {
                            onOpenFull(photo)
                            onClose()
                        }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Outlined.OpenInFull, contentDescription = "View", tint = Color(0xFF0B0D12), modifier = Modifier.size(17.dp))
                    Text("View", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = Color(0xFF0B0D12))
                }

                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable {
                            onDelete(photo)
                            onClose()
                        }
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete", tint = Color(0xFFE11D48), modifier = Modifier.size(18.dp))
                    Text("Delete", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = Color(0xFFE11D48))
                }
            }
        }
    }
}
