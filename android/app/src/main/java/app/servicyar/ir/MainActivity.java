package app.servicyar.ir;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // ثبت پلاگین پرداخت کافه‌بازار قبل از فراخوانی super
        registerPlugin(BazaarBillingPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
