package com.orbit.prayertimes;

import android.os.Bundle;
import android.view.KeyEvent;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugins must be registered before the bridge starts.
        registerPlugin(OrbitNativePlugin.class);
        super.onCreate(savedInstanceState);
    }

    /** Volume keys count tasbīḥ while the counter asks for them; otherwise they change the volume. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                if (OrbitNativePlugin.onVolumeKey(code == KeyEvent.KEYCODE_VOLUME_UP)) return true;
            } else if (OrbitNativePlugin.volumeKeysActive()) {
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }
}
