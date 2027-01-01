package com.burakkagancan.umi;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class YaziOlcegiTest {

    @Test
    public void telefonunBoyunaSinirdaDekUyulur() {
        assertEquals(85, YaziOlcegi.yuzde(0.85f));
        assertEquals(100, YaziOlcegi.yuzde(1f));
        assertEquals(115, YaziOlcegi.yuzde(1.15f));
        assertEquals(130, YaziOlcegi.yuzde(1.3f));
        assertEquals(130, YaziOlcegi.yuzde(2f));
    }
}
