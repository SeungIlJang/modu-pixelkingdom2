package com.moduseries.pixelkingdom2;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

// tools/setup-android.js 가 만든 파일 — 고치려면 그 도구를 고친다.
public class MainActivity extends BridgeActivity {
    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
        // 웹뷰 준비가 끝난 뒤 한 번 더(시작 직후 다시 나타나는 경우 대비)
        getWindow().getDecorView().postDelayed(this::hideSystemBars, 600);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars(); // 알림창 등에서 돌아왔을 때 다시 숨긴다
    }

    /** 몰입 모드 — 상태바·내비게이션바를 숨긴다(가장자리를 쓸면 잠깐 나온다). */
    private void hideSystemBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
