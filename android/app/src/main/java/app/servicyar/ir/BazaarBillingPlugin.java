package app.servicyar.ir;

import androidx.activity.ComponentActivity;
import androidx.activity.result.ActivityResultRegistry;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

import ir.cafebazaar.poolakey.Connection;
import ir.cafebazaar.poolakey.ConnectionState;
import ir.cafebazaar.poolakey.Payment;
import ir.cafebazaar.poolakey.config.PaymentConfiguration;
import ir.cafebazaar.poolakey.config.SecurityCheck;
import ir.cafebazaar.poolakey.entity.PurchaseInfo;
import ir.cafebazaar.poolakey.request.PurchaseRequest;
import kotlin.Unit;

/**
 * پلاگین پرداخت درون‌برنامه‌ای کافه‌بازار بر پایه Poolakey.
 * JS از طریق Capacitor.Plugins.BazaarBilling این متدها را صدا می‌زند:
 * connect, purchase, queryPurchases, consume, disconnect
 */
@CapacitorPlugin(name = "BazaarBilling")
public class BazaarBillingPlugin extends Plugin {

    private Payment payment;
    private Connection connection;
    private String currentRsaKey = null;

    private void ensurePayment(String rsaKey) {
        String key = rsaKey == null ? "" : rsaKey.trim();
        if (payment != null && key.equals(currentRsaKey)) return;
        if (connection != null) {
            try { connection.disconnect(); } catch (Exception ignored) {}
            connection = null;
        }
        currentRsaKey = key;
        SecurityCheck check = key.isEmpty() ? SecurityCheck.Disable.INSTANCE : new SecurityCheck.Enable(key);
        PaymentConfiguration config = new PaymentConfiguration(check, false);
        payment = new Payment(getContext(), config);
    }

    private void connectInternal(String rsaKey, PluginCall call) {
        try {
            ensurePayment(rsaKey);
            if (connection != null && connection.getState() == ConnectionState.Connected.INSTANCE) {
                JSObject res = new JSObject();
                res.put("connected", true);
                call.resolve(res);
                return;
            }
            connection = payment.connect(cb -> {
                cb.connectionSucceed(() -> {
                    JSObject res = new JSObject();
                    res.put("connected", true);
                    call.resolve(res);
                    return Unit.INSTANCE;
                });
                cb.connectionFailed(t -> {
                    call.reject("اتصال به سرویس پرداخت کافه‌بازار برقرار نشد: " + (t != null ? t.getMessage() : ""));
                    return Unit.INSTANCE;
                });
                cb.disconnected(() -> Unit.INSTANCE);
                return Unit.INSTANCE;
            });
        } catch (Exception e) {
            call.reject("خطا در اتصال به کافه‌بازار: " + e.getMessage());
        }
    }

    @PluginMethod
    public void connect(PluginCall call) {
        connectInternal(call.getString("rsaKey", ""), call);
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        try {
            if (connection != null) connection.disconnect();
        } catch (Exception ignored) {}
        connection = null;
        call.resolve();
    }

    private JSObject purchaseToJS(PurchaseInfo info) {
        JSObject o = new JSObject();
        o.put("orderId", info.getOrderId());
        o.put("purchaseToken", info.getPurchaseToken());
        o.put("payload", info.getPayload());
        o.put("packageName", info.getPackageName());
        o.put("productId", info.getProductId());
        o.put("purchaseTime", info.getPurchaseTime());
        o.put("purchaseState", info.getPurchaseState().name());
        o.put("dataSignature", info.getDataSignature());
        o.put("originalJson", info.getOriginalJson());
        return o;
    }

