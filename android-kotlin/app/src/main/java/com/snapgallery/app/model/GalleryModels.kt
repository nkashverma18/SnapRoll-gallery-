package com.snapgallery.app.model

import android.net.Uri

enum class AppTab(val label: String) {
    Images("Images"),
    Orbit("Orbit"),
    Folders("Folders"),
    Settings("Settings")
}

data class GalleryPhoto(
    val id: Long,
    val uri: Uri,
    val displayName: String,
    val bucketId: String,
    val bucketName: String,
    val dateTakenMillis: Long,
    val dateHeading: String,
    val weekdayLabel: String,
    val sizeBytes: Long,
    val mimeType: String
)

data class GalleryFolder(
    val id: String,
    val name: String,
    val count: Int,
    val coverUri: Uri?
)

data class AnimationSettings(
    val masterEnabled: Boolean = true,
    val liquidGlassEnabled: Boolean = true,
    val magneticEnabled: Boolean = true,
    val springDragEnabled: Boolean = true,
    val circularOrbitEnabled: Boolean = true,
    val intensityPercent: Int = 80,
    val lowPerformanceMode: Boolean = false,
    val darkMode: Boolean = false,
    val gridColumns: Int = 3,
    val isListView: Boolean = false
)
