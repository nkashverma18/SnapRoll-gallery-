package com.snapgallery.app.data

import android.app.PendingIntent
import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import com.snapgallery.app.model.GalleryFolder
import com.snapgallery.app.model.GalleryPhoto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MediaStoreRepository(private val context: Context) {

    suspend fun loadAllImages(limit: Int = 1200): List<GalleryPhoto> = withContext(Dispatchers.IO) {
        val result = mutableListOf<GalleryPhoto>()
        val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        } else {
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        }

        val projection = arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.BUCKET_ID,
            MediaStore.Images.Media.BUCKET_DISPLAY_NAME,
            MediaStore.Images.Media.DATE_TAKEN,
            MediaStore.Images.Media.DATE_MODIFIED,
            MediaStore.Images.Media.SIZE,
            MediaStore.Images.Media.MIME_TYPE
        )

        val sortOrder = "${MediaStore.Images.Media.DATE_MODIFIED} DESC"
        val dateHeadingFormat = SimpleDateFormat("MMMM d, yyyy", Locale.getDefault())
        val weekdayFormat = SimpleDateFormat("EEEE", Locale.getDefault())

        context.contentResolver.query(
            collection,
            projection,
            null,
            null,
            sortOrder
        )?.use { cursor ->
            val idCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
            val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
            val bucketIdCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_ID)
            val bucketNameCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_DISPLAY_NAME)
            val dateTakenCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_TAKEN)
            val dateModCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_MODIFIED)
            val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.SIZE)
            val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.MIME_TYPE)

            while (cursor.moveToNext() && result.size < limit) {
                val id = cursor.getLong(idCol)
                val name = cursor.getString(nameCol) ?: "Photo"
                val bucketId = cursor.getString(bucketIdCol) ?: "other"
                val bucketName = cursor.getString(bucketNameCol) ?: "Device"
                val rawTaken = cursor.getLong(dateTakenCol)
                val rawMod = cursor.getLong(dateModCol) * 1000L
                val millis = if (rawTaken > 0L) rawTaken else rawMod
                val size = cursor.getLong(sizeCol)
                val mime = cursor.getString(mimeCol) ?: "image/jpeg"

                val uri = ContentUris.withAppendedId(
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                    id
                )
                val dateObj = Date(if (millis > 0L) millis else System.currentTimeMillis())

                result.add(
                    GalleryPhoto(
                        id = id,
                        uri = uri,
                        displayName = name,
                        bucketId = bucketId,
                        bucketName = bucketName,
                        dateTakenMillis = millis,
                        dateHeading = dateHeadingFormat.format(dateObj),
                        weekdayLabel = weekdayFormat.format(dateObj),
                        sizeBytes = size,
                        mimeType = mime
                    )
                )
            }
        }
        result
    }

    fun buildFolders(photos: List<GalleryPhoto>): List<GalleryFolder> {
        val grouped = photos.groupBy { it.bucketId }
        val custom = grouped.map { (bucketId, items) ->
            GalleryFolder(
                id = bucketId,
                name = items.firstOrNull()?.bucketName ?: "Folder",
                count = items.size,
                coverUri = items.firstOrNull()?.uri
            )
        }.sortedByDescending { it.count }

        val allFolder = GalleryFolder(
            id = "ALL",
            name = "All",
            count = photos.size,
            coverUri = photos.firstOrNull()?.uri
        )
        return listOf(allFolder) + custom
    }

    /** Creates an OS-approved delete request on Android 11+ or deletes directly on older versions. */
    fun createDeleteRequestIfNeeded(uris: List<Uri>): PendingIntent? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            MediaStore.createDeleteRequest(context.contentResolver, uris)
        } else {
            null
        }
    }

    suspend fun deleteLegacy(uri: Uri): Boolean = withContext(Dispatchers.IO) {
        return@withContext try {
            context.contentResolver.delete(uri, null, null) > 0
        } catch (_: Exception) {
            false
        }
    }

    /** Moves a photo into another folder under Pictures/<targetFolderName> on Android 10+. */
    suspend fun movePhotoToFolder(photo: GalleryPhoto, targetFolderName: String): Boolean =
        withContext(Dispatchers.IO) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@withContext false
            return@withContext try {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/$targetFolderName")
                }
                context.contentResolver.update(photo.uri, values, null, null) > 0
            } catch (_: Exception) {
                false
            }
        }

    companion object {
        fun formatBytes(bytes: Long): String {
            return when {
                bytes < 1024L -> "$bytes B"
                bytes < 1024L * 1024L -> "${bytes / 1024L} KB"
                else -> String.format(Locale.US, "%.1f MB", bytes / (1024.0 * 1024.0))
            }
        }
    }
}
