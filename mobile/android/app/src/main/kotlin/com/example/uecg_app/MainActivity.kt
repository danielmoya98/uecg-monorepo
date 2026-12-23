package com.example.uecg_app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

// FlutterFragmentActivity: lo exige el diálogo de huella del sistema (local_auth).
class MainActivity : FlutterFragmentActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, BIOMETRIC_CHANNEL)
            .setMethodCallHandler { call, result ->
                try {
                    when (call.method) {
                        "bind" -> {
                            bindBiometricKey()
                            result.success(null)
                        }
                        "changed" -> result.success(biometricsChanged())
                        else -> result.notImplemented()
                    }
                } catch (e: Exception) {
                    result.error("biometric_key", e.message, null)
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, NEXT_CLASS_CHANNEL)
            .setMethodCallHandler { call, result ->
                try {
                    when (call.method) {
                        "save" -> NextClassWidget.save(this, call.arguments as String)
                        "clear" -> NextClassWidget.clear(this)
                        else -> return@setMethodCallHandler result.notImplemented()
                    }
                    result.success(null)
                } catch (e: Exception) {
                    result.error("next_class", e.message, null)
                }
            }
    }

    /**
     * Clave que Android anula cuando se registra otra huella o rostro. No cifra nada:
     * solo sirve para saber si el conjunto cambió desde que se activó la opción.
     */
    private fun bindBiometricKey() {
        val spec = KeyGenParameterSpec.Builder(BIOMETRIC_KEY, KeyProperties.PURPOSE_ENCRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_CBC)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_PKCS7)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
            .build()
        KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE).apply {
            init(spec)
            generateKey()
        }
    }

    private fun biometricsChanged(): Boolean {
        val store = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val key = store.getKey(BIOMETRIC_KEY, null) as? SecretKey ?: return true
        return try {
            Cipher.getInstance("AES/CBC/PKCS7Padding").init(Cipher.ENCRYPT_MODE, key)
            false
        } catch (e: KeyPermanentlyInvalidatedException) {
            true
        }
    }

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
        private const val BIOMETRIC_CHANNEL = "uecg/biometric"
        private const val NEXT_CLASS_CHANNEL = "uecg/next_class"
        private const val BIOMETRIC_KEY = "uecg_biometric_set"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    }
}
