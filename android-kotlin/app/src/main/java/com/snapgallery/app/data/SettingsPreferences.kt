package com.snapgallery.app.data

import android.content.Context
import com.snapgallery.app.model.AnimationSettings

class SettingsPreferences(context: Context) {
    private val prefs = context.getSharedPreferences("snap_gallery_prefs", Context.MODE_PRIVATE)

    fun load(): AnimationSettings {
        return AnimationSettings(
            masterEnabled = prefs.getBoolean("master_enabled", true),
            liquidGlassEnabled = prefs.getBoolean("liquid_glass_enabled", true),
            magneticEnabled = prefs.getBoolean("magnetic_enabled", true),
            springDragEnabled = prefs.getBoolean("spring_drag_enabled", true),
            circularOrbitEnabled = prefs.getBoolean("circular_orbit_enabled", true),
            intensityPercent = prefs.getInt("intensity_percent", 80).coerceIn(30, 100),
            lowPerformanceMode = prefs.getBoolean("low_perf_mode", false),
            darkMode = prefs.getBoolean("dark_mode", false),
            gridColumns = prefs.getInt("grid_columns", 3).coerceIn(1, 5),
            isListView = prefs.getBoolean("is_list_view", false)
        )
    }

    fun save(settings: AnimationSettings) {
        prefs.edit()
            .putBoolean("master_enabled", settings.masterEnabled)
            .putBoolean("liquid_glass_enabled", settings.liquidGlassEnabled)
            .putBoolean("magnetic_enabled", settings.magneticEnabled)
            .putBoolean("spring_drag_enabled", settings.springDragEnabled)
            .putBoolean("circular_orbit_enabled", settings.circularOrbitEnabled)
            .putInt("intensity_percent", settings.intensityPercent)
            .putBoolean("low_perf_mode", settings.lowPerformanceMode)
            .putBoolean("dark_mode", settings.darkMode)
            .putInt("grid_columns", settings.gridColumns)
            .putBoolean("is_list_view", settings.isListView)
            .apply()
    }
}
