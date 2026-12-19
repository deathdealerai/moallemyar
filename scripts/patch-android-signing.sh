#!/usr/bin/env bash
# =============================================================================
#  معلم‌یار — پچ امضای release بعد از expo prebuild
#  چرا؟ قالب expo در build.gradle امضای release را debug میگذارد؛ بازار باید
#  با کلید release (keystore/moallemyar-release.keystore) امضا شود.
#  اجرا: bash scripts/patch-android-signing.sh   (بعد از هر prebuild)
# =============================================================================
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
G="$ROOT/android/app/build.gradle"
[ -f "$G" ] || { echo "build.gradle پیدا نشد — اول prebuild بزن"; exit 1; }

python3 - "$G" <<'PY'
import sys, re
path = sys.argv[1]
src = open(path, encoding='utf-8').read()

# ۱) افزودن بلوک signingConfigs.release (یکبار)
if 'MOALLEMYAR_STORE_FILE' not in src:
    anchor = """    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }"""
    release_block = """    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            // کلید امضای بازار — از متغیرهای محیطی (.deploy.env)
            def ks = System.getenv("MOALLEMYAR_STORE_FILE")
            if (ks != null && !ks.isEmpty()) {
                storeFile file(ks)
                storePassword System.getenv("MOALLEMYAR_STORE_PASSWORD")
                keyAlias System.getenv("MOALLEMYAR_KEY_ALIAS") ?: "moallemyar"
                keyPassword System.getenv("MOALLEMYAR_KEY_PASSWORD")
            }
        }
    }"""
    assert anchor in src, 'anchor signingConfigs پیدا نشد'
    src = src.replace(anchor, release_block, 1)

# ۲) buildType release از امضای release استفاده کند
old_rel = """        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug"""
new_rel = """        release {
            // امضای release با کلید بازار (moallemyar-release.keystore)
            signingConfig System.getenv("MOALLEMYAR_STORE_FILE") ? signingConfigs.release : signingConfigs.debug"""
assert old_rel in src, 'anchor release buildType پیدا نشد'
src = src.replace(old_rel, new_rel, 1)

open(path, 'w', encoding='utf-8').write(src)
print('build.gradle: امضای release اعمال شد')
PY

# ۳) حافظهٔ Gradle متناسب با سیستم کم‌رم (jvmargs کوچکتر + سقف کارگر)
P="$ROOT/android/gradle.properties"
sed -i 's/^org.gradle.jvmargs=.*/org.gradle.jvmargs=-Xmx1024m -XX:MaxMetaspaceSize=384m/' "$P"
grep -q '^org.gradle.workers.max=' "$P" || echo 'org.gradle.workers.max=2' >> "$P"
echo "gradle.properties: jvmargs=1024m, workers=2"
