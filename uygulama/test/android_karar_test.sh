#!/bin/bash
# Android kabuğunun saf Java kararlarının (satın alma, okuma, yazı boyu) JVM testi, Gradle'sız (birkaç saniye): bash uygulama/test/android_karar_test.sh
# Kütüphaneler Gradle'ın indirdiği kopyalardan okunur; yoksa önce: cd uygulama/android && ./gradlew :app:testDebugUnitTest
set -euo pipefail
cd "$(dirname "$0")/../android/app/src"
JAVA_HOME="${JAVA_HOME:?JAVA_HOME ayarlanmamış (JDK 17)}"
G=~/.gradle/caches/modules-2/files-2.1; T=$(mktemp -d); trap 'rm -rf "${T:?}"' EXIT
bul() { find "$G/$1" -name "$2" | head -n1; }
SURUM=$(sed -n 's/.*billingclient:billing:\([0-9.]*\)".*/\1/p' ../build.gradle)
unzip -qo "$(bul com.android.billingclient "billing-$SURUM.aar")" classes.jar -d "$T"
YOL="$T/classes.jar:$(bul junit 'junit-4.13*.jar'):$(bul org.hamcrest 'hamcrest-core-1.3.jar')"
P=com/burakkagancan/umi
S="BaglantiSirasi MagazaKarar OkumaKarar YaziOlcegi"
"$JAVA_HOME/bin/javac" -nowarn -proc:none -cp "$YOL" -d "$T/s" $(for s in $S; do echo "main/java/$P/$s.java" "test/java/$P/${s}Test.java"; done)
"$JAVA_HOME/bin/java" -cp "$T/s:$YOL" org.junit.runner.JUnitCore $(for s in $S; do echo "com.burakkagancan.umi.${s}Test"; done)
