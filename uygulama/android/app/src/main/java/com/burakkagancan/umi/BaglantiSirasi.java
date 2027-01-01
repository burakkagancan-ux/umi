package com.burakkagancan.umi;

import java.util.ArrayList;
import java.util.List;

/**
 * Google Play bağlantısını bekleyen işler. Bağlantı kurulurken ikinci bir bağlantı istenirse kitaplık onu hemen hatayla geri çevirir:
 * ilk iş bağlantıyı başlatır, sonrakiler aynı bağlantının sonucunu bekler. Yalnız ana iş parçacığından kullanılır.
 */
final class BaglantiSirasi {

    private List<Runnable[]> bekleyen = new ArrayList<>();

    /** true: bağlantıyı çağıran başlatır. */
    boolean ekle(Runnable is, Runnable hata) {
        bekleyen.add(new Runnable[] { is, hata });
        return bekleyen.size() == 1;
    }

    /** Liste işlerden önce boşalır: işin içinden yeni bağlantı istenebilir. */
    void bitti(boolean oldu) {
        List<Runnable[]> l = bekleyen;
        bekleyen = new ArrayList<>();
        for (Runnable[] r : l) r[oldu ? 0 : 1].run();
    }
}
