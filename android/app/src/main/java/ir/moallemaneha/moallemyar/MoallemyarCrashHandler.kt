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
  /** نشانگر مرحله — برای اینکه بدانیم برنامه تا کجا پیش رفت (حتی اگر کرش نیتیو باشد) */
  fun mark(context: Context, stage: String) {
    runCatching {
      val stamp = SimpleDateFormat("HH:mm:ss.SSS", Locale.US).format(Date())
      val dirs = listOfNotNull(context.applicationContext.filesDir, context.applicationContext.getExternalFilesDir(null))
      for (dir in dirs) {
        runCatching {
          val current = File(dir, "boot.log")
          if (stage == "app.onCreate") {
            // اجرای قبلی به boot.prev.log منتقل می‌شود تا اگر همان اجرا مرده باشد،
            // نشانگرهایش برای بررسی بماند
            if (current.exists()) current.copyTo(File(dir, "boot.prev.log"), overwrite = true)
            current.writeText(stamp + " " + stage + System.lineSeparator())
          } else {
            current.appendText(stamp + " " + stage + System.lineSeparator())
          }
        }
      }
    }
  }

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
          runCatching { File(dir, "boot.log").appendText("!!! CRASH " + thread.name + System.lineSeparator()) }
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
