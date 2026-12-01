package in.sohit.jebkhata;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.database.Cursor;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.biometrics.BiometricPrompt;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** Jebkhata phone app: shows the bundled site from APK assets, offline.
 *  Voice uses the phone's speech recognizer. Bill photos use the system picker/camera.
 *  Completely separate from SOBO Terminal and Ganesh Bhandar. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/www/index.html";
    private static final int REQ_VOICE = 81;
    private static final int REQ_MIC = 82;
    private static final int REQ_FILE = 83;
    private static final int REQ_CAM = 84;
    private static final int REQ_SMS = 85;
    private WebView web;
    private String pendingVoiceLang;
    private boolean voicePending;
    private int pendingSmsDays;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(5, 5, 5));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " JebkhataApp/2.0.0");
        WebView.setWebContentsDebuggingEnabled(false);
        web.addJavascriptInterface(new JebNative(), "JebNative");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (request == null) return;
                Uri o = request.getOrigin();
                if (o == null || !HOST.equals(o.getHost())) { request.deny(); return; }
                boolean wantsAudio = false;
                String[] res = request.getResources();
                if (res != null) {
                    for (int i = 0; i < res.length; i++) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res[i])) wantsAudio = true;
                    }
                }
                if (!wantsAudio) { request.deny(); return; }
                if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    request.deny();
                    return;
                }
                request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            }
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cameraUri = CaptureProvider.PHOTO;
                cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("image/*");
                Intent chooser = Intent.createChooser(pick, "Bill photo");
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
                try {
                    startActivityForResult(chooser, REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCb.onReceiveValue(null);
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath() == null ? "" : u.getPath();
                if (path.startsWith("/")) path = path.substring(1);
                if (path.contains("..") || !path.startsWith("www/")) return notFound();
                if (path.endsWith("/")) path += "index.html";
                try {
                    InputStream in = getAssets().open(path);
                    WebResourceResponse r = new WebResourceResponse(mime(path), "utf-8", in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Cache-Control", "no-cache");
                    h.put("X-Content-Type-Options", "nosniff");
                    r.setResponseHeaders(h);
                    return r;
                } catch (Exception e) {
                    return notFound();
                }
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!req.isForMainFrame()) return false;
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
                open(u);
                return true;
            }
        });
        applySystemInsets(web);
        setContentView(web);
        if (saved != null) web.restoreState(saved); else web.loadUrl(HOME);
    }

    private void applySystemInsets(final WebView view) {
        /* Android 15+ draws edge-to-edge. Do not rely on fitsSystemWindows alone.
           Push inset values into CSS so every screen clears the status bar and gesture nav. */
        view.setFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        }
        final int minTop = Math.round(28f * getResources().getDisplayMetrics().density);
        view.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int top, bottom, left, right;
                if (Build.VERSION.SDK_INT >= 30) {
                    int types = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout();
                    Insets bars = insets.getInsets(types);
                    top = bars.top; bottom = bars.bottom; left = bars.left; right = bars.right;
                } else {
                    top = insets.getSystemWindowInsetTop();
                    bottom = insets.getSystemWindowInsetBottom();
                    left = insets.getSystemWindowInsetLeft();
                    right = insets.getSystemWindowInsetRight();
                }
                if (top < minTop) top = minTop;
                pushInsetsToWeb(top, bottom, left, right);
                return insets;
            }
        });
        view.post(new Runnable() {
            @Override public void run() { view.requestApplyInsets(); }
        });
    }

    private void pushInsetsToWeb(final int top, final int bottom, final int left, final int right) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                String js = "(function(){var r=document.documentElement;"
                    + "r.style.setProperty('--jeb-inset-top','" + top + "px');"
                    + "r.style.setProperty('--jeb-inset-bottom','" + bottom + "px');"
                    + "r.style.setProperty('--jeb-inset-left','" + left + "px');"
                    + "r.style.setProperty('--jeb-inset-right','" + right + "px');"
                    + "})()";
                web.evaluateJavascript(js, null);
            }
        });
    }

    private final class JebNative {
        @JavascriptInterface
        public void startVoice(final String lang) {
            runOnUiThread(new Runnable() {
                @Override public void run() { beginVoice(lang); }
            });
        }
        @JavascriptInterface
        public void haptic(final int ms) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        Vibrator vib = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                        if (vib == null) return;
                        int dur = ms < 1 ? 12 : Math.min(ms, 200);
                        if (Build.VERSION.SDK_INT >= 26) vib.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                        else vib.vibrate(dur);
                    } catch (Exception e) { /* no vibrator */ }
                }
            });
        }

        @JavascriptInterface
        public void scanSms(final int days) {
            runOnUiThread(new Runnable() {
                @Override public void run() { beginSmsScan(days); }
            });
        }
        @JavascriptInterface
        public boolean canBiometric() {
            if (Build.VERSION.SDK_INT < 28) return false;
            try {
                android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(KEYGUARD_SERVICE);
                return km != null && km.isDeviceSecure();
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface
        public void startBiometric() {
            runOnUiThread(new Runnable() {
                @Override public void run() { beginBiometric(); }
            });
        }

    }


    private void beginSmsScan(int days) {
        int use = days < 1 ? 60 : Math.min(days, 180);
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            pendingSmsDays = use;
            requestPermissions(new String[] { Manifest.permission.READ_SMS }, REQ_SMS);
            return;
        }
        doSmsScan(use);
    }

    private void doSmsScan(final int days) {
        new Thread(new Runnable() {
            @Override public void run() {
                JSONArray arr = new JSONArray();
                try {
                    long since = System.currentTimeMillis() - ((long) days) * 24L * 60L * 60L * 1000L;
                    android.net.Uri uri = android.net.Uri.parse("content://sms/inbox");
                    String[] proj = new String[] { "address", "body", "date" };
                    Cursor c = getContentResolver().query(uri, proj, "date>=?", new String[] { String.valueOf(since) }, "date DESC");
                    if (c != null) {
                        int iAddr = c.getColumnIndex("address");
                        int iBody = c.getColumnIndex("body");
                        int iDate = c.getColumnIndex("date");
                        while (c.moveToNext() && arr.length() < 400) {
                            String body = iBody >= 0 ? c.getString(iBody) : "";
                            if (body == null) body = "";
                            String low = body.toLowerCase();
                            boolean likely = low.contains("debited") || low.contains("credited") || low.contains("rs.")
                                || low.contains("inr") || body.contains("\u20b9") || low.contains("upi") || low.contains("imps")
                                || low.contains("neft") || low.contains("avl") || low.contains("a/c") || low.contains("withdrawn")
                                || low.contains("spent");
                            if (!likely) continue;
                            if (low.contains("otp") && !low.contains("debited") && !low.contains("credited") && !low.contains("spent")) continue;
                            JSONObject o = new JSONObject();
                            o.put("address", iAddr >= 0 && c.getString(iAddr) != null ? c.getString(iAddr) : "");
                            o.put("body", body);
                            o.put("date", iDate >= 0 ? c.getLong(iDate) : 0);
                            arr.put(o);
                        }
                        c.close();
                    }
                    deliverSms(arr.toString(), null);
                } catch (Exception e) {
                    deliverSms("[]", "error");
                }
            }
        }).start();
    }

    private void deliverSms(final String json, final String err) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                String js;
                if (err != null) js = "window.__jebOnSms&&window.__jebOnSms(null," + JSONObject.quote(err) + ")";
                else js = "window.__jebOnSms&&window.__jebOnSms(" + JSONObject.quote(json == null ? "[]" : json) + ",null)";
                web.evaluateJavascript(js, null);
            }
        });
    }

    private void beginVoice(String lang) {
        String use = (lang != null && lang.toLowerCase().startsWith("en")) ? "en-IN" : "hi-IN";
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingVoiceLang = use;
            voicePending = true;
            requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, REQ_MIC);
            return;
        }
        launchRecognizer(use);
    }

    private void launchRecognizer(String lang) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            deliverVoice(null, "unavailable");
            return;
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        String alt = "hi-IN".equals(lang) ? "en-IN" : "hi-IN";
        ArrayList<String> langs = new ArrayList<>();
        langs.add(lang);
        langs.add(alt);
        intent.putExtra(RecognizerIntent.EXTRA_SUPPORTED_LANGUAGES, langs);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "hi-IN".equals(lang) ? "बोलें, जैसे चाय पचास" : "Try saying 200 petrol");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(intent, REQ_VOICE);
        } catch (ActivityNotFoundException e) {
            deliverVoice(null, "unavailable");
        }
    }

    private void deliverVoice(final String text, final String err) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                String js;
                if (err != null) js = "window.__jebOnVoice&&window.__jebOnVoice(null," + JSONObject.quote(err) + ")";
                else js = "window.__jebOnVoice&&window.__jebOnVoice(" + JSONObject.quote(text == null ? "" : text) + ",null)";
                web.evaluateJavascript(js, null);
            }
        });
    }


    private void beginBiometric() {
        if (Build.VERSION.SDK_INT < 28) { deliverBiometric(false, "unavailable"); return; }
        try {
            android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (km == null || !km.isDeviceSecure()) { deliverBiometric(false, "unavailable"); return; }
            final CancellationSignal cancel = new CancellationSignal();
            BiometricPrompt prompt = new BiometricPrompt.Builder(this)
                .setTitle("Jebkhata")
                .setSubtitle("Unlock")
                .setNegativeButton("PIN", getMainExecutor(), new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        cancel.cancel();
                        deliverBiometric(false, "cancel");
                    }
                })
                .build();
            prompt.authenticate(cancel, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    deliverBiometric(true, null);
                }
                @Override public void onAuthenticationError(int errorCode, CharSequence errString) {
                    deliverBiometric(false, "cancel");
                }
            });
        } catch (Exception e) {
            deliverBiometric(false, "error");
        }
    }

    private void deliverBiometric(final boolean ok, final String err) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                String status = ok ? "ok" : (err == null ? "cancel" : err);
                web.evaluateJavascript("window.__jebOnBio&&window.__jebOnBio(" + JSONObject.quote(status) + ")", null);
            }
        });
    }

    private WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", null);
        r.setStatusCodeAndReasonPhrase(404, "Not Found");
        return r;
    }

    private void open(Uri u) {
        String sc = u.getScheme() == null ? "" : u.getScheme();
        if (!(sc.equals("https") || sc.equals("tel") || sc.equals("mailto") || sc.equals("whatsapp") || sc.equals("upi"))) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no app */ }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_MIC) {
            boolean ok = res != null && res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
            if (voicePending) {
                voicePending = false;
                if (ok) launchRecognizer(pendingVoiceLang == null ? "hi-IN" : pendingVoiceLang);
                else deliverVoice(null, "denied");
            }
        }
        if (code == REQ_SMS) {
            boolean ok = res != null && res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
            if (ok) doSmsScan(pendingSmsDays > 0 ? pendingSmsDays : 60);
            else deliverSms("[]", "denied");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_VOICE) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                deliverVoice(results != null && !results.isEmpty() ? results.get(0) : "", null);
            } else {
                deliverVoice(null, "cancel");
            }
            return;
        }
        if (requestCode == REQ_FILE) {
            if (fileCb == null) return;
            Uri[] uris = null;
            if (resultCode == RESULT_OK) {
                if (data != null && data.getData() != null) uris = new Uri[] { data.getData() };
                else if (cameraUri != null) uris = new Uri[] { cameraUri };
            }
            fileCb.onReceiveValue(uris);
            fileCb = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private String mime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }
}
