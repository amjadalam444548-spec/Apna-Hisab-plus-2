package com.apnahisabplus.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "ApnaNotifications",
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class NotificationPermissionPlugin : Plugin() {

    companion object {
        private const val CHANNEL_ID = "apna_hisab_reminders"
        private const val CHANNEL_NAME = "Savings & Hisab Reminders"
        private const val CHANNEL_DESCRIPTION = "Local savings and Hisab reminder alerts"
        private const val DEFAULT_TITLE = "Apna Hisab Plus"
        private const val DEFAULT_BODY = "Reminder to log your savings and Hisab entries."
    }

    private fun resolvePermissionString(): String {
        val ctx = context ?: return "denied"
        val enabledInOs = NotificationManagerCompat.from(ctx).areNotificationsEnabled()

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return if (enabledInOs) "granted" else "denied"
        }

        val granted = ContextCompat.checkSelfPermission(
            ctx,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED

        if (granted) {
            return if (enabledInOs) "granted" else "denied"
        }

        return when (getPermissionState("notifications")) {
            PermissionState.GRANTED -> if (enabledInOs) "granted" else "denied"
            PermissionState.DENIED -> "denied"
            PermissionState.PROMPT,
            PermissionState.PROMPT_WITH_RATIONALE,
            null -> "default"
        }
    }

    private fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = CHANNEL_DESCRIPTION
                    enableVibration(true)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    @PluginMethod
    fun checkNotificationPermission(call: PluginCall) {
        val state = resolvePermissionString()
        call.resolve(
            JSObject().apply {
                put("state", state)
                put("granted", state == "granted")
                put("sdkInt", Build.VERSION.SDK_INT)
            }
        )
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            val state = resolvePermissionString()
            call.resolve(
                JSObject().apply {
                    put("state", state)
                    put("granted", state == "granted")
                    put("sdkInt", Build.VERSION.SDK_INT)
                }
            )
            return
        }

        val ctx = context
        if (ctx != null &&
            ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        ) {
            val state = resolvePermissionString()
            call.resolve(
                JSObject().apply {
                    put("state", state)
                    put("granted", state == "granted")
                    put("sdkInt", Build.VERSION.SDK_INT)
                }
            )
            return
        }

        requestPermissionForAlias("notifications", call, "notificationsPermissionCallback")
    }

    @PermissionCallback
    private fun notificationsPermissionCallback(call: PluginCall) {
        val state = resolvePermissionString()
        call.resolve(
            JSObject().apply {
                put("state", state)
                put("granted", state == "granted")
                put("sdkInt", Build.VERSION.SDK_INT)
            }
        )
    }

    @PluginMethod
    fun showLocalNotification(call: PluginCall) {
        val ctx = context
        if (ctx == null) {
            call.resolve(JSObject().apply { put("shown", false) })
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            call.resolve(JSObject().apply { put("shown", false) })
            return
        }

        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) {
            call.resolve(JSObject().apply { put("shown", false) })
            return
        }

        val title = call.getString("title")?.takeIf { it.isNotBlank() } ?: DEFAULT_TITLE
        val body = call.getString("body")?.takeIf { it.isNotBlank() } ?: DEFAULT_BODY
        val tag = call.getString("tag")?.takeIf { it.isNotBlank() } ?: CHANNEL_ID
        val notificationId = (tag.hashCode() and 0x7fffffff).coerceAtLeast(1)

        ensureChannel(ctx)

        val launchIntent = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val contentIntent = PendingIntent.getActivity(ctx, 0, launchIntent, pendingFlags)

        val notification = NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .build()

        NotificationManagerCompat.from(ctx).notify(notificationId, notification)
        call.resolve(JSObject().apply { put("shown", true) })
    }
}
