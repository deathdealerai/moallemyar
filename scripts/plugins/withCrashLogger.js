/**
 * افزونهٔ prebuild: ثبت رخدادهای مرگبار (crash) برنامه در فایل
 *
 * چرا لازم است؟ وقتی برنامه روی گوشی «بسته می‌شود» و کاربر کامپیوتر/‎adb ندارد،
 * هیچ سرنخی از علت در دست نیست. این افزونه یک UncaughtExceptionHandler نیتیو در
 * MainApplication نصب می‌کند که آخرین خطای جاوا/کاتلین را در
 *   files/last-crash.txt
 * می‌نویسد. دفعهٔ بعد که برنامه باز شود، خودِ اپ آن فایل را می‌خواند و متن خطا را
 * روی صفحه نشان می‌دهد (بدون نیاز به ابزار بیرونی).
 *
 * چون پوشهٔ android/ با `expo prebuild --clean` بازسازی می‌شود، این تغییر به‌صورت
 * افزونهٔ prebuild نوشته شده تا در هر بیلد دوباره اعمال شود.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

const HANDLER_FILE = 'MoallemyarCrashHandler.kt';
const INSTALL_LINE = 'MoallemyarCrashHandler.install(this)';

function handlerSource(pkg) {
  return `package ${pkg}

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
`;
}

function patchMainApplication(contents) {
  if (contents.includes(INSTALL_LINE)) return contents;
  // بعد از super.onCreate() در onCreate
  const marker = 'override fun onCreate() {\n    super.onCreate()';
  if (contents.includes(marker)) {
    let out = contents.replace(marker, `${marker}\n    ${INSTALL_LINE}\n    MoallemyarCrashHandler.mark(this, "app.onCreate")`);
    // نشانگر بعد از بارگذاری React Native (اگر کرش نیتیو باشد، نبودنِ این خط معنا دارد)
    const afterLoad = '    loadReactNative(this)';
    if (out.includes(afterLoad)) {
      out = out.replace(afterLoad, `${afterLoad}\n    MoallemyarCrashHandler.mark(this, "rn.loaded")`);
    }
    return out;
  }
  // اگر امضای دیگری بود، قبل از loadReactNative درج کن
  const alt = '    loadReactNative(this)';
  if (contents.includes(alt)) {
    return contents.replace(alt, `    ${INSTALL_LINE}\n${alt}`);
  }
  throw new Error('[withCrashLogger] نتوانستم onCreate را در MainApplication پیدا کنم.');
}

module.exports = function withCrashLogger(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android?.package;
      if (!pkg) throw new Error('[withCrashLogger] android.package در app.json تعریف نشده است.');

      const javaDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkg.split('.')
      );
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(path.join(javaDir, HANDLER_FILE), handlerSource(pkg), 'utf8');

      const mainApp = path.join(javaDir, 'MainApplication.kt');
      if (fs.existsSync(mainApp)) {
        const before = fs.readFileSync(mainApp, 'utf8');
        const after = patchMainApplication(before);
        if (after !== before) fs.writeFileSync(mainApp, after, 'utf8');
        console.log('✔ withCrashLogger: MainApplication ثبت شد');
      } else {
        throw new Error('[withCrashLogger] MainApplication.kt پیدا نشد: ' + mainApp);
      }
      return cfg;
    },
  ]);
};
