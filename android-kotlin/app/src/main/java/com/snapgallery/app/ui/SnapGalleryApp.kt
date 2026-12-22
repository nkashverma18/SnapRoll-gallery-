package com.snapgallery.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.snapgallery.app.data.MediaStoreRepository
import com.snapgallery.app.model.AnimationSettings
import com.snapgallery.app.model.AppTab
import com.snapgallery.app.model.GalleryFolder
import com.snapgallery.app.model.GalleryPhoto
import com.snapgallery.app.ui.components.CircularOrbitScreen
import com.snapgallery.app.ui.components.PhotoFocusOverlay
import com.snapgallery.app.ui.components.SettingsScreen
import com.snapgallery.app.ui.components.SlideableBottomHotbar
import kotlinx.coroutines.delay

@Composable
fun SnapGalleryApp(
    hasPermission: Boolean,
    photos: List<GalleryPhoto>,
    folders: List<GalleryFolder>,
    settings: AnimationSettings,
    onRequestPermission: () -> Unit,
    onUpdateSettings: (AnimationSettings) -> Unit,
    onDeletePhoto: (GalleryPhoto) -> Unit,
    onMovePhoto: (GalleryPhoto, String) -> Unit
) {
    var activeTab by remember { mutableStateOf(AppTab.Images) }
    var activeFolderId by remember { mutableStateOf("ALL") }
    var searchOpen by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var focusedPhoto by remember { mutableStateOf<Pair<GalleryPhoto, Rect?>?>(null) }
    var viewerPhoto by remember { mutableStateOf<GalleryPhoto?>(null) }
    var zoomHud by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(zoomHud) {
        if (zoomHud != null) {
            delay(900)
            zoomHud = null
        }
    }

    val filteredPhotos = remember(photos, activeFolderId, searchQuery) {
        photos.filter { p ->
            val matchFolder = activeFolderId == "ALL" || p.bucketId == activeFolderId
            val matchQuery = searchQuery.isBlank() ||
                p.displayName.contains(searchQuery, ignoreCase = true) ||
                p.bucketName.contains(searchQuery, ignoreCase = true)
            matchFolder && matchQuery
        }
    }

    val groupedByDate = remember(filteredPhotos) {
        filteredPhotos.groupBy { it.dateHeading }
    }

    val bgBrush = if (settings.darkMode) {
        Brush.verticalGradient(listOf(Color(0xFF141126), Color(0xFF07080D), Color(0xFF07080D)))
    } else {
        Brush.verticalGradient(listOf(Color(0xFFEBE4FA), Color(0xFFF6F4FB), Color(0xFFF8F7FC)))
    }

    val textPrimary = if (settings.darkMode) Color(0xFFF5F7FA) else Color(0xFF0B0D12)
    val textSecondary = if (settings.darkMode) Color(0xFF9AA2B1) else Color(0xFF5C6270)
    val titleText = if (activeFolderId == "ALL") "Photos" else {
        folders.firstOrNull { it.id == activeFolderId }?.name ?: "Photos"
    }

    Box(modifier = Modifier.fillMaxSize().background(bgBrush)) {
        // Apply light 4.dp blur (~5–10%) only while holding a photo in Focus mode
        val blurRadius = if (focusedPhoto != null) 4.dp else 0.dp

        Box(modifier = Modifier.fillMaxSize().blur(blurRadius)) {
            if (!hasPermission) {
                // Shown ONLY once before Android READ_MEDIA_IMAGES permission is granted
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        Icons.Outlined.PhotoLibrary,
                        contentDescription = null,
                        tint = Color(0xFF7C3AED),
                        modifier = Modifier.size(56.dp)
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Text("Allow Photo Access", fontSize = 24.sp, fontWeight = FontWeight.SemiBold, color = textPrimary)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        "Grant photo access once to display all your device photos automatically.",
                        fontSize = 14.sp,
                        color = textSecondary
                    )
                    Spacer(modifier = Modifier.height(24.dp))
                    Button(onClick = onRequestPermission, shape = CircleShape) {
                        Text("Allow Access")
                    }
                }
            } else {
                when (activeTab) {
                    AppTab.Images -> {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .statusBarsPadding()
                                .padding(horizontal = 14.dp)
                        ) {
                            Spacer(modifier = Modifier.height(8.dp))
                            // Clean native header matching screenshot
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top
                            ) {
                                Column {
                                    Text(
                                        text = titleText,
                                        fontSize = 32.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = textPrimary
                                    )
                                    Text(
                                        text = "${filteredPhotos.size} Photos",
                                        fontSize = 13.sp,
                                        color = textSecondary
                                    )
                                }

                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    GlassCircleIcon(
                                        icon = if (settings.isListView) Icons.Outlined.GridView else Icons.Outlined.FormatListBulleted,
                                        darkMode = settings.darkMode
                                    ) {
                                        onUpdateSettings(settings.copy(isListView = !settings.isListView))
                                    }
                                    GlassCircleIcon(
                                        icon = Icons.Outlined.Search,
                                        darkMode = settings.darkMode
                                    ) {
                                        searchOpen = !searchOpen
                                        if (!searchOpen) searchQuery = ""
                                    }
                                }
                            }

                            if (searchOpen) {
                                Spacer(modifier = Modifier.height(10.dp))
                                OutlinedTextField(
                                    value = searchQuery,
                                    onValueChange = { searchQuery = it },
                                    placeholder = { Text("Search photos or folders") },
                                    singleLine = true,
                                    shape = CircleShape,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }

                            Spacer(modifier = Modifier.height(12.dp))

                            // Frosted capsule slideable folder bar
                            LazyRow(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(CircleShape)
                                    .background(if (settings.darkMode) Color.White.copy(alpha = 0.08f) else Color.White.copy(alpha = 0.55f))
                                    .border(1.dp, if (settings.darkMode) Color.White.copy(alpha = 0.12f) else Color.White.copy(alpha = 0.85f), CircleShape)
                                    .padding(4.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                items(folders, key = { it.id }) { folder ->
                                    val active = folder.id == activeFolderId
                                    Box(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(if (active) (if (settings.darkMode) Color.White.copy(alpha = 0.2f) else Color.White) else Color.Transparent)
                                            .clickable { activeFolderId = folder.id }
                                            .padding(horizontal = 18.dp, vertical = 9.dp)
                                    ) {
                                        Text(
                                            text = "${folder.name}  ${folder.count}",
                                            fontSize = 13.sp,
                                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                                            color = if (active) textPrimary else textSecondary
                                        )
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.height(12.dp))

                            // Pinch-to-zoom grid OR vertical list
                            if (settings.isListView) {
                                LazyColumn(
                                    contentPadding = PaddingValues(bottom = 110.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    items(filteredPhotos, key = { it.id }) { photo ->
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(16.dp))
                                                .background(if (settings.darkMode) Color.White.copy(alpha = 0.05f) else Color.White.copy(alpha = 0.65f))
                                                .clickable { viewerPhoto = photo }
                                                .padding(10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            AsyncImage(
                                                model = photo.uri,
                                                contentDescription = photo.displayName,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.size(64.dp).clip(RoundedCornerShape(12.dp))
                                            )
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(photo.displayName, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = textPrimary, maxLines = 1)
                                                Text(
                                                    "${photo.bucketName} · ${photo.dateHeading} · ${MediaStoreRepository.formatBytes(photo.sizeBytes)}",
                                                    fontSize = 12.sp,
                                                    color = textSecondary,
                                                    maxLines = 1
                                                )
                                            }
                                        }
                                    }
                                }
                            } else {
                                // Date-grouped pinch-to-zoom square grid
                                LazyColumn(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .pointerInput(settings.gridColumns) {
                                            detectTransformGestures { _, _, zoom, _ ->
                                                if (zoom > 1.18f && settings.gridColumns > 1) {
                                                    val next = (settings.gridColumns - 1).coerceIn(1, 5)
                                                    onUpdateSettings(settings.copy(gridColumns = next))
                                                    zoomHud = "$next columns"
                                                } else if (zoom < 0.84f && settings.gridColumns < 5) {
                                                    val next = (settings.gridColumns + 1).coerceIn(1, 5)
                                                    onUpdateSettings(settings.copy(gridColumns = next))
                                                    zoomHud = "$next columns"
                                                }
                                            }
                                        },
                                    contentPadding = PaddingValues(bottom = 110.dp),
                                    verticalArrangement = Arrangement.spacedBy(16.dp)
                                ) {
                                    groupedByDate.forEach { (dateHeading, groupItems) ->
                                        item(key = "hdr_$dateHeading") {
                                            Row(
                                                modifier = Modifier.fillMaxWidth().padding(horizontal = 2.dp),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.Bottom
                                            ) {
                                                Column {
                                                    Text(dateHeading, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = textPrimary)
                                                    Text(groupItems.first().weekdayLabel, fontSize = 12.sp, color = textSecondary)
                                                }
                                                Text("${groupItems.size}", fontSize = 12.sp, color = textSecondary)
                                            }
                                        }

                                        val rows = groupItems.chunked(settings.gridColumns)
                                        items(rows) { rowPhotos ->
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                rowPhotos.forEach { photo ->
                                                    var tileBounds by remember(photo.id) { mutableStateOf<Rect?>(null) }
                                                    Box(
                                                        modifier = Modifier
                                                            .weight(1f)
                                                            .aspectRatio(1f)
                                                            .onGloballyPositioned { tileBounds = it.boundsInWindow() }
                                                            .clip(RoundedCornerShape(if (settings.gridColumns >= 5) 8.dp else 14.dp))
                                                            .background(Color.LightGray.copy(alpha = 0.25f))
                                                            .pointerInput(photo.id) {
                                                                detectTapGestures(
                                                                    onTap = { viewerPhoto = photo },
                                                                    onLongPress = {
                                                                        focusedPhoto = photo to tileBounds
                                                                    }
                                                                )
                                                            }
                                                    ) {
                                                        AsyncImage(
                                                            model = photo.uri,
                                                            contentDescription = photo.displayName,
                                                            contentScale = ContentScale.Crop,
                                                            modifier = Modifier.fillMaxSize()
                                                        )
                                                    }
                                                }
                                                repeat(settings.gridColumns - rowPhotos.size) {
                                                    Spacer(modifier = Modifier.weight(1f))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    AppTab.Orbit -> {
                        CircularOrbitScreen(
                            photos = filteredPhotos,
                            settings = settings,
                            onSelectPhoto = { viewerPhoto = it }
                        )
                    }

                    AppTab.Folders -> {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .statusBarsPadding()
                                .padding(horizontal = 16.dp)
                        ) {
                            Spacer(modifier = Modifier.height(10.dp))
                            Text("Folders", fontSize = 32.sp, fontWeight = FontWeight.SemiBold, color = textPrimary)
                            Spacer(modifier = Modifier.height(14.dp))
                            LazyVerticalGrid(
                                columns = GridCells.Fixed(2),
                                contentPadding = PaddingValues(bottom = 110.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                items(folders, key = { it.id }) { folder ->
                                    Column(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(20.dp))
                                            .background(if (settings.darkMode) Color.White.copy(alpha = 0.06f) else Color.White.copy(alpha = 0.7f))
                                            .clickable {
                                                activeFolderId = folder.id
                                                activeTab = AppTab.Images
                                            }
                                    ) {
                                        Box(modifier = Modifier.fillMaxWidth().aspectRatio(1f).background(Color.Gray.copy(alpha = 0.2f))) {
                                            if (folder.coverUri != null) {
                                                AsyncImage(
                                                    model = folder.coverUri,
                                                    contentDescription = folder.name,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier.fillMaxSize()
                                                )
                                            }
                                        }
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text(folder.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = textPrimary, maxLines = 1)
                                            Text("${folder.count}", fontSize = 12.sp, color = textSecondary)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    AppTab.Settings -> {
                        SettingsScreen(
                            settings = settings,
                            photoCount = photos.size,
                            folderCount = folders.size - 1,
                            onUpdate = onUpdateSettings
                        )
                    }
                }
            }

            // Slideable floating bottom hotbar shown once permission is granted
            if (hasPermission && viewerPhoto == null) {
                SlideableBottomHotbar(
                    activeTab = activeTab,
                    settings = settings,
                    onSelectTab = { activeTab = it },
                    modifier = Modifier.align(Alignment.BottomCenter)
                )
            }
        }

        // Transient pinch zoom HUD
        zoomHud?.let { label ->
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 18.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.72f))
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }

        // Hold-to-focus overlay (origin zoom + light blur + non-closing circular spring dragging)
        focusedPhoto?.let { (photo, rect) ->
            PhotoFocusOverlay(
                photo = photo,
                originRect = rect,
                folders = folders,
                settings = settings,
                onClose = { focusedPhoto = null },
                onDelete = onDeletePhoto,
                onMoveToFolder = onMovePhoto,
                onOpenFull = { viewerPhoto = it }
            )
        }

        // Fullscreen photo viewer
        viewerPhoto?.let { photo ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black)
                    .clickable { viewerPhoto = null }
            ) {
                AsyncImage(
                    model = photo.uri,
                    contentDescription = photo.displayName,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxSize()
                )
                IconButton(
                    onClick = { viewerPhoto = null },
                    modifier = Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(16.dp)
                ) {
                    Icon(Icons.Outlined.Close, contentDescription = "Close", tint = Color.White)
                }
            }
        }
    }
}

@Composable
private fun GlassCircleIcon(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    darkMode: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(if (darkMode) Color.White.copy(alpha = 0.1f) else Color.White.copy(alpha = 0.75f))
            .border(1.dp, if (darkMode) Color.White.copy(alpha = 0.14f) else Color.White, CircleShape)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (darkMode) Color.White else Color(0xFF0B0D12),
            modifier = Modifier.size(19.dp)
        )
    }
}
