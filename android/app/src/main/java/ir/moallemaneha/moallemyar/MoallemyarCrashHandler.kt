package ir.moallemaneha.moallemyar

import android.content.Context
import android.os.Build
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * ثبت آخرین خطای مرگبار در last-crash.txt — تولیدشده با افزونهٔ
 * scripts/plugins/withCrashLogger.js (دست نزنید؛ در prebuild بازنویسی می‌شود).
 */
object MoallemyarCrashHandler {
  fun install(context: Context) {
    val appContext = context.applicationContext
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
      runCatching {
        val sw = StringWriter()
        throwable.printStackTrace(PrintWriter(sw))
        val stamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
        val text = buildString {
          appendLine("time: " + stamp)
          appendLine("thread: " + thread.name)
          appendLine(
            "device: " + Build.MANUFACTURER + " " + Build.MODEL +
              " / Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")"
          )
          appendLine("---")
          append(sw.toString())
        }
        val dirs = listOfNotNull(appContext.filesDir, appContext.getExternalFilesDir(null))
        for (dir in dirs) {
          runCatching {
            File(dir, "last-crash.txt").writeText(text)
            File(dir, "crash-" + System.currentTimeMillis() + ".txt").writeText(text)
          }
        }
      }
      previous?.uncaughtException(thread, throwable)
    }
  }
}