    @PluginMethod
    public void purchase(final PluginCall call) {
        final String sku = call.getString("sku", "");
        final String payload = call.getString("payload", "");
        final String rsaKey = call.getString("rsaKey", "");
        final boolean subscription = call.getBoolean("subscription", false);
        if (sku.isEmpty()) {
            call.reject("شناسه محصول ارسال نشده است");
            return;
        }
        // اگر هنوز وصل نیستیم، اول وصل می‌شویم و بعد خرید را شروع می‌کنیم
        Runnable startPurchase = () -> {
            try {
                ActivityResultRegistry registry = ((ComponentActivity) getActivity()).getActivityResultRegistry();
                PurchaseRequest req = new PurchaseRequest(sku, payload, null);
                if (subscription) {
                    payment.subscribeProduct(registry, req, cb -> {
                        cb.purchaseFlowBegan(() -> Unit.INSTANCE);
                        cb.purchaseSucceed(info -> {
                            JSObject res = purchaseToJS(info);
                            res.put("status", "succeeded");
                            call.resolve(res);
                            return Unit.INSTANCE;
                        });
                        cb.purchaseCanceled(() -> {
                            call.reject("CANCELED");
                            return Unit.INSTANCE;
                        });
                        cb.purchaseFailed(t -> {
                            call.reject("پرداخت ناموفق بود: " + (t != null ? t.getMessage() : ""));
                            return Unit.INSTANCE;
                        });
                        cb.failedToBeginFlow(t -> {
                            call.reject("شروع پرداخت ممکن نشد: " + (t != null ? t.getMessage() : ""));
                            return Unit.INSTANCE;
                        });
                        return Unit.INSTANCE;
                    });
                } else {
                    payment.purchaseProduct(registry, req, cb -> {
                        cb.purchaseFlowBegan(() -> Unit.INSTANCE);
                        cb.purchaseSucceed(info -> {
                            JSObject res = purchaseToJS(info);
                            res.put("status", "succeeded");
                            call.resolve(res);
                            return Unit.INSTANCE;
                        });
                        cb.purchaseCanceled(() -> {
                            call.reject("CANCELED");
                            return Unit.INSTANCE;
                        });
                        cb.purchaseFailed(t -> {
                            call.reject("پرداخت ناموفق بود: " + (t != null ? t.getMessage() : ""));
                            return Unit.INSTANCE;
                        });
                        cb.failedToBeginFlow(t -> {
                            call.reject("شروع پرداخت ممکن نشد: " + (t != null ? t.getMessage() : ""));
                            return Unit.INSTANCE;
                        });
                        return Unit.INSTANCE;
                    });
                }
            } catch (Exception e) {
                call.reject("خطا در شروع پرداخت: " + e.getMessage());
            }
        };

        if (connection != null && connection.getState() == ConnectionState.Connected.INSTANCE) {
            startPurchase.run();
        } else {
            ensurePayment(rsaKey);
            connection = payment.connect(cb -> {
                cb.connectionSucceed(() -> {
                    startPurchase.run();
                    return Unit.INSTANCE;
                });
                cb.connectionFailed(t -> {
                    call.reject("اتصال به سرویس پرداخت کافه‌بازار برقرار نشد: " + (t != null ? t.getMessage() : ""));
                    return Unit.INSTANCE;
                });
                cb.disconnected(() -> Unit.INSTANCE);
                return Unit.INSTANCE;
            });
        }
    }

    @PluginMethod
    public void queryPurchases(final PluginCall call) {
        final String rsaKey = call.getString("rsaKey", "");
        final boolean subscription = call.getBoolean("subscription", false);
        Runnable query = () -> {
            if (subscription) {
                payment.getSubscribedProducts(cb -> {
                    cb.querySucceed(items -> {
                        resolveItems(call, items);
                        return Unit.INSTANCE;
                    });
                    cb.queryFailed(t -> {
                        call.reject("خطا در دریافت خریدها: " + (t != null ? t.getMessage() : ""));
                        return Unit.INSTANCE;
                    });
                    return Unit.INSTANCE;
                });
            } else {
                payment.getPurchasedProducts(cb -> {
                    cb.querySucceed(items -> {
                        resolveItems(call, items);
                        return Unit.INSTANCE;
                    });
                    cb.queryFailed(t -> {
                        call.reject("خطا در دریافت خریدها: " + (t != null ? t.getMessage() : ""));
                        return Unit.INSTANCE;
                    });
                    return Unit.INSTANCE;
                });
            }
        };

        if (connection != null && connection.getState() == ConnectionState.Connected.INSTANCE) {
            query.run();
        } else {
            ensurePayment(rsaKey);
            connection = payment.connect(cb -> {
                cb.connectionSucceed(() -> {
                    query.run();
                    return Unit.INSTANCE;
                });
                cb.connectionFailed(t -> {
                    call.reject("اتصال به سرویس پرداخت کافه‌بازار برقرار نشد: " + (t != null ? t.getMessage() : ""));
                    return Unit.INSTANCE;
                });
                cb.disconnected(() -> Unit.INSTANCE);
                return Unit.INSTANCE;
            });
        }
    }

    private void resolveItems(PluginCall call, List<PurchaseInfo> items) {
        JSArray arr = new JSArray();
        if (items != null) {
            for (PurchaseInfo info : items) {
                arr.put(purchaseToJS(info));
            }
        }
        JSObject res = new JSObject();
        res.put("items", arr);
        call.resolve(res);
    }

    @PluginMethod
    public void consume(final PluginCall call) {
        final String token = call.getString("token", "");
        if (token.isEmpty()) {
            call.reject("توکن خرید ارسال نشده است");
            return;
        }
        try {
            payment.consumeProduct(token, cb -> {
                cb.consumeSucceed(() -> {
                    JSObject res = new JSObject();
                    res.put("consumed", true);
                    call.resolve(res);
                    return Unit.INSTANCE;
                });
                cb.consumeFailed(t -> {
                    call.reject("مصرف خرید ناموفق بود: " + (t != null ? t.getMessage() : ""));
                    return Unit.INSTANCE;
                });
                return Unit.INSTANCE;
            });
        } catch (Exception e) {
            call.reject("خطا در مصرف خرید: " + e.getMessage());
        }
    }
}
