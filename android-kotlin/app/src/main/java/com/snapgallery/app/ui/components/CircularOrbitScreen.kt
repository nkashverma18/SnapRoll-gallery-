package com.snapgallery.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import coil.compose.AsyncImage
import com.snapgallery.app.model.AnimationSettings
import com.snapgallery.app.model.GalleryPhoto
import kotlinx.coroutines.android.awaitFrame
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Looping circular orbital image showcase powered by real MediaStore photos.
 */
@Composable
fun CircularOrbitScreen(
    photos: List<GalleryPhoto>,
    settings: AnimationSettings,
    onSelectPhoto: (GalleryPhoto) -> Unit
) {
    val orbitItems = remember(photos) { photos.take(8) }
    var angle by remember { mutableFloatStateOf(0f) }
    var dragging by remember { mutableStateOf(false) }

    val active = settings.masterEnabled && settings.circularOrbitEnabled && !settings.lowPerformanceMode

    LaunchedEffect(active, dragging, settings.intensityPercent) {
        if (!active || dragging || orbitItems.isEmpty()) return@LaunchedEffect
        var last = 0L
        while (true) {
            val frame = awaitFrame()
            if (last != 0L) {
                val dt = ((frame - last) / 1_000_000_000f).coerceAtMost(0.05f)
                angle += dt * 0.35f * (settings.intensityPercent / 100f).coerceAtLeast(0.35f)
            }
            last = frame
        }
    }

    val textPrimary = if (settings.darkMode) Color(0xFFF5F7FA) else Color(0xFF0B0D12)
    val textSecondary = if (settings.darkMode) Color(0xFF9AA2B1) else Color(0xFF5C6270)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = 20.dp, vertical = 18.dp)
    ) {
        Text(
            text = "Orbit",
            fontSize = 32.sp,
            fontWeight = FontWeight.SemiBold,
            color = textPrimary
        )
        Text(
            text = "Drag horizontally to rotate · Tap any photo to open",
            fontSize = 13.sp,
            color = textSecondary
        )

        Spacer(modifier = Modifier.height(24.dp))

        if (orbitItems.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No device photos found yet", color = textSecondary, fontSize = 14.sp)
            }
            return
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .pointerInput(Unit) {
                    detectHorizontalDragGestures(
                        onDragStart = { dragging = true },
                        onDragEnd = { dragging = false },
                        onDragCancel = { dragging = false },
                        onHorizontalDrag = { change, dragAmount ->
                            change.consume()
                            angle += dragAmount * 0.008f
                        }
                    )
                },
            contentAlignment = Alignment.Center
        ) {
            orbitItems.forEachIndexed { index, photo ->
                val theta = angle + (index.toFloat() / orbitItems.size) * (2f * PI.toFloat())
                val x = sin(theta) * 320f
                val y = cos(theta) * 140f
                val depth = (cos(theta) + 1f) * 0.5f
                val scaleVal = 0.62f + depth * 0.42f

                Box(
                    modifier = Modifier
                        .zIndex(depth * 10f)
                        .graphicsLayer {
                            translationX = x
                            translationY = y
                            scaleX = scaleVal
                            scaleY = scaleVal
                            alpha = 0.42f + depth * 0.58f
                        }
                        .size(width = 148.dp, height = 188.dp)
                        .shadow(16.dp, RoundedCornerShape(20.dp))
                        .clip(RoundedCornerShape(20.dp))
                        .background(Color.DarkGray)
                        .clickable { onSelectPhoto(photo) }
                ) {
                    AsyncImage(
                        model = photo.uri,
                        contentDescription = photo.displayName,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }
        }
        Spacer(modifier = Modifier.height(84.dp))
    }
}
