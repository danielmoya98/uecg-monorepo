package com.example.uecg_app

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Widget «Próxima clase». La app le deja las clases de los próximos días y aquí solo se elige
 * cuál mostrar según la hora: no usa internet ni abre Flutter.
 */
class NextClassWidget : AppWidgetProvider() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_REFRESH, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> refresh(context)
            else -> super.onReceive(context, intent)
        }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        refresh(context)

    override fun onDisabled(context: Context) {
        context.getSystemService(AlarmManager::class.java)?.cancel(refreshIntent(context))
    }

    private data class SchoolClass(val start: Long, val end: Long, val title: String, val detail: String)

    /** Lo que se muestra y cuándo deja de valer (null: no cambia solo). */
    private data class Content(
        val header: String?,
        val title: String,
        val detail: String? = null,
        val after: String? = null,
        val validUntil: Long? = null,
    )

    companion object {
        private const val ACTION_REFRESH = "com.example.uecg_app.NEXT_CLASS_REFRESH"

        /** Margen que se le da a Android para juntar la alarma con otras y ahorrar batería. */
        private const val ALARM_WINDOW_MS = 10 * 60_000L

        // Hora del colegio, aunque el celular tenga otra zona.
        private val zone = TimeZone.getTimeZone("America/La_Paz")
        private val spanish = Locale("es", "BO")

        /** Fuera de las copias de seguridad: el horario no sale del celular. */
        private fun file(context: Context) = File(context.noBackupFilesDir, "next_class.json")

        fun save(context: Context, json: String) {
            file(context).writeText(json)
            refresh(context)
        }

        fun clear(context: Context) {
            file(context).delete()
            refresh(context)
        }

        private fun refresh(context: Context) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            val ids = manager.getAppWidgetIds(ComponentName(context, NextClassWidget::class.java))
            if (ids.isEmpty()) return
            val content = content(context, System.currentTimeMillis())
            for (id in ids) {
                val height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
                manager.updateAppWidget(id, views(context, content, height))
            }
            val alarms = context.getSystemService(AlarmManager::class.java) ?: return
            val intent = refreshIntent(context)
            // Sin despertar el celular: si está apagado, se actualiza al encender la pantalla.
            if (content.validUntil == null) alarms.cancel(intent)
            else alarms.setWindow(AlarmManager.RTC, content.validUntil, ALARM_WINDOW_MS, intent)
        }

        private fun content(context: Context, now: Long): Content {
            val message = { id: Int -> Content(null, context.getString(id)) }
            val (until, classes) = read(context) ?: return message(R.string.next_class_empty)
            if (now > until) return message(R.string.next_class_outdated)
            val pending = classes.filter { it.end > now }
            val first = pending.firstOrNull()
                ?: return message(R.string.next_class_none).copy(validUntil = until + 1)
            val second = pending.getOrNull(1)
            val inClass = first.start <= now
            return Content(
                header = if (inClass) "En clase · hasta las ${time(first.end)}"
                else "Próxima clase · ${moment(first.start, now)}",
                title = first.title,
                detail = first.detail,
                // La hora va antes: si la materia es larga, lo que se corta es su nombre.
                after = second?.let { "Después: ${moment(it.start, now, first.start).lowercase(spanish)} · ${it.title}" },
                // A medianoche cambian «Hoy» y «Mañana».
                validUntil = minOf(if (inClass) first.end else first.start, dayStart(now, 1)),
            )
        }

        private fun read(context: Context): Pair<Long, List<SchoolClass>>? = try {
            val json = JSONObject(file(context).readText())
            val list = json.getJSONArray("classes")
            json.getLong("until") to List(list.length()) { i ->
                val c = list.getJSONObject(i)
                SchoolClass(c.getLong("start"), c.getLong("end"), c.getString("title"), c.getString("detail"))
            }.sortedBy { it.start }
        } catch (e: Exception) {
            null
        }

        private fun format(pattern: String, at: Long) =
            SimpleDateFormat(pattern, spanish).apply { timeZone = zone }.format(Date(at))

        private fun time(at: Long) = format("HH:mm", at)

        /** «Hoy 08:00», «Mañana 08:00» o «lunes 4/1 08:00»; el mismo día que [sameDayAs], solo la hora. */
        private fun moment(at: Long, now: Long, sameDayAs: Long? = null): String = when {
            sameDayAs != null && dayStart(at) == dayStart(sameDayAs) -> time(at)
            dayStart(at) == dayStart(now) -> "Hoy ${time(at)}"
            dayStart(at) == dayStart(now, 1) -> "Mañana ${time(at)}"
            else -> format("EEEE d/M HH:mm", at)
        }

        private fun dayStart(at: Long, plusDays: Int = 0): Long = Calendar.getInstance(zone).apply {
            timeInMillis = at
            add(Calendar.DAY_OF_MONTH, plusDays)
            for (field in listOf(Calendar.HOUR_OF_DAY, Calendar.MINUTE, Calendar.SECOND, Calendar.MILLISECOND)) set(field, 0)
        }.timeInMillis

        private fun views(context: Context, content: Content, heightDp: Int): RemoteViews {
            // Lo que no entra se oculta entero, de abajo hacia arriba, según el tamaño y la letra.
            val scale = context.resources.configuration.fontScale
            val fits = { sp: Int -> heightDp == 0 || heightDp >= 16 + sp * 1.35f * scale }
            return RemoteViews(context.packageName, R.layout.next_class_widget).apply {
                fun line(id: Int, text: String?, sp: Float, visible: Boolean = true) {
                    setTextViewText(id, text ?: "")
                    // Siempre explícito: así todo crece junto si cambia la letra del sistema.
                    setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp)
                    setViewVisibility(id, if (text.isNullOrEmpty() || !visible) View.GONE else View.VISIBLE)
                }
                line(R.id.header, content.header, 13f)
                line(R.id.title, content.title, if (content.header == null) 15f else 18f)
                line(R.id.detail, content.detail, 14f, fits(13 + 18 + 14))
                line(R.id.after, content.after, 13f, fits(13 + 18 + 14 + 17))
                // Los avisos son frases: pueden ocupar varias líneas.
                setInt(R.id.title, "setMaxLines", if (content.header == null) 4 else 1)
                setOnClickPendingIntent(R.id.root, openApp(context))
            }
        }

        /** Igual que tocar el ícono: vuelve a la app donde estaba. */
        private fun openApp(context: Context): PendingIntent? =
            context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
                PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            }

        private fun refreshIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, NextClassWidget::class.java).setAction(ACTION_REFRESH),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
