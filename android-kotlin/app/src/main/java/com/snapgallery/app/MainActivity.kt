package com.snapgallery.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.snapgallery.app.data.MediaStoreRepository
import com.snapgallery.app.data.SettingsPreferences
import com.snapgallery.app.model.GalleryFolder
import com.snapgallery.app.model.GalleryPhoto
import com.snapgallery.app.ui.SnapGalleryApp
import com.snapgallery.app.ui.theme.SnapGalleryTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private lateinit var repository: MediaStoreRepository
    private lateinit var settingsPrefs: SettingsPreferences

    private var hasPermissionState by mutableStateOf(false)
    private var photosState by mutableStateOf<List<GalleryPhoto>>(emptyList())
    private var foldersState by mutableStateOf<List<GalleryFolder>>(emptyList())

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants.values.any { it } || checkMediaPermission()
        hasPermissionState = granted
        if (granted) refreshGallery()
    }

    private val deleteLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) {
        refreshGallery()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        repository = MediaStoreRepository(applicationContext)
        settingsPrefs = SettingsPreferences(applicationContext)

        hasPermissionState = checkMediaPermission()
        if (hasPermissionState) {
            refreshGallery()
        } else {
            requestMediaPermission()
        }

        setContent {
            var settings by remember { mutableStateOf(settingsPrefs.load()) }

            SnapGalleryTheme(darkTheme = settings.darkMode) {
                SnapGalleryApp(
                    hasPermission = hasPermissionState,
                    photos = photosState,
                    folders = foldersState,
                    settings = settings,
                    onRequestPermission = { requestMediaPermission() },
                    onUpdateSettings = { next ->
                        settings = next
                        settingsPrefs.save(next)
                    },
                    onDeletePhoto = { photo ->
                        val pending = repository.createDeleteRequestIfNeeded(listOf(photo.uri))
                        if (pending != null) {
                            deleteLauncher.launch(
                                IntentSenderRequest.Builder(pending.intentSender).build()
                            )
                        } else {
                            lifecycleScope.launch {
                                repository.deleteLegacy(photo.uri)
                                refreshGallery()
                            }
                        }
                    },
                    onMovePhoto = { photo, targetFolderName ->
                        lifecycleScope.launch {
                            repository.movePhotoToFolder(photo, targetFolderName)
                            refreshGallery()
                        }
                    }
                )
            }
        }
    }

    private fun requiredPermissions(): Array<String> {
        return when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> arrayOf(
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> arrayOf(
                Manifest.permission.READ_MEDIA_IMAGES
            )
            else -> arrayOf(
                Manifest.permission.READ_EXTERNAL_STORAGE
            )
        }
    }

    private fun checkMediaPermission(): Boolean {
        return requiredPermissions().any { perm ->
            ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun requestMediaPermission() {
        permissionLauncher.launch(requiredPermissions())
    }

    private fun refreshGallery() {
        lifecycleScope.launch {
            val loaded = repository.loadAllImages()
            photosState = loaded
            foldersState = repository.buildFolders(loaded)
        }
    }
}
