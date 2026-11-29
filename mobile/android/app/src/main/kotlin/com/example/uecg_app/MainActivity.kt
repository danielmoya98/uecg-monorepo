package com.example.uecg_app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createHighImportanceChannel()
    }

    /**
     * La API envía los push al canal "high_importance_channel". Si el canal no existe,
     * Android los deja en un canal genérico de prioridad normal (sin aviso emergente).
     */
    private fun createHighImportanceChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Avisos del colegio",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Asistencia, retiros, citaciones y comunicados de la UECG"
            enableVibration(true)
        }
        manager.createNotificationChannel(channel)
    }

    companion object {
        private const val CHANNEL_ID = "high_importance_channel"
    }
}
